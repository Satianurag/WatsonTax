
import { supabaseAdmin } from "@/lib/supabase"
import { cache } from "react"
import { getFields } from "./fields"
import { deleteFile } from "./files"

export type TransactionData = {
  name?: string | null
  description?: string | null
  merchant?: string | null
  total?: number | null
  currencyCode?: string | null
  convertedTotal?: number | null
  convertedCurrencyCode?: string | null
  type?: string | null
  items?: TransactionData[] | undefined
  note?: string | null
  files?: string[] | undefined
  extra?: Record<string, unknown>
  categoryCode?: string | null
  projectCode?: string | null
  issuedAt?: Date | string | null
  text?: string | null
  [key: string]: unknown
}

export type TransactionFilters = {
  search?: string
  dateFrom?: string
  dateTo?: string
  ordering?: string
  categoryCode?: string
  projectCode?: string
  type?: string
  page?: number
}

export type TransactionPagination = {
  limit: number
  offset: number
}

export interface Transaction {
  id: string
  userId: string
  name: string | null
  description: string | null
  merchant: string | null
  total: number | null
  currencyCode: string | null
  convertedTotal: number | null
  convertedCurrencyCode: string | null
  type: string | null
  items: any
  note: string | null
  files: any
  extra: any
  categoryCode: string | null
  projectCode: string | null
  issuedAt: Date | null
  createdAt: Date | null
  updatedAt: Date | null
  text: string | null

  // Relations
  category?: any
  project?: any
}

function mapTransaction(row: any): Transaction {
  if (!row) throw new Error("Transaction mapping failed: row is null")
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    description: row.description,
    merchant: row.merchant,
    total: row.total,
    currencyCode: row.currency_code,
    convertedTotal: row.converted_total,
    convertedCurrencyCode: row.converted_currency_code,
    type: row.type,
    items: row.items,
    note: row.note,
    files: row.files || [],
    extra: row.extra,
    categoryCode: row.category_code,
    projectCode: row.project_code,
    issuedAt: row.issued_at ? new Date(row.issued_at) : null,
    createdAt: row.created_at ? new Date(row.created_at) : null,
    updatedAt: row.updated_at ? new Date(row.updated_at) : null,
    text: row.text,

    category: row.categories, // Mapped from join
    project: row.projects,   // Mapped from join
  }
}

export const getTransactions = cache(
  async (
    userId: string,
    filters?: TransactionFilters,
    pagination?: TransactionPagination
  ): Promise<{
    transactions: any[]
    total: number
  }> => {
    let query = supabaseAdmin
      .from("transactions")
      .select("*, categories(*), projects(*)", { count: 'exact' })
      .eq("user_id", userId)

    if (filters) {
      if (filters.search) {
        const term = filters.search
        // OR filtering: name, merchant, description, note, text
        query = query.or(`name.ilike.%${term}%,merchant.ilike.%${term}%,description.ilike.%${term}%,note.ilike.%${term}%,text.ilike.%${term}%`)
      }

      if (filters.dateFrom) {
        query = query.gte("issued_at", new Date(filters.dateFrom).toISOString())
      }
      if (filters.dateTo) {
        query = query.lte("issued_at", new Date(filters.dateTo).toISOString())
      }

      if (filters.categoryCode) {
        query = query.eq("category_code", filters.categoryCode)
      }

      if (filters.projectCode) {
        query = query.eq("project_code", filters.projectCode)
      }

      if (filters.type) {
        query = query.eq("type", filters.type)
      }

      if (filters.ordering) {
        const isDesc = filters.ordering.startsWith("-")
        const field = isDesc ? filters.ordering.slice(1) : filters.ordering
        // Map field names if they differ
        const dbField = field === "issuedAt" ? "issued_at" : field
        query = query.order(dbField, { ascending: !isDesc })
      } else {
        query = query.order("issued_at", { ascending: false })
      }
    } else {
      query = query.order("issued_at", { ascending: false })
    }

    if (pagination) {
      query = query.range(pagination.offset, pagination.offset + pagination.limit - 1)
    }

    const { data, count, error } = await query

    if (error) throw error

    return {
      transactions: (data || []).map(mapTransaction),
      total: count || 0
    }
  }
)

export const getTransactionById = cache(async (id: string, userId: string): Promise<Transaction | null> => {
  const { data } = await supabaseAdmin
    .from("transactions")
    .select("*, categories(*), projects(*)")
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle()

  return data ? mapTransaction(data) : null
})

export const getTransactionsByFileId = cache(async (fileId: string, userId: string) => {
  const { data } = await supabaseAdmin
    .from("transactions")
    .select("*, categories(*), projects(*)")
    // files is JSONB array. 
    // Supabase has .contains operator.
    .contains("files", [fileId])
    .eq("user_id", userId)

  return (data || []).map(mapTransaction)
})

export const createTransaction = async (userId: string, data: TransactionData): Promise<Transaction> => {
  const { standard, extra } = await splitTransactionDataExtraFields(data, userId)

  const insertData = {
    user_id: userId,
    name: standard.name,
    description: standard.description,
    merchant: standard.merchant,
    total: standard.total,
    currency_code: standard.currencyCode,
    converted_total: standard.convertedTotal,
    converted_currency_code: standard.convertedCurrencyCode,
    type: standard.type,
    items: data.items,
    note: standard.note,
    files: standard.files || [],
    extra: extra,
    category_code: standard.categoryCode,
    project_code: standard.projectCode,
    issued_at: standard.issuedAt,
    text: standard.text,
  }

  const { data: newTransaction, error } = await supabaseAdmin
    .from("transactions")
    .insert(insertData)
    .select()
    .single()

  if (error) throw error
  return mapTransaction(newTransaction)
}

export const updateTransaction = async (id: string, userId: string, data: TransactionData) => {
  const { standard, extra } = await splitTransactionDataExtraFields(data, userId)

  const updateData: any = {
    extra: extra,
    items: data.items || [],
  }

  if (standard.name !== undefined) updateData.name = standard.name
  if (standard.description !== undefined) updateData.description = standard.description
  if (standard.merchant !== undefined) updateData.merchant = standard.merchant
  if (standard.total !== undefined) updateData.total = standard.total
  if (standard.currencyCode !== undefined) updateData.currency_code = standard.currencyCode
  if (standard.convertedTotal !== undefined) updateData.converted_total = standard.convertedTotal
  if (standard.convertedCurrencyCode !== undefined) updateData.converted_currency_code = standard.convertedCurrencyCode
  if (standard.type !== undefined) updateData.type = standard.type
  if (standard.note !== undefined) updateData.note = standard.note
  if (standard.categoryCode !== undefined) updateData.category_code = standard.categoryCode
  if (standard.projectCode !== undefined) updateData.project_code = standard.projectCode
  if (standard.issuedAt !== undefined) updateData.issued_at = standard.issuedAt
  if (standard.text !== undefined) updateData.text = standard.text

  const { data: updatedTransaction, error } = await supabaseAdmin
    .from("transactions")
    .update(updateData)
    .eq("id", id)
    .eq("user_id", userId)
    .select()
    .single()

  if (error) throw error
  return mapTransaction(updatedTransaction)
}

export const updateTransactionFiles = async (id: string, userId: string, files: string[]): Promise<Transaction> => {
  const { data, error } = await supabaseAdmin
    .from("transactions")
    .update({ files })
    .eq("id", id)
    .eq("user_id", userId)
    .select()
    .single()

  if (error) throw error
  return mapTransaction(data)
}

export const deleteTransaction = async (id: string, userId: string) => {
  const transaction = await getTransactionById(id, userId)

  if (transaction) {
    const files = Array.isArray(transaction.files) ? transaction.files : []

    for (const fileId of files as string[]) {
      if ((await getTransactionsByFileId(fileId, userId)).length <= 1) {
        await deleteFile(fileId, userId)
      }
    }

    const { data, error } = await supabaseAdmin
      .from("transactions")
      .delete()
      .eq("id", id)
      .eq("user_id", userId)
      .select()
      .single()

    if (error) throw error
    return mapTransaction(data)
  }
}

export const bulkDeleteTransactions = async (ids: string[], userId: string) => {
  const { data, error } = await supabaseAdmin
    .from("transactions")
    .delete()
    .in("id", ids)
    .eq("user_id", userId)
    .select()

  if (error) throw error
  return { count: data?.length || 0 }
}

const splitTransactionDataExtraFields = async (
  data: TransactionData,
  userId: string
): Promise<{ standard: TransactionData; extra: any }> => {
  const fields = await getFields(userId)
  const fieldMap = fields.reduce(
    (acc: any, field: any) => {
      acc[field.code] = field
      return acc
    },
    {} as Record<string, any>
  )

  const standard: TransactionData = {}
  const extra: Record<string, unknown> = {}

  Object.entries(data).forEach(([key, value]) => {
    const fieldDef = fieldMap[key]
    if (fieldDef) {
      if (fieldDef.isExtra) {
        extra[key] = value
      } else {
        standard[key] = value
      }
    }
  })

  return { standard, extra }
}
