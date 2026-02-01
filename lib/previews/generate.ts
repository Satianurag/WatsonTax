import { resizeImage } from "@/lib/previews/images"
import { pdfToImages } from "@/lib/previews/pdf"
import { User } from "@/models/users"

/**
 * Generates previews for a file stored in COS
 * @param user User object
 * @param storageKey Key of the file in the bucket
 * @param mimetype Mime type of the file
 * @returns Object with content type and an array of storage keys for previews
 */
export async function generateFilePreviews(
  user: User,
  storageKey: string,
  mimetype: string
): Promise<{ contentType: string; previews: string[] }> {
  if (mimetype === "application/pdf") {
    const { contentType, pages } = await pdfToImages(user, storageKey)
    return { contentType, previews: pages }
  } else if (mimetype.startsWith("image/")) {
    const { contentType, resizedKey } = await resizeImage(user, storageKey)
    return { contentType, previews: [resizedKey] }
  } else {
    // For other types, we don't have a preview yet, return original key
    return { contentType: mimetype, previews: [storageKey] }
  }
}
