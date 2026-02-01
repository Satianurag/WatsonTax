"use server"

import { getUserPreviewsPrefix, previewStorageKey } from "@/lib/files"
import { User } from "@/models/users"
import fs from "fs/promises"
import path from "path"
import { fromPath } from "pdf2pic"
import config from "../config"
import { downloadFile, getFileMetadata, uploadFile } from "../storage"
import os from "os"
import { randomUUID } from "crypto"

/**
 * Converts PDF from COS to images and stores in COS
 */
export async function pdfToImages(user: User, sourceKey: string): Promise<{ contentType: string; pages: string[] }> {
  const fileUuid = path.basename(sourceKey, path.extname(sourceKey))
  const previewsPrefix = getUserPreviewsPrefix(user)

  // Check if first page preview already exists in COS
  const firstPageKey = `${previewsPrefix}/${previewStorageKey(fileUuid, 1)}`
  const firstPageMetadata = await getFileMetadata(firstPageKey)

  if (firstPageMetadata) {
    // If first exists, we assume others exist (up to limit)
    // In a real app we might want to list the folder in COS
    const existingPages: string[] = []
    for (let i = 1; i <= config.upload.pdfs.maxPages; i++) {
      const key = `${previewsPrefix}/${previewStorageKey(fileUuid, i)}`
      const meta = await getFileMetadata(key)
      if (meta) {
        existingPages.push(key)
      } else {
        break
      }
    }
    return { contentType: "image/webp", pages: existingPages }
  }

  // Not in COS yet - need to convert
  const tmpDir = path.join(os.tmpdir(), `pdfconv-${randomUUID()}`)
  const tmpFilePath = path.join(tmpDir, `orig.pdf`)

  try {
    await fs.mkdir(tmpDir, { recursive: true })

    // Download PDF from COS
    const buffer = await downloadFile(sourceKey)
    await fs.writeFile(tmpFilePath, buffer)

    // Convert using pdf2pic
    const pdf2picOptions = {
      density: config.upload.pdfs.dpi,
      saveFilename: fileUuid,
      savePath: tmpDir,
      format: "webp",
      quality: config.upload.pdfs.quality,
      width: config.upload.pdfs.maxWidth,
      height: config.upload.pdfs.maxHeight,
      preserveAspectRatio: true,
    }

    const convert = fromPath(tmpFilePath, pdf2picOptions)
    const results = await convert.bulk(-1, { responseType: "image" })

    const uploadedKeys: string[] = []
    for (const result of results) {
      if (result && result.path) {
        const pageBuffer = await fs.readFile(result.path)
        const pageKey = `${previewsPrefix}/${previewStorageKey(fileUuid, result.page || 1)}`
        await uploadFile(pageBuffer, pageKey, "image/webp")
        uploadedKeys.push(pageKey)
      }
    }

    return {
      contentType: "image/webp",
      pages: uploadedKeys,
    }
  } catch (error) {
    console.error("Error converting PDF to image in cloud mode:", error)
    throw error
  } finally {
    // Cleanup tmp files
    try {
      await fs.rm(tmpDir, { recursive: true, force: true })
    } catch (e) { }
  }
}
