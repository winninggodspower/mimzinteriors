import { getServerSession } from "next-auth/next"
import { NextResponse } from "next/server"
import { authOptions } from "@/lib/auth"
import { createR2Upload } from "@/lib/r2"

const FOLDERS = new Set([
  "mimzinteriors/projects",
  "mimzinteriors/apartments",
  "mimzinteriors/accessories",
])

export async function POST(request) {
  const session = await getServerSession(authOptions)

  if (!session) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 })
  }

  let body
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ message: "Invalid upload request" }, { status: 400 })
  }

  const { folder, files } = body || {}
  if (!FOLDERS.has(folder) || !Array.isArray(files) || files.length === 0) {
    return NextResponse.json({ message: "Invalid upload request" }, { status: 400 })
  }

  try {
    const uploads = await Promise.all(
      files.map((file) => createR2Upload(folder, file)),
    )
    return NextResponse.json({ uploads })
  } catch (error) {
    console.error("Could not prepare R2 image upload:", error)
    return NextResponse.json(
      { message: error?.message || "Could not prepare image upload." },
      { status: 500 },
    )
  }
}
