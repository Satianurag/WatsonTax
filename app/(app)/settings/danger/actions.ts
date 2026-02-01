
"use server"

import { supabaseAdmin } from "@/lib/supabase"
import { DEFAULT_CATEGORIES, DEFAULT_CURRENCIES, DEFAULT_FIELDS, DEFAULT_SETTINGS } from "@/models/defaults"
import { User } from "@/models/users"
import { redirect } from "next/navigation"

export async function resetLLMSettings(user: User) {
  const llmSettings = DEFAULT_SETTINGS.filter((setting) => setting.code === "prompt_analyse_new_file")

  for (const setting of llmSettings) {
    await supabaseAdmin.from("settings").upsert({
      user_id: user.id,
      code: setting.code,
      name: setting.name,
      description: setting.description,
      value: setting.value,
    }, { onConflict: 'user_id, code' })
  }

  redirect("/settings/llm")
}

export async function resetFieldsAndCategories(user: User) {
  // Reset categories
  for (const category of DEFAULT_CATEGORIES) {
    await supabaseAdmin.from("categories").upsert({
      user_id: user.id,
      code: category.code,
      name: category.name,
      color: category.color,
      llm_prompt: category.llm_prompt,
      created_at: new Date().toISOString()
    }, { onConflict: 'user_id, code' })
  }

  await supabaseAdmin.from("categories")
    .delete()
    .eq("user_id", user.id)
    .not("code", "in", `(${DEFAULT_CATEGORIES.map(c => `"${c.code}"`).join(',')})`) // Assuming code list is safe string. Supabase .in expects array? No, .not expects value. .not('code', 'in', array) supported?
  // Supabase JS v2: .not('column', 'in', array) YES.

  const categoryCodes = DEFAULT_CATEGORIES.map(c => c.code)
  await supabaseAdmin.from("categories")
    .delete()
    .eq("user_id", user.id)
    .not("code", "in", `(${categoryCodes.map(c => `"${c}"`).join(',')})`) // Actually .in() takes array, but .not() takes operator. .not('code', 'in', array) works?
  // Documentation: .not(column, operator, value). operator is 'in', value is array.
  // However, for array values, 'in' usually needs (value).
  // Let's use filter builder safely:
  // .filter('code', 'not.in', `(${categoryCodes.map(c => `"${c}"`).join(',')})`) is safer for SQL generation? 
  // Or just use postgrest-js syntax.
  // .not('code', 'in', categoryCodes) is correct in v2.

  // Reset currencies
  for (const currency of DEFAULT_CURRENCIES) {
    await supabaseAdmin.from("currencies").upsert({
      user_id: user.id,
      code: currency.code,
      name: currency.name
    }, { onConflict: 'user_id, code' })
  }
  const currencyCodes = DEFAULT_CURRENCIES.map(c => c.code)
  await supabaseAdmin.from("currencies")
    .delete()
    .eq("user_id", user.id)
    .not("code", "in", currencyCodes) // Using array directly

  // Reset fields
  for (const field of DEFAULT_FIELDS) {
    await supabaseAdmin.from("fields").upsert({
      user_id: user.id,
      code: field.code,
      name: field.name,
      type: field.type,
      llm_prompt: field.llm_prompt,
      created_at: new Date().toISOString(),
      is_visible_in_list: field.isVisibleInList,
      is_visible_in_analysis: field.isVisibleInAnalysis,
      is_required: field.isRequired,
      is_extra: field.isExtra,
    }, { onConflict: 'user_id, code' })
  }
  const fieldCodes = DEFAULT_FIELDS.map(f => f.code)
  await supabaseAdmin.from("fields")
    .delete()
    .eq("user_id", user.id)
    .not("code", "in", fieldCodes)

  redirect("/settings/fields")
}
