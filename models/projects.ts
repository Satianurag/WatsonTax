
import { supabaseAdmin } from "@/lib/supabase"
import { codeFromName } from "@/lib/utils"
import { cache } from "react"

export type ProjectData = {
  [key: string]: unknown
}

export interface Project {
  id: string
  code: string
  name: string
  color: string | null
  llm_prompt: string | null
  userId: string
  createdAt: Date
}

function mapProject(row: any): Project | null {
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

export const getProjects = cache(async (userId: string) => {
  const { data } = await supabaseAdmin
    .from("projects")
    .select()
    .eq("user_id", userId)
    .order("name", { ascending: true })

  return (data || []).map(mapProject)
})

export const getProjectByCode = cache(async (userId: string, code: string) => {
  const { data } = await supabaseAdmin
    .from("projects")
    .select()
    .eq("user_id", userId)
    .eq("code", code)
    .maybeSingle()

  return mapProject(data)
})

export const createProject = async (userId: string, project: ProjectData) => {
  if (!project.code) {
    project.code = codeFromName(project.name as string)
  }

  const insertData = {
    user_id: userId,
    code: project.code,
    name: project.name,
    color: project.color,
    llm_prompt: project.llmPrompt || project.llm_prompt,
  }

  const { data, error } = await supabaseAdmin
    .from("projects")
    .insert(insertData)
    .select()
    .single()

  if (error) throw error
  return mapProject(data)
}

export const updateProject = async (userId: string, code: string, project: ProjectData) => {
  const updateData: any = { ...project }
  if (updateData.llmPrompt) {
    updateData.llm_prompt = updateData.llmPrompt
    delete updateData.llmPrompt
  }

  const { data, error } = await supabaseAdmin
    .from("projects")
    .update(updateData)
    .eq("user_id", userId)
    .eq("code", code)
    .select()
    .single()

  if (error) throw error
  return mapProject(data)
}

export const deleteProject = async (userId: string, code: string) => {
  // Update transactions first
  await supabaseAdmin
    .from("transactions")
    .update({ project_code: null })
    .eq("user_id", userId)
    .eq("project_code", code)

  const { data, error } = await supabaseAdmin
    .from("projects")
    .delete()
    .eq("user_id", userId)
    .eq("code", code)
    .select()
    .single()

  if (error) throw error
  return mapProject(data)
}
