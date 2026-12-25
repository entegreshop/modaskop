import { NextRequest, NextResponse } from "next/server"
import { CUSTOMER_SESSION_COOKIE, destroyCustomerSession } from "@/lib/customer-auth"

export const dynamic = "force-dynamic"

export async function POST(req: NextRequest) {
  const token = req.cookies.get(CUSTOMER_SESSION_COOKIE)?.value
  destroyCustomerSession(token)
  const response = NextResponse.json({ ok: true })
  response.cookies.set(CUSTOMER_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  })
  return response
}
