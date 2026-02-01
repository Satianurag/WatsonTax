import { getCurrentUser } from "@/lib/auth"
import { getUserStoragePrefix } from "@/lib/files"
import { MODEL_BACKUP, modelToJSON } from "@/models/backups"
import { updateProgress } from "@/models/progress"
import { downloadFile, getFileMetadata } from "@/lib/storage"
import {
  S3Client,
  ListObjectsV2Command,
} from "@aws-sdk/client-s3"
import config from "@/lib/config"
import JSZip from "jszip"
import { NextResponse } from "next/server"

const MAX_FILE_SIZE = 64 * 1024 * 1024 // 64MB
const BACKUP_VERSION = "1.0"
const PROGRESS_UPDATE_INTERVAL_MS = 2000 // 2 seconds

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser()
    const userPrefix = getUserStoragePrefix(user)
    const url = new URL(request.url)
    const progressId = url.searchParams.get("progressId")

    const zip = new JSZip()
    const rootFolder = zip.folder("data")
    if (!rootFolder) throw new Error("Failed to create zip folder")

    // Add metadata
    rootFolder.file(
      "metadata.json",
      JSON.stringify({
        version: BACKUP_VERSION,
        timestamp: new Date().toISOString(),
        models: MODEL_BACKUP.map((m) => m.filename),
      }, null, 2)
    )

    // Backup models
    for (const backup of MODEL_BACKUP) {
      try {
        const jsonContent = await modelToJSON(user.id, backup)
        rootFolder.file(backup.filename, jsonContent)
      } catch (error) {
        console.error(`Error exporting table ${backup.filename}:`, error)
      }
    }

    const uploadsFolder = rootFolder.folder("uploads")
    if (!uploadsFolder) throw new Error("Failed to create uploads folder")

    // List all files in COS for this user
    const client = new S3Client({
      endpoint: `https://${config.storage.endpoint}`,
      region: config.storage.region,
      credentials: {
        accessKeyId: config.storage.accessKeyId,
        secretAccessKey: config.storage.secretAccessKey,
      },
      forcePathStyle: true,
    })

    const uploadedFiles: string[] = []
    let continuationToken: string | undefined
    do {
      const response = await client.send(new ListObjectsV2Command({
        Bucket: config.storage.bucket,
        Prefix: userPrefix,
        ContinuationToken: continuationToken,
      }))
      if (response.Contents) {
        for (const item of response.Contents) {
          if (item.Key && item.Size && item.Size <= MAX_FILE_SIZE) {
            uploadedFiles.push(item.Key)
          }
        }
      }
      continuationToken = response.NextContinuationToken
    } while (continuationToken)

    if (progressId) {
      await updateProgress(user.id, progressId, { total: uploadedFiles.length })
    }

    let processedFiles = 0
    let lastProgressUpdate = Date.now()

    for (const storageKey of uploadedFiles) {
      try {
        const fileContent = await downloadFile(storageKey)
        // Relative path within the user's "folder"
        const relativePath = storageKey.replace(`${userPrefix}/`, "")
        uploadsFolder.file(relativePath, fileContent)

        processedFiles++
        const now = Date.now()
        if (progressId && now - lastProgressUpdate >= PROGRESS_UPDATE_INTERVAL_MS) {
          await updateProgress(user.id, progressId, { current: processedFiles })
          lastProgressUpdate = now
        }
      } catch (error) {
        console.error(`Error reading file ${storageKey} from COS:`, error)
      }
    }

    if (progressId) {
      await updateProgress(user.id, progressId, { current: uploadedFiles.length })
    }

    const archive = await zip.generateAsync({ type: "uint8array" })

    return new NextResponse(Buffer.from(archive), {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="watsontax-backup.zip"`,
      },
    })
  } catch (error: any) {
    console.error("Error exporting database:", error)
    return new NextResponse(`Internal Server Error: ${error.message}`, { status: 500 })
  }
}

export const dynamic = "force-dynamic"
