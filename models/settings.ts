
import { supabaseAdmin } from "@/lib/supabase"
import { cache } from "react"

export type SettingsMap = Record<string, string>

/**
 * Helper to extract LLM provider settings from SettingsMap.
 * Now returns watsonx configuration only - legacy providers removed.
 */
export function getLLMSettings(_settings: SettingsMap) {
  // watsonx is configured via environment variables, not user settings
  // This function returns a compatible structure for backwards compatibility
  return {
    providers: [
      {
        provider: "watsonx",
        apiKey: process.env.WATSONX_API_KEY || "",
        model: process.env.WATSONX_MODEL || "ibm/granite-vision-3-2-2b",
      }
    ],
  }
}

export const getSettings = cache(async (userId: string): Promise<SettingsMap> => {
  const { data: settings } = await supabaseAdmin
    .from("settings")
    .select()
    .eq("user_id", userId) // snake_case

  if (!settings) return {}

  return settings.reduce((acc: SettingsMap, setting: any) => {
    acc[setting.code] = setting.value || ""
    return acc
  }, {} as SettingsMap)
})

export const updateSettings = cache(async (userId: string, code: string, value: string | undefined) => {
  const { data } = await supabaseAdmin
    .from("settings")
    .upsert({
      user_id: userId,
      code,
      name: code, // Default name to code
      value,
    }, { onConflict: 'user_id, code' })
    .select()
    .single()

  return data
})
