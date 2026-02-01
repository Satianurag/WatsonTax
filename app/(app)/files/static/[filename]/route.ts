import { getCurrentUser } from "@/lib/auth"
import { getStaticPrefix } from "@/lib/files"
import { downloadFile, getSignedDownloadUrl } from "@/lib/storage"
import lookup from "mime-types"
import { NextResponse } from "next/server"

export async function GET(request: Request, { params }: { params: Promise<{ filename: string }> }) {
  try {
    const { filename } = await params
    const user = await getCurrentUser()

    if (!filename) {
      return new NextResponse("No filename provided", { status: 400 })
    }

    const staticPrefix = getStaticPrefix(user)
    const storageKey = `${staticPrefix}/${filename}`

    // We can either redirect to signed URL or stream
    // For static small files like avatars, streaming or redirecting is fine.
    // Let's redirect to save server bandwidth.
    const signedUrl = await getSignedDownloadUrl(storageKey, 3600)

    return NextResponse.redirect(signedUrl)

  } catch (error) {
    console.error("Error serving static file from COS:", error)
    return new NextResponse("File not found", { status: 404 })
  }
}

export const dynamic = "force-dynamic"
