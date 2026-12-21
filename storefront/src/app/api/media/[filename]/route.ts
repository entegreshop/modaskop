import fs from "node:fs"
import path from "node:path"
import { NextRequest, NextResponse } from "next/server"

export const dynamic = "force-dynamic"

const UPLOAD_DIR = path.join(process.cwd(), "data", "uploads")

const MIME_BY_EXT: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".ogv": "video/ogg",
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params
  const safeName = path.basename(filename || "")
  if (!safeName || safeName !== filename || safeName.includes("..")) {
    return new NextResponse("Geçersiz dosya adı", { status: 400 })
  }

  const filePath = path.join(UPLOAD_DIR, safeName)
  if (!fs.existsSync(filePath)) {
    return new NextResponse("Dosya bulunamadı", { status: 404 })
  }

  const stat = fs.statSync(filePath)
  const ext = path.extname(safeName).toLowerCase()
  const contentType = MIME_BY_EXT[ext] || "application/octet-stream"
  const range = req.headers.get("range")

  if (range && contentType.startsWith("video/")) {
    const match = /bytes=(\d*)-(\d*)/.exec(range)
    const start = match && match[1] ? parseInt(match[1], 10) : 0
    const end = match && match[2] ? Math.min(parseInt(match[2], 10), stat.size - 1) : stat.size - 1
    if (start >= stat.size || start > end) {
      return new NextResponse(null, {
        status: 416,
        headers: { "Content-Range": `bytes */${stat.size}` },
      })
    }
    const chunkSize = end - start + 1
    const buf = Buffer.alloc(chunkSize)
    const fd = fs.openSync(filePath, "r")
    try {
      fs.readSync(fd, buf, 0, chunkSize, start)
    } finally {
      fs.closeSync(fd)
    }
    return new NextResponse(buf, {
      status: 206,
      headers: {
        "Content-Type": contentType,
        "Content-Range": `bytes ${start}-${end}/${stat.size}`,
        "Accept-Ranges": "bytes",
        "Content-Length": String(chunkSize),
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    })
  }

  const data = fs.readFileSync(filePath)
  return new NextResponse(data, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Accept-Ranges": "bytes",
      "Content-Length": String(stat.size),
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  })
}
