import { getCurrentUser } from "@/lib/auth"
import { getFullStorageKey } from "@/lib/files"
import { getFileById } from "@/models/files"
import { getFileMetadata, getSignedDownloadUrl } from "@/lib/storage"
import { NextResponse } from "next/server"

export async function GET(request: Request, { params }: { params: Promise<{ fileId: string }> }) {
  try {
    const { fileId } = await params
    const user = await getCurrentUser()

    if (!fileId) {
      return new NextResponse("No fileId provided", { status: 400 })
    }

    // Find file in database
    const file = await getFileById(fileId, user.id)

    if (!file || file.userId !== user.id) {
      return new NextResponse("File not found or does not belong to the user", { status: 404 })
    }

    const storageKey = getFullStorageKey(user, file)
    const metadata = await getFileMetadata(storageKey)

    if (!metadata) {
      return new NextResponse(`File ${file.filename} not found in storage`, { status: 404 })
    }

    // Redirect to signed COS URL for direct download
    const signedUrl = await getSignedDownloadUrl(storageKey, 300) // 5 minutes

    return NextResponse.redirect(signedUrl)

  } catch (error) {
    console.error("Error downloading file from COS:", error)
    return new NextResponse("Internal Server Error", { status: 500 })
  }
}

export const dynamic = "force-dynamic"
