"use server"

import { getUserPreviewsPrefix, previewStorageKey } from "@/lib/files"
import { User } from "@/models/users"
import path from "path"
import sharp from "sharp"
import config from "../config"
import { deleteFile, downloadFile, getFileMetadata, uploadFile } from "../storage"

/**
 * Resizes an image from COS and stores preview in COS
 */
export async function resizeImage(
  user: User,
  sourceKey: string,
  maxWidth: number = config.upload.images.maxWidth,
  maxHeight: number = config.upload.images.maxHeight,
  quality: number = config.upload.images.quality
): Promise<{ contentType: string; resizedKey: string }> {
  const fileUuid = path.basename(sourceKey, path.extname(sourceKey))
  const targetKey = `${getUserPreviewsPrefix(user)}/${previewStorageKey(fileUuid, 1)}`

  try {
    // Check if preview already exists in COS
    const metadata = await getFileMetadata(targetKey)
    if (metadata) {
      return {
        contentType: "image/webp",
        resizedKey: targetKey,
      }
    }

    // Download original from COS
    const buffer = await downloadFile(sourceKey)

    // Process with sharp in memory
    const resizedBuffer = await sharp(buffer)
      .rotate()
      .resize(maxWidth, maxHeight, {
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: quality })
      .toBuffer()

    // Upload to COS
    await uploadFile(resizedBuffer, targetKey, "image/webp")

    return {
      contentType: "image/webp",
      resizedKey: targetKey,
    }
  } catch (error) {
    console.error("Error resizing image in cloud mode:", error)
    return {
      contentType: "image/unknown",
      resizedKey: sourceKey,
    }
  }
}
