
import { supabaseAdmin } from "@/lib/supabase"
import { cache } from "react"

export interface Currency {
  code: string
  name: string
  userId: string
}

function mapCurrency(row: any): Currency | null {
  if (!row) return null
  return {
    code: row.code,
    name: row.name,
    userId: row.user_id,
  }
}

export const getCurrencies = cache(async (userId: string) => {
  const { data } = await supabaseAdmin
    .from("currencies")
    .select()
    .eq("user_id", userId)
    .order("code", { ascending: true })

  return (data || []).map(mapCurrency)
})

export const createCurrency = async (userId: string, currency: any) => {
  const { data, error } = await supabaseAdmin
    .from("currencies")
    .insert({
      ...currency,
      user_id: userId
    })
    .select()
    .single()

  if (error) throw error
  return mapCurrency(data)
}

export const updateCurrency = async (userId: string, code: string, currency: any) => {
  const { data, error } = await supabaseAdmin
    .from("currencies")
    .update(currency)
    .eq("user_id", userId)
    .eq("code", code)
    .select()
    .single()

  if (error) throw error
  return mapCurrency(data)
}

export const deleteCurrency = async (userId: string, code: string) => {
  const { data, error } = await supabaseAdmin
    .from("currencies")
    .delete()
    .eq("user_id", userId)
    .eq("code", code)
    .select()
    .single()

  if (error) throw error
  return mapCurrency(data)
}
