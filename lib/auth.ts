
import { createServerClient } from "@supabase/ssr"
import { User } from "@/models/users"
import { cookies } from "next/headers"
import { env } from "@/lib/env"
import { cache } from "react"

// Create a cached client factory
export const createClient = cache(async () => {
  const cookieStore = await cookies()

  return createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // The `setAll` method was called from a Server Component.
            // This can be ignored if you have middleware refreshing
            // user sessions.
          }
        },
      },
    }
  )
})

import { getUserById } from "@/models/users"

export const getSession = async () => {
  const supabase = await createClient()
  const { data: { session } } = await supabase.auth.getSession()
  return session
}

export const getCurrentUser = async () => {
  const session = await getSession()
  if (!session?.user) return null

  try {
    return await getUserById(session.user.id)
  } catch (error) {
    console.error("Error fetching user profile:", error)
    return null
  }
}

export function isSubscriptionExpired(user: User): boolean {
  if (!user.membershipExpiresAt) return false
  return new Date() > user.membershipExpiresAt
}

export function isAiBalanceExhausted(user: User): boolean {
  return user.aiBalance <= 0
}
