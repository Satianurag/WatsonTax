export type Json =
    | string
    | number
    | boolean
    | null
    | { [key: string]: Json | undefined }
    | Json[]

export type Database = {
    public: {
        Tables: {
            account: {
                Row: {
                    access_token: string | null
                    access_token_expires_at: string | null
                    account_id: string
                    created_at: string
                    id: string
                    id_token: string | null
                    password: string | null
                    provider_id: string
                    refresh_token: string | null
                    refresh_token_expires_at: string | null
                    scope: string | null
                    updated_at: string
                    user_id: string
                }
                Insert: {
                    access_token?: string | null
                    access_token_expires_at?: string | null
                    account_id: string
                    created_at?: string
                    id: string
                    id_token?: string | null
                    password?: string | null
                    provider_id: string
                    refresh_token?: string | null
                    refresh_token_expires_at?: string | null
                    scope?: string | null
                    updated_at?: string
                    user_id: string
                }
                Update: {
                    access_token?: string | null
                    access_token_expires_at?: string | null
                    account_id?: string
                    created_at?: string
                    id?: string
                    id_token?: string | null
                    password?: string | null
                    provider_id?: string
                    refresh_token?: string | null
                    refresh_token_expires_at?: string | null
                    scope?: string | null
                    updated_at?: string
                    user_id?: string
                }
                Relationships: [
                    {
                        foreignKeyName: "account_user_id_fkey"
                        columns: ["user_id"]
                        isOneToOne: false
                        referencedRelation: "users"
                        referencedColumns: ["id"]
                    },
                ]
            }
            app_data: {
                Row: {
                    app: string
                    data: Json
                    id: string
                    user_id: string
                }
                Insert: {
                    app: string
                    data: Json
                    id?: string
                    user_id: string
                }
                Update: {
                    app?: string
                    data?: Json
                    id?: string
                    user_id?: string
                }
                Relationships: [
                    {
                        foreignKeyName: "app_data_user_id_fkey"
                        columns: ["user_id"]
                        isOneToOne: false
                        referencedRelation: "users"
                        referencedColumns: ["id"]
                    },
                ]
            }
            categories: {
                Row: {
                    code: string
                    color: string
                    created_at: string
                    id: string
                    llm_prompt: string | null
                    name: string
                    user_id: string
                }
                Insert: {
                    code: string
                    color?: string
                    created_at?: string
                    id?: string
                    llm_prompt?: string | null
                    name: string
                    user_id: string
                }
                Update: {
                    code?: string
                    color?: string
                    created_at?: string
                    id?: string
                    llm_prompt?: string | null
                    name?: string
                    user_id?: string
                }
                Relationships: [
                    {
                        foreignKeyName: "categories_user_id_fkey"
                        columns: ["user_id"]
                        isOneToOne: false
                        referencedRelation: "users"
                        referencedColumns: ["id"]
                    },
                ]
            }
            currencies: {
                Row: {
                    code: string
                    id: string
                    name: string
                    user_id: string | null
                }
                Insert: {
                    code: string
                    id?: string
                    name: string
                    user_id?: string | null
                }
                Update: {
                    code?: string
                    id?: string
                    name?: string
                    user_id?: string | null
                }
                Relationships: [
                    {
                        foreignKeyName: "currencies_user_id_fkey"
                        columns: ["user_id"]
                        isOneToOne: false
                        referencedRelation: "users"
                        referencedColumns: ["id"]
                    },
                ]
            }
            fields: {
                Row: {
                    code: string
                    created_at: string
                    id: string
                    is_extra: boolean
                    is_required: boolean
                    is_visible_in_analysis: boolean
                    is_visible_in_list: boolean
                    llm_prompt: string | null
                    name: string
                    options: Json | null
                    type: string
                    user_id: string
                }
                Insert: {
                    code: string
                    created_at?: string
                    id?: string
                    is_extra?: boolean
                    is_required?: boolean
                    is_visible_in_analysis?: boolean
                    is_visible_in_list?: boolean
                    llm_prompt?: string | null
                    name: string
                    options?: Json | null
                    type?: string
                    user_id: string
                }
                Update: {
                    code?: string
                    created_at?: string
                    id?: string
                    is_extra?: boolean
                    is_required?: boolean
                    is_visible_in_analysis?: boolean
                    is_visible_in_list?: boolean
                    llm_prompt?: string | null
                    name?: string
                    options?: Json | null
                    type?: string
                    user_id?: string
                }
                Relationships: [
                    {
                        foreignKeyName: "fields_user_id_fkey"
                        columns: ["user_id"]
                        isOneToOne: false
                        referencedRelation: "users"
                        referencedColumns: ["id"]
                    },
                ]
            }
            files: {
                Row: {
                    cached_parse_result: Json | null
                    created_at: string
                    filename: string
                    id: string
                    is_reviewed: boolean
                    is_splitted: boolean
                    metadata: Json | null
                    mimetype: string
                    path: string
                    user_id: string
                }
                Insert: {
                    cached_parse_result?: Json | null
                    created_at?: string
                    filename: string
                    id?: string
                    is_reviewed?: boolean
                    is_splitted?: boolean
                    metadata?: Json | null
                    mimetype: string
                    path: string
                    user_id: string
                }
                Update: {
                    cached_parse_result?: Json | null
                    created_at?: string
                    filename?: string
                    id?: string
                    is_reviewed?: boolean
                    is_splitted?: boolean
                    metadata?: Json | null
                    mimetype?: string
                    path?: string
                    user_id?: string
                }
                Relationships: [
                    {
                        foreignKeyName: "files_user_id_fkey"
                        columns: ["user_id"]
                        isOneToOne: false
                        referencedRelation: "users"
                        referencedColumns: ["id"]
                    },
                ]
            }
            progress: {
                Row: {
                    created_at: string
                    current: number
                    data: Json | null
                    id: string
                    total: number
                    type: string
                    user_id: string
                }
                Insert: {
                    created_at?: string
                    current?: number
                    data?: Json | null
                    id?: string
                    total?: number
                    type: string
                    user_id: string
                }
                Update: {
                    created_at?: string
                    current?: number
                    data?: Json | null
                    id?: string
                    total?: number
                    type?: string
                    user_id?: string
                }
                Relationships: [
                    {
                        foreignKeyName: "progress_user_id_fkey"
                        columns: ["user_id"]
                        isOneToOne: false
                        referencedRelation: "users"
                        referencedColumns: ["id"]
                    },
                ]
            }
            projects: {
                Row: {
                    code: string
                    color: string
                    created_at: string
                    id: string
                    llm_prompt: string | null
                    name: string
                    user_id: string
                }
                Insert: {
                    code: string
                    color?: string
                    created_at?: string
                    id?: string
                    llm_prompt?: string | null
                    name: string
                    user_id: string
                }
                Update: {
                    code?: string
                    color?: string
                    created_at?: string
                    id?: string
                    llm_prompt?: string | null
                    name?: string
                    user_id?: string
                }
                Relationships: [
                    {
                        foreignKeyName: "projects_user_id_fkey"
                        columns: ["user_id"]
                        isOneToOne: false
                        referencedRelation: "users"
                        referencedColumns: ["id"]
                    },
                ]
            }
            sessions: {
                Row: {
                    created_at: string
                    expires_at: string
                    id: string
                    ip_address: string | null
                    token: string
                    updated_at: string
                    user_agent: string | null
                    user_id: string
                }
                Insert: {
                    created_at?: string
                    expires_at: string
                    id?: string
                    ip_address?: string | null
                    token: string
                    updated_at?: string
                    user_agent?: string | null
                    user_id: string
                }
                Update: {
                    created_at?: string
                    expires_at?: string
                    id?: string
                    ip_address?: string | null
                    token?: string
                    updated_at?: string
                    user_agent?: string | null
                    user_id?: string
                }
                Relationships: [
                    {
                        foreignKeyName: "sessions_user_id_fkey"
                        columns: ["user_id"]
                        isOneToOne: false
                        referencedRelation: "users"
                        referencedColumns: ["id"]
                    },
                ]
            }
            transactions: {
                Row: {
                    category_code: string | null
                    converted_currency_code: string | null
                    converted_total: number | null
                    created_at: string
                    currency_code: string | null
                    description: string | null
                    extra: Json | null
                    files: Json
                    id: string
                    issued_at: string | null
                    items: Json
                    merchant: string | null
                    name: string | null
                    note: string | null
                    project_code: string | null
                    text: string | null
                    total: number | null
                    type: string | null
                    updated_at: string
                    user_id: string
                }
                Insert: {
                    category_code?: string | null
                    converted_currency_code?: string | null
                    converted_total?: number | null
                    created_at?: string
                    currency_code?: string | null
                    description?: string | null
                    extra?: Json | null
                    files?: Json
                    id?: string
                    issued_at?: string | null
                    items?: Json
                    merchant?: string | null
                    name?: string | null
                    note?: string | null
                    project_code?: string | null
                    text?: string | null
                    total?: number | null
                    type?: string | null
                    updated_at?: string
                    user_id: string
                }
                Update: {
                    category_code?: string | null
                    converted_currency_code?: string | null
                    converted_total?: number | null
                    created_at?: string
                    currency_code?: string | null
                    description?: string | null
                    extra?: Json | null
                    files?: Json
                    id?: string
                    issued_at?: string | null
                    items?: Json
                    merchant?: string | null
                    name?: string | null
                    note?: string | null
                    project_code?: string | null
                    text?: string | null
                    total?: number | null
                    type?: string | null
                    updated_at?: string
                    user_id?: string
                }
                Relationships: [
                    {
                        foreignKeyName: "transactions_user_id_fkey"
                        columns: ["user_id"]
                        isOneToOne: false
                        referencedRelation: "users"
                        referencedColumns: ["id"]
                    },
                ]
            }
            users: {
                Row: {
                    ai_balance: number
                    avatar: string | null
                    business_address: string | null
                    business_bank_details: string | null
                    business_logo: string | null
                    business_name: string | null
                    created_at: string
                    email: string
                    id: string
                    is_email_verified: boolean
                    membership_expires_at: string | null
                    membership_plan: string | null
                    name: string | null
                    storage_limit: number
                    storage_used: number
                    stripe_customer_id: string | null
                    updated_at: string
                }
                Insert: {
                    ai_balance?: number
                    avatar?: string | null
                    business_address?: string | null
                    business_bank_details?: string | null
                    business_logo?: string | null
                    business_name?: string | null
                    created_at?: string
                    email: string
                    id?: string
                    is_email_verified?: boolean
                    membership_expires_at?: string | null
                    membership_plan?: string | null
                    name?: string | null
                    storage_limit?: number
                    storage_used?: number
                    stripe_customer_id?: string | null
                    updated_at?: string
                }
                Update: {
                    ai_balance?: number
                    avatar?: string | null
                    business_address?: string | null
                    business_bank_details?: string | null
                    business_logo?: string | null
                    business_name?: string | null
                    created_at?: string
                    email?: string
                    id?: string
                    is_email_verified?: boolean
                    membership_expires_at?: string | null
                    membership_plan?: string | null
                    name?: string | null
                    storage_limit?: number
                    storage_used?: number
                    stripe_customer_id?: string | null
                    updated_at?: string
                }
                Relationships: []
            }
            verification: {
                Row: {
                    created_at: string
                    expires_at: string
                    id: string
                    identifier: string
                    updated_at: string
                    value: string
                }
                Insert: {
                    created_at?: string
                    expires_at: string
                    id?: string
                    identifier: string
                    updated_at?: string
                    value: string
                }
                Update: {
                    created_at?: string
                    expires_at?: string
                    id?: string
                    identifier?: string
                    updated_at?: string
                    value?: string
                }
                Relationships: []
            }
        }
    }
}
