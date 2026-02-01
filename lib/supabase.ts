
import { createClient } from "@supabase/supabase-js"
import { env } from "@/lib/env"

// Client for server-side usage (with service role key for admin tasks)
export const supabaseAdmin = createClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.SUPABASE_SERVICE_ROLE_KEY,
    {
        auth: {
            autoRefreshToken: false,
            persistSession: false,
        },
    }
)

// Standard client (singleton for server-side non-auth context if needed)
export const supabase = createClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY
)
