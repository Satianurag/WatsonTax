
import { supabaseAdmin } from "@/lib/supabase"

function mapProgress(row: any) {
  if (!row) return null
  return {
    ...row,
    userId: row.user_id,
    createdAt: row.created_at,
  }
}

export const getOrCreateProgress = async (
  userId: string,
  id: string,
  type: string | null = null,
  data: any = null,
  total: number = 0
) => {
  const { data: existing } = await supabaseAdmin
    .from("progress")
    .select()
    .eq("id", id)
    .maybeSingle()

  if (existing) {
    return mapProgress(existing)
  }

  const { data: newProgress, error } = await supabaseAdmin
    .from("progress")
    .insert({
      id,
      user_id: userId,
      type: type || "unknown",
      data,
      total,
      current: 0
    })
    .select()
    .single()

  if (error) throw error
  return mapProgress(newProgress)
}

export const getProgressById = async (userId: string, id: string) => {
  const { data } = await supabaseAdmin
    .from("progress")
    .select()
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle()
  return mapProgress(data)
}

export const updateProgress = async (
  userId: string,
  id: string,
  fields: { current?: number; total?: number; data?: any }
) => {
  const { data, error } = await supabaseAdmin
    .from("progress")
    .update(fields)
    .eq("id", id)
    .eq("user_id", userId)
    .select() // updateMany in Prisma returns count, but app might use findFirst behavior logic?
  // Original: return await prisma.progress.updateMany(...)
  // updateMany returns { count: n }.
  // If we want to return the updated records or count?
  // The original code returned `updateMany` result.
  // If usage expects `{ count }`, I should return that.
  // Supabase update returns `data` (list of updated rows) if `select()` is called.
  // If I don't select, it returns `status`.
  // I'll return the count to be compatible.

  if (error) throw error
  return { count: data?.length || 0 } // mimicking simple updateMany
}

export const incrementProgress = async (userId: string, id: string, amount: number = 1) => {
  // Read-modify-write as we don't have atomic increment easily without RPC
  const { data: currentProgress } = await supabaseAdmin
    .from("progress")
    .select("current")
    .eq("id", id)
    .eq("user_id", userId)
    .single()

  if (currentProgress) {
    const newCurrent = (currentProgress.current || 0) + amount
    const { data, error } = await supabaseAdmin
      .from("progress")
      .update({ current: newCurrent })
      .eq("id", id)
      .eq("user_id", userId)
      .select()

    if (error) throw error
    return { count: data.length }
  }
  return { count: 0 }
}

export const getAllProgressByUser = async (userId: string) => {
  const { data } = await supabaseAdmin
    .from("progress")
    .select()
    .eq("user_id", userId)
    .order("created_at", { ascending: false })

  return (data || []).map(mapProgress)
}

export const deleteProgress = async (userId: string, id: string) => {
  const { data, error } = await supabaseAdmin
    .from("progress")
    .delete()
    .eq("id", id)
    .eq("user_id", userId)
    .select()

  if (error) throw error
  return { count: data.length }
}
