
"use server"

import { supabaseAdmin } from "@/lib/supabase"
import { cache } from "react"
import { getFullStorageKey } from "@/lib/files"
import { deleteFile as storageDeleteFile } from "@/lib/storage"
import { getUserById } from "./users"
import { getTransactionById } from "./transactions"

export interface FileRecord {
  id: string
  userId: string
  path: string
  filename: string
  mimetype: string
  createdAt: Date
  updatedAt: Date
  isReviewed: boolean
  isSplitted: boolean
  cachedParseResult: any
  metadata?: any
}

function mapFile(row: any): FileRecord | null {
  if (!row) return null
  return {
    id: row.id,
    userId: row.user_id,
    path: row.path,
    filename: row.filename,
    mimetype: row.mimetype,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.created_at), // Supabase files might not have updated_at, using created_at as fallback if missing
    isReviewed: row.is_reviewed,
    isSplitted: row.is_splitted,
    cachedParseResult: row.cached_parse_result,
    metadata: row.metadata,
  }
}

export const getUnsortedFiles = cache(async (userId: string) => {
  const { data } = await supabaseAdmin
    .from("files")
    .select()
    .eq("user_id", userId)
    .eq("is_reviewed", false)
    .order("created_at", { ascending: false })

  return (data || []).map(mapFile)
})

export const getUnsortedFilesCount = cache(async (userId: string) => {
  const { count, error } = await supabaseAdmin
    .from("files")
    .select("*", { count: 'exact', head: true })
    .eq("user_id", userId)
    .eq("is_reviewed", false)

  if (error) throw error
  return count
})

export const getFileById = cache(async (id: string, userId: string) => {
  const { data } = await supabaseAdmin
    .from("files")
    .select()
    .eq("user_id", userId)
    .eq("id", id)
    .maybeSingle()

  return mapFile(data)
})

export const getFilesByTransactionId = cache(async (id: string, userId: string) => {
  const transaction = await getTransactionById(id, userId)
  if (transaction && transaction.files && Array.isArray(transaction.files) && transaction.files.length > 0) {
    const { data } = await supabaseAdmin
      .from("files")
      .select()
      .eq("user_id", userId)
      .in("id", transaction.files as string[])
      .order("created_at", { ascending: true })

    return (data || []).map(mapFile)
  }
  return []
})

export const createFile = async (userId: string, data: any) => {
  const insertData = {
    ...data,
    filename: data.filename || data.name,
    user_id: userId,
    is_reviewed: data.isReviewed ?? false,
    is_splitted: data.isSplitted ?? false,
    cached_parse_result: data.cachedParseResult
  }
  if (data.isReviewed !== undefined) delete insertData.isReviewed
  if (data.isSplitted !== undefined) delete insertData.isSplitted
  if (data.cachedParseResult !== undefined) delete insertData.cachedParseResult

  const { data: newFile, error } = await supabaseAdmin
    .from("files")
    .insert(insertData)
    .select()
    .single()

  if (error) throw error
  return mapFile(newFile)
}

export const updateFile = async (id: string, userId: string, data: any) => {
  const updateData = { ...data }
  if (data.isReviewed !== undefined) { updateData.is_reviewed = data.isReviewed; delete updateData.isReviewed }
  if (data.isSplitted !== undefined) { updateData.is_splitted = data.isSplitted; delete updateData.isSplitted }
  if (data.cachedParseResult !== undefined) { updateData.cached_parse_result = data.cachedParseResult; delete updateData.cachedParseResult }

  const { data: updatedFile, error } = await supabaseAdmin
    .from("files")
    .update(updateData)
    .eq("user_id", userId)
    .eq("id", id)
    .select()
    .single()

  if (error) throw error
  return mapFile(updatedFile)
}

export const deleteFile = async (id: string, userId: string) => {
  const file = await getFileById(id, userId)
  if (!file) {
    return
  }

  try {
    const user = await getUserById(userId)
    if (user) {
      const storageKey = getFullStorageKey(user, file)
      await storageDeleteFile(storageKey)
    }
  } catch (error) {
    console.error("Error deleting file from storage:", error)
    // We continue deleting from DB even if COS delete fails
  }

  const { data, error } = await supabaseAdmin
    .from("files")
    .delete()
    .eq("user_id", userId)
    .eq("id", id)
    .select()
    .single()

  if (error) throw error
  return mapFile(data)
}
