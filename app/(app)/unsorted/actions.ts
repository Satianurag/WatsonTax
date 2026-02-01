"use server"

import { AnalysisResult, analyzeTransaction } from "@/ai/analyze"
import { AnalyzeAttachment, loadAttachmentsForAI } from "@/ai/attachments"
import { buildLLMPrompt } from "@/ai/prompt"
import { fieldsToJsonSchema } from "@/ai/schema"
import { transactionFormSchema } from "@/forms/transactions"
import { ActionState } from "@/lib/actions"
import { getCurrentUser, isAiBalanceExhausted, isSubscriptionExpired } from "@/lib/auth"
import {
  getTransactionStorageKey,
  getUserStoragePrefix,
  unsortedStorageKey,
  getFullStorageKey,
} from "@/lib/files"
import { DEFAULT_PROMPT_ANALYSE_NEW_FILE } from "@/models/defaults"
import { createFile, deleteFile, getFileById, updateFile } from "@/models/files"
import { createTransaction, updateTransactionFiles } from "@/models/transactions"
import { updateUser } from "@/models/users"
import { Category } from "@/models/categories"
import { Field } from "@/models/fields"
import { FileRecord as File } from "@/models/files"
import { Project } from "@/models/projects"
import { Transaction } from "@/models/transactions"
import { randomUUID } from "crypto"
import { revalidatePath } from "next/cache"
import path from "path"
import { downloadFile, moveFile, uploadFile, getFolderSize } from "@/lib/storage"

export async function analyzeFileAction(
  file: File,
  settings: Record<string, string>,
  fields: Field[],
  categories: Category[],
  projects: Project[]
): Promise<ActionState<AnalysisResult>> {
  const user = await getCurrentUser()
  if (!user) throw new Error("Unauthorized")

  if (!file || file.userId !== user.id) {
    return { success: false, error: "File not found or does not belong to the user" }
  }

  if (isAiBalanceExhausted(user)) {
    return {
      success: false,
      error: "You used all of your pre-paid AI scans, please upgrade your account or buy new subscription plan",
    }
  }

  if (isSubscriptionExpired(user)) {
    return {
      success: false,
      error: "Your subscription has expired, please upgrade your account or buy new subscription plan",
    }
  }

  let attachments: AnalyzeAttachment[] = []
  try {
    attachments = await loadAttachmentsForAI(user, file)
  } catch (error: unknown) {
    console.error("Failed to retrieve files:", error)
    const message = error instanceof Error ? error.message : "Unknown error"
    return { success: false, error: "Failed to retrieve files: " + message }
  }

  const prompt = buildLLMPrompt(
    settings.prompt_analyse_new_file || DEFAULT_PROMPT_ANALYSE_NEW_FILE,
    fields,
    categories.map(c => ({ ...c, color: c.color || "#000000" })),
    projects.map(p => ({ ...p, color: p.color || "#000000" }))
  )

  const schema = fieldsToJsonSchema(fields)

  const results = await analyzeTransaction(prompt, schema, attachments, file.id, user!.id)

  if (results.data?.tokensUsed && results.data.tokensUsed > 0) {
    await updateUser(user!.id, { aiBalance: { decrement: 1 } })
  }

  return results
}

export async function saveFileAsTransactionAction(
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

    // Get the file record
    const fileId = formData.get("fileId") as string
    const file = await getFileById(fileId, user!.id)
    if (!file) throw new Error("File not found")

    // Create transaction
    const transaction = await createTransaction(user!.id, validatedForm.data)

    // Move file to processed location in COS
    const originalFileName = file.filename || path.basename(file.path)
    const newRelativeFilePath = getTransactionStorageKey(file.id, originalFileName, transaction)

    const sourceKey = getFullStorageKey(user!, file)
    const destKey = `${getUserStoragePrefix(user!)}/${newRelativeFilePath}`

    // Move file in COS
    await moveFile(sourceKey, destKey)

    // Update file record
    await updateFile(file.id, user!.id, {
      path: newRelativeFilePath,
      isReviewed: true,
    })

    await updateTransactionFiles(transaction.id, user!.id, [file.id])

    revalidatePath("/unsorted")
    revalidatePath("/transactions")

    return { success: true, data: transaction }
  } catch (error: unknown) {
    console.error("Failed to save transaction:", error)
    const message = error instanceof Error ? error.message : "Unknown error"
    return { success: false, error: `Failed to save transaction: ${message}` }
  }
}

export async function deleteUnsortedFileAction(
  _prevState: ActionState<Transaction> | null,
  fileId: string
): Promise<ActionState<Transaction>> {
  try {
    const user = await getCurrentUser()
    if (!user) throw new Error("Unauthorized")
    await deleteFile(fileId, user!.id)
    revalidatePath("/unsorted")
    return { success: true }
  } catch (error) {
    console.error("Failed to delete file:", error)
    return { success: false, error: "Failed to delete file" }
  }
}

export async function splitFileIntoItemsAction(
  _prevState: ActionState<null> | null,
  formData: FormData
): Promise<ActionState<null>> {
  try {
    const user = await getCurrentUser()
    if (!user) throw new Error("Unauthorized")
    const fileId = formData.get("fileId") as string
    const items = JSON.parse(formData.get("items") as string) as any[]

    if (!fileId || !items || items.length === 0) {
      return { success: false, error: "File ID and items are required" }
    }

    // Get the original file
    const originalFile = await getFileById(fileId, user!.id)
    if (!originalFile) {
      return { success: false, error: "Original file not found" }
    }

    // Download original from COS
    const sourceKey = getFullStorageKey(user!, originalFile)
    const fileContent = await downloadFile(sourceKey)

    // Create a new file for each item
    for (const item of items) {
      if (!item || typeof item !== "object") continue
      const fileUuid = randomUUID()
      const fileName = `${originalFile.filename}-part-${item.name || "part"}`
      const relativeFilePath = unsortedStorageKey(fileUuid, fileName)
      const destKey = `${getUserStoragePrefix(user!)}/${relativeFilePath}`

      // Upload to COS
      await uploadFile(fileContent, destKey, originalFile.mimetype)

      // Create file record in database
      await createFile(user!.id, {
        id: fileUuid,
        filename: fileName,
        path: relativeFilePath,
        mimetype: originalFile.mimetype,
        metadata: (originalFile.metadata ?? undefined) as any,
        isSplitted: true,
        cachedParseResult: {
          name: item.name,
          merchant: item.merchant,
          description: item.description,
          total: item.total,
          currencyCode: item.currencyCode,
          categoryCode: item.categoryCode,
          projectCode: item.projectCode,
          type: item.type,
          issuedAt: item.issuedAt,
          note: item.note,
          text: item.text,
        } as any,
      })
    }

    // Delete the original file
    await deleteFile(fileId, user!.id)

    // Update user storage used (calced from COS)
    const storageUsed = await getFolderSize(getUserStoragePrefix(user!))
    await updateUser(user!.id, { storageUsed })

    revalidatePath("/unsorted")
    return { success: true }
  } catch (error: unknown) {
    console.error("Failed to split file into items:", error)
    const message = error instanceof Error ? error.message : "Unknown error"
    return { success: false, error: `Failed to split file into items: ${message}` }
  }
}
