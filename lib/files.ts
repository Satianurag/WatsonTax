import { FileRecord } from "@/models/files"
import { Transaction } from "@/models/transactions"
import { User } from "@/models/users"
import path from "path"

/**
 * Prefix for all uploads in the bucket
 */
export const FILE_UPLOAD_PREFIX = "uploads"
export const FILE_UNSORTED_DIRECTORY_NAME = "unsorted"
export const FILE_PREVIEWS_DIRECTORY_NAME = "previews"
export const FILE_STATIC_DIRECTORY_NAME = "static"
export const FILE_IMPORT_CSV_DIRECTORY_NAME = "csv"

/**
 * Returns the storage prefix (folder) for a specific user
 * Key structure: uploads/user@email.com/
 */
export function getUserStoragePrefix(user: User | { email: string }) {
  return `${FILE_UPLOAD_PREFIX}/${user.email}`
}

/**
 * Returns the storage key for a user's static files (e.g. avatars)
 */
export function getStaticPrefix(user: User) {
  return `${getUserStoragePrefix(user)}/${FILE_STATIC_DIRECTORY_NAME}`
}

/**
 * Returns the storage prefix for a user's previews
 */
export function getUserPreviewsPrefix(user: User) {
  return `${getUserStoragePrefix(user)}/${FILE_PREVIEWS_DIRECTORY_NAME}`
}

/**
 * Generates a storage key for an unsorted file
 */
export function unsortedStorageKey(fileUuid: string, filename: string) {
  const fileExtension = path.extname(filename)
  return `${FILE_UNSORTED_DIRECTORY_NAME}/${fileUuid}${fileExtension}`
}

/**
 * Generates a storage key for a preview image
 */
export function previewStorageKey(fileUuid: string, page: number) {
  return `${FILE_PREVIEWS_DIRECTORY_NAME}/${fileUuid}.${page}.webp`
}

/**
 * Generates a storage key for a final transaction file
 */
export function getTransactionStorageKey(fileUuid: string, filename: string, transaction: Transaction) {
  const fileExtension = path.extname(filename)
  const storedFileName = `${fileUuid}${fileExtension}`
  return formatStoragePath(storedFileName, transaction.issuedAt || new Date())
}

/**
 * Get the full storage key for a File record
 */
export function getFullStorageKey(user: User, file: FileRecord) {
  const userPrefix = getUserStoragePrefix(user)
  return `${userPrefix}/${file.path}`
}

/**
 * Formats a path based on date, e.g. 2024/05/filename.ext
 */
function formatStoragePath(filename: string, date: Date, format = "{YYYY}/{MM}/{name}{ext}") {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const ext = path.extname(filename)
  const name = path.basename(filename, ext)

  return format
    .replace("{YYYY}", String(year))
    .replace("{MM}", month)
    .replace("{name}", name)
    .replace("{ext}", ext)
}

/**
 * Verifies if user has enough storage left
 */
export function isEnoughStorageToUploadFile(user: User, fileSize: number) {
  // -1 means unlimited
  if (user.storageLimit < 0) {
    return true
  }
  return user.storageUsed + fileSize <= user.storageLimit
}
