import { NextRequest, NextResponse } from "next/server"
import {
  CUSTOMER_SESSION_COOKIE,
  CUSTOMER_SESSION_TTL_SEC,
  activateCustomerWithOrderNumber,
  createCustomerSession,
  getCustomerFromRequest,
  setCustomerPasswordForPhone,
  toPublicCustomer,
} from "@/lib/customer-auth"

export const dynamic = "force-dynamic"

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      newPassword?: string
      currentPassword?: string
      phone?: string
      orderNumber?: string
    }

    const newPassword = String(body?.newPassword || "")
    if (newPassword.trim().length < 4) {
      return NextResponse.json(
        { error: "Şifre en az 4 karakter olmalıdır." },
        { status: 400 }
      )
    }

    // 1. Authenticated customer setting initial password or changing password
    const sessionCustomer = getCustomerFromRequest(req)
    if (sessionCustomer && !body.orderNumber) {
      const result = setCustomerPasswordForPhone({
        phoneNormalized: sessionCustomer.phone,
        newPassword,
        currentPassword: body.currentPassword,
      })
      if (!result.ok || !result.customer) {
        return NextResponse.json(
          { error: result.error || "Şifre güncellenemedi." },
          { status: 400 }
        )
      }
      return NextResponse.json({
        ok: true,
        customer: toPublicCustomer(result.customer),
      })
    }

    // 2. Unauthenticated activation using phone + orderNumber
    const result = activateCustomerWithOrderNumber({
      phoneRaw: String(body?.phone || ""),
      orderNumber: String(body?.orderNumber || ""),
      newPassword,
    })
    if (!result.ok || !result.customer) {
      return NextResponse.json(
        { error: result.error || "Şifre oluşturulamadı." },
        { status: 400 }
      )
    }

    const token = createCustomerSession(result.customer.phone)
    const response = NextResponse.json({
      ok: true,
      customer: toPublicCustomer(result.customer),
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
    return NextResponse.json({ error: "İşlem sırasında hata oluştu." }, { status: 400 })
  }
}
