
import { supabaseAdmin } from "@/lib/supabase"
import { cache } from "react"
import { isDatabaseEmpty, createUserDefaults } from "./defaults"

export type UserCreateInput = {
  email: string
  name: string
  avatar?: string | null
  [key: string]: any
}

export type UserUpdateInput = Partial<UserCreateInput>

export interface User {
  id: string
  email: string
  name: string
  image: string | null
  avatar: string | null // Keep for compatibility if needed, map from image
  createdAt: Date
  updatedAt: Date
  stripeCustomerId: string | null
  membershipPlan: string | null
  membershipExpiresAt: Date | null
  emailVerified: boolean
  storageUsed: number
  storageLimit: number
  aiBalance: number
  businessName: string | null
  businessAddress: string | null
  businessBankDetails: string | null
  businessLogo: string | null
}

function mapUser(row: any): User | null {
  if (!row) return null
  return {
    id: row.id,
    email: row.email,
    name: row.name || "User",
    image: row.image,
    avatar: row.image, // Alias for compatibility
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
    stripeCustomerId: row.stripe_customer_id,
    membershipPlan: row.membership_plan,
    membershipExpiresAt: row.membership_expires_at ? new Date(row.membership_expires_at) : null,
    emailVerified: row.is_email_verified,
    storageUsed: row.storage_used || 0,
    storageLimit: row.storage_limit || 0,
    aiBalance: row.ai_balance || 0,
    businessName: row.business_name,
    businessAddress: row.business_address,
    businessBankDetails: row.business_bank_details,
    businessLogo: row.business_logo,
  }
}

export async function getOrCreateCloudUser(email: string, data: UserCreateInput) {
  const { data: existingUser } = await supabaseAdmin
    .from("users")
    .select()
    .eq("email", email.toLowerCase())
    .maybeSingle()

  if (existingUser) {
    const { data: updatedUser, error } = await supabaseAdmin
      .from("users")
      .update({
        ...data,
        // Map avatar to image if present
        ...(data.avatar ? { image: data.avatar } : {})
      })
      // UserCreateInput usually comes from OAuth profile which is simple (name, email, avatar).
      .eq("id", existingUser.id)
      .select()
      .single()

    if (error) throw error
    return mapUser(updatedUser)
  } else {
    // Basic fields from OAuth
    const insertData: any = {
      email: email.toLowerCase(),
      name: data.name,
    }
    if (data.avatar) insertData.image = data.avatar

    const { data: newUser, error } = await supabaseAdmin
      .from("users")
      .insert(insertData)
      .select()
      .single()

    if (error) throw error

    if (await isDatabaseEmpty(newUser.id)) {
      await createUserDefaults(newUser.id)
    }
    return mapUser(newUser)
  }
}

export const getUserById = cache(async (id: string) => {
  const { data } = await supabaseAdmin
    .from("users")
    .select()
    .eq("id", id)
    .single()
  return mapUser(data)
})

export const getUserByEmail = cache(async (email: string) => {
  const { data } = await supabaseAdmin
    .from("users")
    .select()
    .eq("email", email.toLowerCase())
    .single()
  return mapUser(data)
})

export const getUserByStripeCustomerId = cache(async (customerId: string) => {
  const { data } = await supabaseAdmin
    .from("users")
    .select()
    .eq("stripe_customer_id", customerId)
    .maybeSingle()
  return mapUser(data)
})

export function updateUser(userId: string, data: UserUpdateInput) {
  // Mapping for update
  const updateData: any = { ...data }
  if (data.stripeCustomerId) { updateData.stripe_customer_id = data.stripeCustomerId; delete updateData.stripeCustomerId }
  if (data.membershipPlan) { updateData.membership_plan = data.membershipPlan; delete updateData.membershipPlan }
  // ... add other mappings if they are updatable. 
  // For safety, let's assume keys might be camelCase and we blindly pass them? 
  // Better to map known ones.
  if (data.isEmailVerified !== undefined) { updateData.is_email_verified = data.isEmailVerified; delete updateData.isEmailVerified }
  if (data.businessName) { updateData.business_name = data.businessName; delete updateData.businessName }
  if (data.businessAddress) { updateData.business_address = data.businessAddress; delete updateData.businessAddress }
  if (data.businessBankDetails) { updateData.business_bank_details = data.businessBankDetails; delete updateData.businessBankDetails }
  if (data.businessLogo) { updateData.business_logo = data.businessLogo; delete updateData.businessLogo }

  return supabaseAdmin.from("users").update(updateData).eq("id", userId).select().single().then(({ data, error }) => {
    if (error) throw error
    return mapUser(data)
  })
}
