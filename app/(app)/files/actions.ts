"use server"

import { ActionState } from "@/lib/actions"
import { getCurrentUser, isSubscriptionExpired } from "@/lib/auth"
import {
  getUserStoragePrefix,
  isEnoughStorageToUploadFile,
  unsortedStorageKey,
} from "@/lib/files"
import { uploadFile, getFolderSize } from "@/lib/storage"
import { createFile } from "@/models/files"
import { updateUser } from "@/models/users"
import { randomUUID } from "crypto"
import { revalidatePath } from "next/cache"

export async function uploadFilesAction(formData: FormData): Promise<ActionState<null>> {
  try {
    const user = await getCurrentUser()
    const files = formData.getAll("files") as unknown as File[]

    if (!files || files.length === 0) {
      return { success: false, error: "No files provided" }
    }

    // Check limits
    const totalFileSize = files.reduce((acc, file) => acc + (file.size || 0), 0)
    if (!isEnoughStorageToUploadFile(user, totalFileSize)) {
      return { success: false, error: `Insufficient storage to upload these files` }
    }

    if (isSubscriptionExpired(user)) {
      return {
        success: false,
        error: "Your subscription has expired, please upgrade your account or buy new subscription plan",
      }
    }

    const userPrefix = getUserStoragePrefix(user)

    // Process each file
    await Promise.all(
      files.map(async (file) => {
        // In Server Actions, file might be a File-like object
        const fileName = file.name || "unnamed"
        const fileType = file.type || "application/octet-stream"

        const fileUuid = randomUUID()
        const relativeKey = unsortedStorageKey(fileUuid, fileName)
        const storageKey = `${userPrefix}/${relativeKey}`

        const arrayBuffer = await file.arrayBuffer()
        const buffer = Buffer.from(arrayBuffer)

        // Upload to IBM COS
        await uploadFile(buffer, storageKey, fileType)

        // Create file record in database
        await createFile(user.id, {
          id: fileUuid,
          filename: fileName,
          path: relativeKey,
          mimetype: fileType,
          metadata: {
            size: file.size,
            lastModified: file.lastModified,
          },
        })
      })
    )

    // Update user storage used (recalc from COS)
    const storageUsed = await getFolderSize(userPrefix)
    await updateUser(user.id, { storageUsed })

    revalidatePath("/unsorted")

    return { success: true, error: null }
  } catch (error: unknown) {
    console.error("Upload Error:", error)
    const message = error instanceof Error ? error.message : "Unknown error"
    return { success: false, error: `Upload failed: ${message}` }
  }
}
