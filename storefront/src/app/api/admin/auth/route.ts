import { NextRequest, NextResponse } from "next/server"
import {
  ADMIN_SESSION_COOKIE,
  createAdminSession,
  destroyAdminSession,
  getAdminSessionFromRequest,
  readAdminAuth,
  updateAdminCredentials,
  verifyAdminCredentials,
} from "@/lib/admin-auth"

export const dynamic = "force-dynamic"

export async function GET(req: NextRequest) {
  const session = getAdminSessionFromRequest(req)
  if (!session) {
    return NextResponse.json(
      { authenticated: false },
      { headers: { "Cache-Control": "no-store" } }
    )
  }
  const auth = readAdminAuth()
  return NextResponse.json(
    { authenticated: true, email: auth.email, name: auth.name },
    { headers: { "Cache-Control": "no-store" } }
  )
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      action: "login" | "logout" | "change_password"
      email?: string
      password?: string
      currentPassword?: string
      newPassword?: string
      newEmail?: string
      newName?: string
    }

    if (body.action === "login") {
      const email = String(body.email || "").trim()
      const password = String(body.password || "")
      if (!verifyAdminCredentials(email, password)) {
        return NextResponse.json(
          { ok: false, error: "E-posta veya şifre hatalı." },
          { status: 401 }
        )
      }
      const auth = readAdminAuth()
      const session = createAdminSession(auth.email)
      const res = NextResponse.json({ ok: true, email: auth.email, name: auth.name })
      const isHttps =
        req.headers.get("x-forwarded-proto") === "https" ||
        req.nextUrl.protocol === "https:"
      res.cookies.set(ADMIN_SESSION_COOKIE, session.token, {
        httpOnly: true,
        sameSite: "lax",
        secure: isHttps,
        path: "/",
        maxAge: 7 * 24 * 60 * 60,
      })
      return res
    }

    if (body.action === "logout") {
      const token = req.cookies.get(ADMIN_SESSION_COOKIE)?.value
      destroyAdminSession(token)
      const res = NextResponse.json({ ok: true })
      res.cookies.set(ADMIN_SESSION_COOKIE, "", {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 0,
      })
      return res
    }

    if (body.action === "change_password") {
      const session = getAdminSessionFromRequest(req)
      if (!session) {
        return NextResponse.json({ ok: false, error: "Oturum gerekli." }, { status: 401 })
      }
      const result = updateAdminCredentials({
        currentPassword: String(body.currentPassword || ""),
        newPassword: String(body.newPassword || ""),
        newEmail: body.newEmail ? String(body.newEmail) : undefined,
        newName: body.newName ? String(body.newName) : undefined,
      })
      if (!result.ok) {
        return NextResponse.json({ ok: false, error: result.error }, { status: 400 })
      }
      return NextResponse.json({ ok: true, email: result.email, name: result.name })
    }

    return NextResponse.json({ ok: false, error: "Geçersiz işlem." }, { status: 400 })
  } catch {
    return NextResponse.json({ ok: false, error: "İşlem tamamlanamadı." }, { status: 500 })
  }
}
