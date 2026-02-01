
"use server"

import { ActionState } from "@/lib/actions"
import { getCurrentUser } from "@/lib/auth"
import { getUserStoragePrefix } from "@/lib/files"
import { deleteFolder, uploadFile } from "@/lib/storage"
import { supabaseAdmin } from "@/lib/supabase"
import { MODEL_BACKUP, modelFromJSON } from "@/models/backups"
import JSZip from "jszip"
import path from "path"

const SUPPORTED_BACKUP_VERSIONS = ["1.0"]
const REMOVE_EXISTING_DATA = true
const MAX_BACKUP_SIZE = 256 * 1024 * 1024 // 256MB

type BackupRestoreResult = {
  counters: Record<string, number>
}

export async function restoreBackupAction(
  _prevState: ActionState<BackupRestoreResult> | null,
  formData: FormData
): Promise<ActionState<BackupRestoreResult>> {
  try {
    const user = await getCurrentUser()
    if (!user) return { success: false, error: "Unauthorized" }

    const userPrefix = getUserStoragePrefix(user)
    const file = formData.get("file") as File

    if (!file || file.size === 0) {
      return { success: false, error: "No file provided" }
    }

    if (file.size > MAX_BACKUP_SIZE) {
      return { success: false, error: `Backup file too large. Maximum size is ${MAX_BACKUP_SIZE / 1024 / 1024}MB` }
    }

    // Read zip archive
    let zip: JSZip
    try {
      const fileBuffer = await file.arrayBuffer()
      const fileData = Buffer.from(fileBuffer)
      zip = await JSZip.loadAsync(fileData)
    } catch (error) {
      return { success: false, error: "Bad zip archive: " + (error as Error).message }
    }

    // Check metadata
    const metadataFile = zip.file("data/metadata.json")
    if (metadataFile) {
      const metadataContent = await metadataFile.async("string")
      const metadata = JSON.parse(metadataContent)
      if (!metadata.version || !SUPPORTED_BACKUP_VERSIONS.includes(metadata.version)) {
        return {
          success: false,
          error: `Incompatible backup version: ${metadata.version || "unknown"}. Supported: ${SUPPORTED_BACKUP_VERSIONS.join(", ")}`,
        }
      }
    }

    // Remove existing data
    if (REMOVE_EXISTING_DATA) {
      await cleanupUserTables(user.id)
      await deleteFolder(userPrefix)
    }

    const counters: Record<string, number> = {}

    // Restore tables
    for (const backup of MODEL_BACKUP) {
      const jsonFile = zip.file(`data/${backup.filename}`)
      if (jsonFile) {
        const jsonContent = await jsonFile.async("string")
        const restoredCount = await modelFromJSON(user.id, backup, jsonContent)
        counters[backup.filename] = restoredCount
      }
    }

    // Restore files
    let restoredFilesCount = 0
    // Fetch files from Supabase to get paths
    const { data: filesInDb } = await supabaseAdmin
      .from("files")
      .select()
      .eq("user_id", user.id)

    if (filesInDb) {
      for (const file of filesInDb) {
        // In backups, files are stored relative to uploads/
        const filePathWithoutPrefix = path.normalize(file.path.replace(/^.*\/uploads\//, ""))
        const zipFilePath = path.join("data/uploads", filePathWithoutPrefix)
        const zipFile = zip.file(zipFilePath)

        if (!zipFile) continue

        const fileContents = await zipFile.async("nodebuffer")
        const storageKey = `${userPrefix}/${filePathWithoutPrefix}`

        // Upload to IBM COS
        await uploadFile(fileContents, storageKey, file.mimetype || "application/octet-stream")
        restoredFilesCount++

        // Ensure path is consistent
        await supabaseAdmin
          .from("files")
          .update({ path: filePathWithoutPrefix })
          .eq("id", file.id)
      }
    }

    counters["Uploaded attachments"] = restoredFilesCount

    return { success: true, data: { counters } }
  } catch (error: any) {
    console.error("Error restoring from backup:", error)
    return { success: false, error: `Error restoring from backup: ${error.message}` }
  }
}

async function cleanupUserTables(userId: string) {
  for (const { tableName } of [...MODEL_BACKUP].reverse()) {
    try {
      await supabaseAdmin.from(tableName).delete().eq("user_id", userId)
    } catch (error) {
      console.error(`Error clearing table ${tableName}:`, error)
    }
  }
}
