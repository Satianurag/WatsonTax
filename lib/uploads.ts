import "server-only"
import { User } from "@/models/users"
import path from "path"
import sharp from "sharp"
import config from "./config"
import { getStaticPrefix, isEnoughStorageToUploadFile } from "./files"
import { uploadFile } from "./storage"

/**
 * Resizes and uploads a static image (e.g. avatar) to IBM COS
 */
export async function uploadStaticImage(
  user: User,
  file: File,
  saveFileName: string,
  maxWidth: number = config.upload.images.maxWidth,
  maxHeight: number = config.upload.images.maxHeight,
  quality: number = config.upload.images.quality
) {
  if (!isEnoughStorageToUploadFile(user, file.size)) {
    throw Error("Not enough space to upload the file")
  }

  // Get target format from saveFileName extension
  const targetFormat = path.extname(saveFileName).slice(1).toLowerCase()
  if (!targetFormat) {
    throw Error("Target filename must have an extension")
  }

  const arrayBuffer = await file.arrayBuffer()
  const buffer = Buffer.from(arrayBuffer)

  const sharpInstance = sharp(buffer).rotate().resize(maxWidth, maxHeight, {
    fit: "inside",
    withoutEnlargement: true,
  })

  let outputBuffer: Buffer
  let mimeType: string

  // Set output format and quality
  switch (targetFormat) {
    case "png":
      outputBuffer = await sharpInstance.png().toBuffer()
      mimeType = "image/png"
      break
    case "jpg":
    case "jpeg":
      outputBuffer = await sharpInstance.jpeg({ quality }).toBuffer()
      mimeType = "image/jpeg"
      break
    case "webp":
      outputBuffer = await sharpInstance.webp({ quality }).toBuffer()
      mimeType = "image/webp"
      break
    case "avif":
      outputBuffer = await sharpInstance.avif({ quality }).toBuffer()
      mimeType = "image/avif"
      break
    default:
      throw Error(`Unsupported target format: ${targetFormat}`)
  }

  const staticPrefix = getStaticPrefix(user)
  const storageKey = `${staticPrefix}/${saveFileName}`

  // Upload to IBM COS
  await uploadFile(outputBuffer, storageKey, mimeType)

  return storageKey
}
