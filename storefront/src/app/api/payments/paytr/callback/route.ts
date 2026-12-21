import crypto from "node:crypto"
import { NextRequest, NextResponse } from "next/server"
import { readDb, writeDb } from "@/lib/server-db"

export const dynamic = "force-dynamic"

/**
 * POST /api/payments/paytr/callback
 * Verifies PayTR HMAC-SHA256 hash using server-side environment secrets.
 * Marks order as paid ONLY after server-side signature verification passes.
 */
export async function POST(req: NextRequest) {
  const merchantKey = process.env.PAYTR_MERCHANT_KEY
  const merchantSalt = process.env.PAYTR_MERCHANT_SALT

  if (!merchantKey || !merchantSalt) {
    return new NextResponse("PAYTR_NOT_CONFIGURED", { status: 503 })
  }

  const formData = await req.formData()
  const merchantOid = String(formData.get("merchant_oid") || "")
  const status = String(formData.get("status") || "")
  const totalAmount = String(formData.get("total_amount") || "")
  const hash = String(formData.get("hash") || "")

  const expected = crypto
    .createHmac("sha256", merchantKey)
    .update(`${merchantOid}${merchantSalt}${status}${totalAmount}`)
    .digest("base64")

  if (!hash || expected !== hash) {
    return new NextResponse("PAYTR notification failed: bad hash", { status: 400 })
  }

  const db = readDb()
  const order = db.orders.find(
    (o) => o.orderNumber === merchantOid || o.id === merchantOid
  )
  if (order) {
    order.paymentStatus = status === "success" ? "paid" : "failed"
    if (status === "success" && order.status === "new") {
      order.status = "approved"
    }
    order.updatedAt = new Date().toISOString()
    writeDb(db)
  }

  return new NextResponse("OK", { status: 200 })
}
