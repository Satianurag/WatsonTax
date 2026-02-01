"use client"

import { Button } from "@/components/ui/button"
import { createClient } from "@/lib/auth-client"
import { useState } from "react"
import { Loader2 } from "lucide-react"

export function LoginForm() {
  const [isLoading, setIsLoading] = useState(false)
  const supabase = createClient()

  async function handleGoogleLogin() {
    setIsLoading(true)
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    })

    if (error) {
      setIsLoading(false)
      alert(error.message)
    }
  }

  return (
    <div className="flex flex-col gap-4 w-full">
      <Button
        type="button"
        variant="outline"
        onClick={handleGoogleLogin}
        disabled={isLoading}
        className="w-full"
      >
        {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
        Sign in with Google
      </Button>
    </div>
  )
}
