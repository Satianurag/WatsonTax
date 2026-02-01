
import { supabaseAdmin } from "@/lib/supabase"

type BackupSetting = {
  filename: string
  tableName: string // Changed from model delegate to tableName
  backup: (userId: string, row: any) => Record<string, unknown>
  restore: (userId: string, json: Record<string, unknown>) => any
}

// Ordering is important here
export const MODEL_BACKUP: BackupSetting[] = [
  {
    filename: "settings.json",
    tableName: "settings",
    backup: (userId: string, row: any) => {
      return {
        id: row.id,
        code: row.code,
        name: row.name,
        description: row.description,
        value: row.value,
      }
    },
    restore: (userId: string, json: Record<string, unknown>) => {
      return {
        code: json.code, // Supabase insert data (snake_case mapped if needed, but settings is regular)
        name: json.name,
        description: json.description,
        value: json.value,
        user_id: userId,
      }
    },
  },
  {
    filename: "currencies.json",
    tableName: "currencies",
    backup: (userId: string, row: any) => {
      return {
        id: row.id,
        code: row.code,
        name: row.name,
      }
    },
    restore: (userId: string, json: Record<string, unknown>) => {
      return {
        code: json.code,
        name: json.name,
        user_id: userId,
      }
    },
  },
  {
    filename: "categories.json",
    tableName: "categories",
    backup: (userId: string, row: any) => {
      return {
        id: row.id,
        code: row.code,
        name: row.name,
        color: row.color,
        llm_prompt: row.llm_prompt,
        createdAt: row.created_at,
      }
    },
    restore: (userId: string, json: Record<string, unknown>) => {
      return {
        code: json.code,
        name: json.name,
        color: json.color,
        llm_prompt: json.llm_prompt,
        created_at: json.createdAt, // Map camelCase json to snake_case DB
        user_id: userId,
      }
    },
  },
  {
    filename: "projects.json",
    tableName: "projects",
    backup: (userId: string, row: any) => {
      return {
        id: row.id,
        code: row.code,
        name: row.name,
        color: row.color,
        llm_prompt: row.llm_prompt,
        createdAt: row.created_at,
      }
    },
    restore: (userId: string, json: Record<string, unknown>) => {
      return {
        code: json.code,
        name: json.name,
        color: json.color,
        llm_prompt: json.llm_prompt,
        created_at: json.createdAt,
        user_id: userId,
      }
    },
  },
  {
    filename: "fields.json",
    tableName: "fields",
    backup: (userId: string, row: any) => {
      return {
        id: row.id,
        code: row.code,
        name: row.name,
        type: row.type,
        llm_prompt: row.llm_prompt,
        options: row.options,
        isVisibleInList: row.is_visible_in_list,
        isVisibleInAnalysis: row.is_visible_in_analysis,
        isRequired: row.is_required,
        isExtra: row.is_extra,
      }
    },
    restore: (userId: string, json: Record<string, unknown>) => {
      return {
        code: json.code,
        name: json.name,
        type: json.type,
        llm_prompt: json.llm_prompt,
        options: json.options,
        is_visible_in_list: json.isVisibleInList,
        is_visible_in_analysis: json.isVisibleInAnalysis,
        is_required: json.isRequired,
        is_extra: json.isExtra,
        user_id: userId,
      }
    },
  },
  {
    filename: "files.json",
    tableName: "files",
    backup: (userId: string, row: any) => {
      return {
        id: row.id,
        filename: row.filename,
        path: row.path,
        metadata: row.metadata,
        isReviewed: row.is_reviewed,
        mimetype: row.mimetype,
        createdAt: row.created_at,
      }
    },
    restore: (userId: string, json: Record<string, unknown>) => {
      return {
        // id: json.id, // Usually DB auto-generates ID, or we keep it? 
        // Prisma code kept ID if creating via nested connect? No, create({ data }).
        // If ID is uuid, we can insert it.
        id: json.id,
        filename: json.filename,
        path: typeof json.path === "string" ? json.path.replace(/^.*\/uploads\//, "") : "",
        metadata: json.metadata,
        is_reviewed: json.isReviewed,
        mimetype: json.mimetype,
        user_id: userId,
      }
    },
  },
  {
    filename: "transactions.json",
    tableName: "transactions",
    backup: (userId: string, row: any) => {
      return {
        id: row.id,
        name: row.name,
        description: row.description,
        merchant: row.merchant,
        total: row.total,
        currencyCode: row.currency_code,
        convertedTotal: row.converted_total,
        convertedCurrencyCode: row.converted_currency_code,
        type: row.type,
        note: row.note,
        files: row.files,
        extra: row.extra,
        categoryCode: row.category_code,
        projectCode: row.project_code,
        issuedAt: row.issued_at,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        text: row.text,
      }
    },
    restore: (userId: string, json: Record<string, unknown>) => {
      return {
        id: json.id,
        name: json.name,
        description: json.description,
        merchant: json.merchant,
        total: json.total,
        currency_code: json.currencyCode,
        converted_total: json.convertedTotal,
        converted_currency_code: json.convertedCurrencyCode,
        type: json.type,
        note: json.note,
        files: json.files,
        extra: json.extra,
        issued_at: json.issuedAt,
        user_id: userId,
        category_code: json.categoryCode,
        project_code: json.projectCode,
      }
    },
  },
]

export async function modelToJSON(userId: string, backupSettings: BackupSetting): Promise<string> {
  const { data } = await supabaseAdmin.from(backupSettings.tableName).select().eq("user_id", userId)

  if (!data || !Array.isArray(data) || data.length === 0) {
    return "[]"
  }

  return JSON.stringify(
    data.map((row: any) => backupSettings.backup(userId, row)),
    null,
    2
  )
}

export async function modelFromJSON(
  userId: string,
  backupSettings: BackupSetting,
  jsonContent: string
): Promise<number> {
  if (!jsonContent) return 0

  try {
    const records = JSON.parse(jsonContent)

    if (!records || !Array.isArray(records) || records.length === 0) {
      return 0
    }

    let insertedCount = 0
    const batchSize = 100
    const processedRecords = []

    for (const rawRecord of records) {
      if (!rawRecord || typeof rawRecord !== "object") continue
      const record = preprocessRowData(rawRecord as Record<string, unknown>)

      try {
        const data = backupSettings.restore(userId, record)
        processedRecords.push(data)
      } catch (error) {
        console.error(`Error processing record for import:`, error)
      }
    }

    // Bulk insert in batches
    for (let i = 0; i < processedRecords.length; i += batchSize) {
      const batch = processedRecords.slice(i, i + batchSize)
      const { error } = await supabaseAdmin.from(backupSettings.tableName).insert(batch)
      if (!error) {
        insertedCount += batch.length
      } else {
        console.error("Error bulk inserting backup:", error)
      }
    }

    return insertedCount
  } catch (error) {
    console.error(`Error parsing JSON content:`, error)
    return 0
  }
}

function preprocessRowData(row: Record<string, any>): Record<string, any> {
  const processedRow: Record<string, any> = {}

  for (const [key, value] of Object.entries(row)) {
    if (value === "" || value === "null" || value === undefined) {
      processedRow[key] = null
      continue
    }

    // Try to parse JSON for object fields
    if (typeof value === "string" && (value.startsWith("{") || value.startsWith("["))) {
      try {
        processedRow[key] = JSON.parse(value)
        continue
      } catch (e) {
        // Not valid JSON, continue with normal processing
      }
    }

    // Handle dates (checking for ISO date format)
    if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z?$/.test(value)) {
      processedRow[key] = new Date(value)
      continue
    }

    // Handle numbers
    if (typeof value === "string" && !isNaN(Number(value)) && key !== "id" && !key.endsWith("Code")) {
      // Convert numbers but preserving string IDs
      processedRow[key] = Number(value)
      continue
    }

    // Default: keep as is
    processedRow[key] = value
  }

  return processedRow
}
