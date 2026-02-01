
import { supabaseAdmin } from "@/lib/supabase"
import { codeFromName } from "@/lib/utils"
import { cache } from "react"

export type CategoryData = {
  [key: string]: unknown
}

export interface Category {
  id: string
  code: string
  name: string
  color: string | null
  llm_prompt: string | null
  userId: string
  createdAt: Date
}

function mapCategory(row: any): Category | null {
  if (!row) return null
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    color: row.color,
    llm_prompt: row.llm_prompt,
    userId: row.user_id,
    createdAt: new Date(row.created_at),
  }
}

export const getCategories = cache(async (userId: string) => {
  const { data } = await supabaseAdmin
    .from("categories")
    .select()
    .eq("user_id", userId)
    .order("name", { ascending: true }) // orderBy: { name: "asc" }

  return (data || []).map(mapCategory)
})

export const getCategoryByCode = cache(async (userId: string, code: string) => {
  const { data } = await supabaseAdmin
    .from("categories")
    .select()
    .eq("user_id", userId)
    .eq("code", code)
    .maybeSingle()

  return mapCategory(data)
})

export const createCategory = async (userId: string, category: CategoryData) => {
  if (!category.code) {
    category.code = codeFromName(category.name as string)
  }

  const insertData = {
    user_id: userId,
    code: category.code,
    name: category.name,
    color: category.color,
    llm_prompt: category.llmPrompt || category.llm_prompt,
  }

  const { data, error } = await supabaseAdmin
    .from("categories")
    .insert(insertData)
    .select()
    .single()

  if (error) throw error
  return mapCategory(data)
}

export const updateCategory = async (userId: string, code: string, category: CategoryData) => {
  const updateData: any = { ...category }
  if (updateData.llmPrompt) {
    updateData.llm_prompt = updateData.llmPrompt
    delete updateData.llmPrompt
  }

  const { data, error } = await supabaseAdmin
    .from("categories")
    .update(updateData)
    .eq("user_id", userId)
    .eq("code", code)
    .select()
    .single()

  if (error) throw error
  return mapCategory(data)
}

export const deleteCategory = async (userId: string, code: string) => {
  // Update transactions first (disconnect category)
  await supabaseAdmin
    .from("transactions")
    .update({ category_code: null })
    .eq("user_id", userId)
    .eq("category_code", code)

  const { data, error } = await supabaseAdmin
    .from("categories")
    .delete()
    .eq("user_id", userId)
    .eq("code", code)
    .select()
    .single()

  if (error) throw error
  return mapCategory(data)
}
