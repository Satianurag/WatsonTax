import { getFullStorageKey } from "@/lib/files"
import { generateFilePreviews } from "@/lib/previews/generate"
import { User } from "@/models/users"
import { FileRecord as File } from "@/models/files"
import { downloadFile, getFileMetadata } from "@/lib/storage"

const MAX_PAGES_TO_ANALYZE = 4

export type AnalyzeAttachment = {
  filename: string
  contentType: string
  base64: string
}

export const loadAttachmentsForAI = async (user: User, file: File): Promise<AnalyzeAttachment[]> => {
  const storageKey = getFullStorageKey(user, file)

  // Verify file exists in COS
  const metadata = await getFileMetadata(storageKey)
  if (!metadata) {
    throw new Error(`File ${file.filename} not found in cloud storage`)
  }

  // Previews generation might still need local /tmp because tools like sharp/pdf2pic work on local files
  // We download the file from COS and pass it to preview generator
  const { contentType, previews } = await generateFilePreviews(user, storageKey, file.mimetype)

  return Promise.all(
    previews.slice(0, MAX_PAGES_TO_ANALYZE).map(async (preview) => ({
      filename: file.filename,
      contentType: contentType,
      base64: await loadPreviewAsBase64(preview),
    }))
  )
}

export const loadPreviewAsBase64 = async (keyOrBuffer: string | Buffer): Promise<string> => {
  if (Buffer.isBuffer(keyOrBuffer)) {
    return keyOrBuffer.toString("base64")
  }

  // If it's a key, download it
  const buffer = await downloadFile(keyOrBuffer)
  return buffer.toString("base64")
}
