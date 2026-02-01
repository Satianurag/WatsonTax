"use server"

import { transactionFormSchema } from "@/forms/transactions"
import { ActionState } from "@/lib/actions"
import { getCurrentUser, isSubscriptionExpired } from "@/lib/auth"
import {
  getTransactionStorageKey,
  getUserStoragePrefix,
  isEnoughStorageToUploadFile,
} from "@/lib/files"
import { updateField } from "@/models/fields"
import { createFile, deleteFile } from "@/models/files"
import {
  bulkDeleteTransactions,
  createTransaction,
  deleteTransaction,
  getTransactionById,
  updateTransaction,
  updateTransactionFiles,
} from "@/models/transactions"
import { updateUser } from "@/models/users"
import { Transaction } from "@/models/transactions"
import { randomUUID } from "crypto"
import { revalidatePath } from "next/cache"
import { uploadFile, getFolderSize } from "@/lib/storage"

export async function createTransactionAction(
  _prevState: ActionState<Transaction> | null,
  formData: FormData
): Promise<ActionState<Transaction>> {
  try {
    const user = await getCurrentUser()
    if (!user) throw new Error("Unauthorized")
    const validatedForm = transactionFormSchema.safeParse(Object.fromEntries(formData.entries()))

    if (!validatedForm.success) {
      return { success: false, error: validatedForm.error.message }
    }

    const transaction = await createTransaction(user!.id, validatedForm.data)

    revalidatePath("/transactions")
    return { success: true, data: transaction }
  } catch (error: unknown) {
    console.error("Failed to create transaction:", error)
    const message = error instanceof Error ? error.message : "Unknown error"
    return { success: false, error: "Failed to create transaction: " + message }
  }
}

export async function saveTransactionAction(
  _prevState: ActionState<Transaction> | null,
  formData: FormData
): Promise<ActionState<Transaction>> {
  try {
    const user = await getCurrentUser()
    if (!user) throw new Error("Unauthorized")
    const transactionId = formData.get("transactionId") as string
    const validatedForm = transactionFormSchema.safeParse(Object.fromEntries(formData.entries()))

    if (!validatedForm.success) {
      return { success: false, error: validatedForm.error.message }
    }

    const transaction = await updateTransaction(transactionId, user!.id, validatedForm.data)

    revalidatePath("/transactions")
    return { success: true, data: transaction }
  } catch (error: unknown) {
    console.error("Failed to update transaction:", error)
    const message = error instanceof Error ? error.message : "Unknown error"
    return { success: false, error: "Failed to save transaction: " + message }
  }
}

export async function deleteTransactionAction(
  _prevState: ActionState<Transaction> | null,
  transactionId: string
): Promise<ActionState<Transaction>> {
  try {
    const user = await getCurrentUser()
    if (!user) throw new Error("Unauthorized")
    const transaction = await getTransactionById(transactionId, user.id)
    if (!transaction) throw new Error("Transaction not found")

    await deleteTransaction(transaction.id, user!.id)

    revalidatePath("/transactions")

    return { success: true, data: transaction }
  } catch (error: unknown) {
    console.error("Failed to delete transaction:", error)
    const message = error instanceof Error ? error.message : "Unknown error"
    return { success: false, error: "Failed to delete transaction: " + message }
  }
}

export async function deleteTransactionFileAction(
  transactionId: string,
  fileId: string
): Promise<ActionState<Transaction>> {
  if (!fileId || !transactionId) {
    return { success: false, error: "File ID and transaction ID are required" }
  }

  const user = await getCurrentUser()
  const transaction = await getTransactionById(transactionId, user.id)
  if (!transaction) {
    return { success: false, error: "Transaction not found" }
  }

  await updateTransactionFiles(
    transactionId,
    user!.id,
    transaction.files ? (transaction.files as string[]).filter((id) => id !== fileId) : []
  )

  await deleteFile(fileId, user!.id)

  // Update user storage used
  const storageUsed = await getFolderSize(getUserStoragePrefix(user!))
  await updateUser(user!.id, { storageUsed })

  revalidatePath(`/transactions/${transactionId}`)
  return { success: true, data: transaction }
}

export async function uploadTransactionFilesAction(formData: FormData): Promise<ActionState<Transaction>> {
  try {
    const transactionId = formData.get("transactionId") as string
    const files = formData.getAll("files") as unknown as File[]

    if (!files || !transactionId) {
      return { success: false, error: "No files or transaction ID provided" }
    }

    const user = await getCurrentUser()
    if (!user) {
      return { success: false, error: "Unauthorized" }
    }
    const transaction = await getTransactionById(transactionId, user.id)
    if (!transaction) {
      return { success: false, error: "Transaction not found" }
    }

    // Check limits
    const totalFileSize = files.reduce((acc, file) => acc + (file.size || 0), 0)
    if (!isEnoughStorageToUploadFile(user!, totalFileSize)) {
      return { success: false, error: `Insufficient storage to upload new files` }
    }

    if (isSubscriptionExpired(user!)) {
      return {
        success: false,
        error: "Your subscription has expired, please upgrade your account or buy new subscription plan",
      }
    }

    const userPrefix = getUserStoragePrefix(user!)

    const fileRecords = await Promise.all(
      files.map(async (file) => {
        const fileUuid = randomUUID()
        const fileName = file.name || "unnamed"
        const fileType = file.type || "application/octet-stream"

        const relativePath = getTransactionStorageKey(fileUuid, fileName, transaction)
        const storageKey = `${userPrefix}/${relativePath}`

        const arrayBuffer = await file!.arrayBuffer()
        const buffer = Buffer.from(arrayBuffer)

        // Upload to IBM COS
        await uploadFile(buffer, storageKey, fileType)

        // Create file record in database
        const fileRecord = await createFile(user!.id, {
          id: fileUuid,
          filename: fileName,
          path: relativePath,
          mimetype: fileType,
          isReviewed: true,
          metadata: {
            size: file.size,
            lastModified: file.lastModified,
          },
        })

        return fileRecord
      })
    )

    // Update invoice with the new file IDs
    await updateTransactionFiles(
      transactionId,
      user!.id,
      transaction.files
        ? [...(transaction.files as string[]), ...fileRecords.map((file) => file.id)]
        : fileRecords.map((file) => file.id)
    )

    // Update user storage used
    const storageUsed = await getFolderSize(userPrefix)
    await updateUser(user!.id, { storageUsed })

    revalidatePath(`/transactions/${transactionId}`)
    return { success: true }
  } catch (error: unknown) {
    console.error("Upload error:", error)
    const message = error instanceof Error ? error.message : "Unknown error"
    return { success: false, error: `File upload failed: ${message}` }
  }
}

export async function bulkDeleteTransactionsAction(transactionIds: string[]) {
  try {
    const user = await getCurrentUser()
    if (!user) throw new Error("Unauthorized")
    await bulkDeleteTransactions(transactionIds, user!.id)
    revalidatePath("/transactions")
    return { success: true }
  } catch (error: unknown) {
    console.error("Failed to delete transactions:", error)
    const message = error instanceof Error ? error.message : "Unknown error"
    return { success: false, error: "Failed to delete transactions: " + message }
  }
}

export async function updateFieldVisibilityAction(fieldCode: string, isVisible: boolean) {
  try {
    const user = await getCurrentUser()
    if (!user) throw new Error("Unauthorized")
    await updateField(user!.id, fieldCode, {
      isVisibleInList: isVisible,
    })
    return { success: true }
  } catch (error: unknown) {
    console.error("Failed to update field visibility:", error)
    const message = error instanceof Error ? error.message : "Unknown error"
    return { success: false, error: "Failed to update field visibility: " + message }
  }
}
