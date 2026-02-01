
import { supabaseAdmin } from "@/lib/supabase"

// Assuming User type comes from somewhere or we just take user.id
export const getAppData = async (user: { id: string }, app: string) => {
  const { data } = await supabaseAdmin
    .from("app_data")
    .select()
    .eq("user_id", user.id)
    .eq("app", app)
    .maybeSingle()

  return data?.data
}

export const setAppData = async (user: { id: string }, app: string, data: any) => {
  await supabaseAdmin
    .from("app_data")
    .upsert({
      user_id: user.id,
      app,
      data
    }, { onConflict: 'user_id, app' })
}
