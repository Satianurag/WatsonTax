import LandingPage from "@/app/landing/landing"
import { getSession } from "@/lib/auth"
import { redirect } from "next/navigation"

export default async function Home() {
  const session = await getSession()
  if (!session) {
    return <LandingPage />
  }

  redirect("/dashboard")
}

export const dynamic = "force-dynamic"
