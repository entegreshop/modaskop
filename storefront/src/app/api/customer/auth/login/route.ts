import { NextRequest, NextResponse } from "next/server"
import {
  CUSTOMER_SESSION_COOKIE,
  CUSTOMER_SESSION_TTL_SEC,
  createCustomerSession,
  toPublicCustomer,
  verifyCustomerLogin,
} from "@/lib/customer-auth"

export const dynamic = "force-dynamic"

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { phone?: string; password?: string }
    const phone = String(body?.phone || "").trim()
    const password = String(body?.password || "")

    if (!phone || !password) {
      return NextResponse.json(
        { error: "Telefon numarası ve şifre gereklidir." },
        { status: 400 }
      )
    }

    const res = verifyCustomerLogin(phone, password)
    if (!res.ok || !res.customer) {
      return NextResponse.json(
        { error: res.error || "Giriş başarısız.", needsPassword: Boolean(res.needsPassword) },
        { status: 401 }
      )
    }

    const token = createCustomerSession(res.customer.phone)
    const response = NextResponse.json({
      ok: true,
      customer: toPublicCustomer(res.customer),
    })
    response.cookies.set(CUSTOMER_SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: CUSTOMER_SESSION_TTL_SEC,
    })
    return response
  } catch {
    return NextResponse.json({ error: "Giriş sırasında hata oluştu." }, { status: 400 })
  }
}
