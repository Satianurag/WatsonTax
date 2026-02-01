import { getCurrentUser } from "@/lib/auth"
import { getFullStorageKey } from "@/lib/files"
import { generateFilePreviews } from "@/lib/previews/generate"
import { getFileById } from "@/models/files"
import { downloadFile, getSignedDownloadUrl } from "@/lib/storage"
import { NextResponse } from "next/server"

export async function GET(request: Request, { params }: { params: Promise<{ fileId: string }> }) {
  try {
    const { fileId } = await params
    const user = await getCurrentUser()

    if (!fileId) {
      return new NextResponse("No fileId provided", { status: 400 })
    }

    const url = new URL(request.url)
    const page = parseInt(url.searchParams.get("page") || "1", 10)

    // Find file in database
    const file = await getFileById(fileId, user.id)

    if (!file || file.userId !== user.id) {
      return new NextResponse("File not found or does not belong to the user", { status: 404 })
    }

    // Get the storage key
    const storageKey = getFullStorageKey(user, file)

    // Ensure previews exist or generate them
    const { previews } = await generateFilePreviews(user, storageKey, file.mimetype)

    if (page > previews.length) {
      return new NextResponse("Page not found", { status: 404 })
    }

    const previewKey = previews[page - 1] || storageKey

    // We can either redirect to a signed URL (more efficient) or stream the buffer (more private)
    // For now, let's use signed URL redirect to reduce server load
    const signedUrl = await getSignedDownloadUrl(previewKey, 600) // 10 minutes

    return NextResponse.redirect(signedUrl)

  } catch (error) {
    console.error("Error serving file preview:", error)
    return new NextResponse("Internal Server Error", { status: 500 })
  }
}

export const dynamic = "force-dynamic"
