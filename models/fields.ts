
import { supabaseAdmin } from "@/lib/supabase"
import { codeFromName } from "@/lib/utils"
import { cache } from "react"

export type FieldData = {
  [key: string]: unknown
}

export interface Field {
  id: string
  userId: string
  code: string
  name: string
  type: string
  llm_prompt: string | null
  options: any
  createdAt: Date
  isVisibleInList: boolean
  isVisibleInAnalysis: boolean
  isRequired: boolean
  isExtra: boolean
}

function mapField(row: any): Field | null {
  if (!row) return null
  return {
    id: row.id,
    userId: row.user_id,
    code: row.code,
    name: row.name,
    type: row.type,
    llm_prompt: row.llm_prompt,
    options: row.options,
    createdAt: new Date(row.created_at),
    isVisibleInList: row.is_visible_in_list,
    isVisibleInAnalysis: row.is_visible_in_analysis,
    isRequired: row.is_required,
    isExtra: row.is_extra,
  }
}

export const getFields = cache(async (userId: string) => {
  const { data } = await supabaseAdmin
    .from("fields")
    .select()
    .eq("user_id", userId)
    .order("created_at", { ascending: true })

  return (data || []).map(mapField)
})

export const createField = async (userId: string, field: FieldData) => {
  if (!field.code) {
    field.code = codeFromName(field.name as string)
  }

  const insertData = {
    user_id: userId,
    code: field.code,
    name: field.name,
    type: field.type,
    llm_prompt: field.llmPrompt || field.llm_prompt,
    options: field.options,
    is_visible_in_list: field.isVisibleInList ?? field.is_visible_in_list,
    is_visible_in_analysis: field.isVisibleInAnalysis ?? field.is_visible_in_analysis,
    is_required: field.isRequired ?? field.is_required,
    is_extra: field.isExtra ?? field.is_extra,
  }

  const { data, error } = await supabaseAdmin
    .from("fields")
    .insert(insertData)
    .select()
    .single()

  if (error) throw error
  return mapField(data)
}

export const updateField = async (userId: string, code: string, field: FieldData) => {
  const updateData: any = { ...field }

  if (field.llmPrompt) { updateData.llm_prompt = field.llmPrompt; delete updateData.llmPrompt }
  if (field.isVisibleInList !== undefined) { updateData.is_visible_in_list = field.isVisibleInList; delete updateData.isVisibleInList }
  if (field.isVisibleInAnalysis !== undefined) { updateData.is_visible_in_analysis = field.isVisibleInAnalysis; delete updateData.isVisibleInAnalysis }
  if (field.isRequired !== undefined) { updateData.is_required = field.isRequired; delete updateData.isRequired }
  if (field.isExtra !== undefined) { updateData.is_extra = field.isExtra; delete updateData.isExtra }

  const { data, error } = await supabaseAdmin
    .from("fields")
    .update(updateData)
    .eq("user_id", userId)
    .eq("code", code)
    .select()
    .single()

  if (error) throw error
  return mapField(data)
}

export const deleteField = async (userId: string, code: string) => {
  const { data, error } = await supabaseAdmin
    .from("fields")
    .delete()
    .eq("user_id", userId)
    .eq("code", code)
    .select()
    .single()

  if (error) throw error
  return mapField(data)
}
