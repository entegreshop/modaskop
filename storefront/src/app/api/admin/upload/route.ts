import fs from "node:fs"
import path from "node:path"
import crypto from "node:crypto"
import { NextRequest, NextResponse } from "next/server"
import { getAdminSessionFromRequest } from "@/lib/admin-auth"

export const dynamic = "force-dynamic"

const UPLOAD_DIR = path.join(process.cwd(), "data", "uploads")

const IMAGE_EXTS: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/avif": ".avif",
  "image/gif": ".gif",
  "image/svg+xml": ".svg",
}

const VIDEO_EXTS: Record<string, string> = {
  "video/mp4": ".mp4",
  "video/webm": ".webm",
  "video/quicktime": ".mov",
  "video/ogg": ".ogv",
}

const MAX_IMAGE_BYTES = 15 * 1024 * 1024 // 15 MB
const MAX_VIDEO_BYTES = 100 * 1024 * 1024 // 100 MB

function resolveFileInfo(file: File): { kind: "image" | "video"; ext: string } | null {
  const mime = (file.type || "").toLowerCase()
  if (IMAGE_EXTS[mime]) return { kind: "image", ext: IMAGE_EXTS[mime] }
  if (VIDEO_EXTS[mime]) return { kind: "video", ext: VIDEO_EXTS[mime] }

  const rawExt = path.extname(file.name || "").toLowerCase()
  if ([".jpg", ".jpeg", ".png", ".webp", ".avif", ".gif", ".svg"].includes(rawExt)) {
    return { kind: "image", ext: rawExt === ".jpeg" ? ".jpg" : rawExt }
  }
  if ([".mp4", ".webm", ".mov", ".ogv"].includes(rawExt)) {
    return { kind: "video", ext: rawExt }
  }
  return null
}

export async function POST(req: NextRequest) {
  if (!getAdminSessionFromRequest(req)) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 })
  }
  try {
    const formData = await req.formData()
    const entries = formData.getAll("files")
    const single = formData.get("file")
    const files: File[] = []

    for (const item of entries) {
      if (item instanceof File && item.size > 0) files.push(item)
    }
    if (single instanceof File && single.size > 0) {
      files.push(single)
    }

    if (files.length === 0) {
      return NextResponse.json({ error: "Yüklenecek dosya seçilmedi." }, { status: 400 })
    }

    if (!fs.existsSync(UPLOAD_DIR)) {
      fs.mkdirSync(UPLOAD_DIR, { recursive: true })
    }

    const uploaded: Array<{
      url: string
      kind: "image" | "video"
      name: string
      size: number
    }> = []

    for (const file of files) {
      const info = resolveFileInfo(file)
      if (!info) {
        return NextResponse.json(
          {
            error: `Desteklenmeyen dosya türü: ${file.name}. Sadece JPG, PNG, WEBP, AVIF, GIF veya MP4, WEBM, MOV yükleyebilirsiniz.`,
          },
          { status: 400 }
        )
      }

      const maxBytes = info.kind === "image" ? MAX_IMAGE_BYTES : MAX_VIDEO_BYTES
      if (file.size > maxBytes) {
        return NextResponse.json(
          {
            error: `${file.name} dosya boyutu sınırı aşıyor (en fazla ${
              info.kind === "image" ? "15 MB" : "100 MB"
            }).`,
          },
          { status: 400 }
        )
      }

      const safeId = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}`
      const filename = `${info.kind}-${safeId}${info.ext}`
      const targetPath = path.join(UPLOAD_DIR, filename)
      const buffer = Buffer.from(await file.arrayBuffer())
      fs.writeFileSync(targetPath, buffer)

      uploaded.push({
        url: `/api/media/${filename}`,
        kind: info.kind,
        name: file.name,
        size: file.size,
      })
    }

    return NextResponse.json({ ok: true, files: uploaded })
  } catch {
    return NextResponse.json(
      { error: "Dosya yüklenirken beklenmeyen bir hata oluştu." },
      { status: 500 }
    )
  }
}
