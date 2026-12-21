import { NextRequest, NextResponse } from "next/server"
import { getAdminSessionFromRequest } from "@/lib/admin-auth"
import { readDb, writeDb, type OrderStatus } from "@/lib/server-db"

export const dynamic = "force-dynamic"

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!getAdminSessionFromRequest(req)) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 })
  }
  const { id } = await context.params
  const body = (await req.json()) as {
    status?: OrderStatus
    trackingNumber?: string
    carrier?: string
    trackingUrl?: string
  }

  const db = readDb()
  const order = db.orders.find((o) => o.id === id)
  if (!order) {
    return NextResponse.json({ error: "Sipariş bulunamadı." }, { status: 404 })
  }

  if (body.status) order.status = body.status
  if (body.carrier) order.shipping.carrier = body.carrier
  if (body.trackingNumber !== undefined)
    order.shipping.trackingNumber = body.trackingNumber
  if (body.trackingUrl !== undefined) order.shipping.trackingUrl = body.trackingUrl
  order.updatedAt = new Date().toISOString()

  writeDb(db)
  return NextResponse.json(
    { ok: true, order },
    { headers: { "X-Robots-Tag": "noindex, nofollow" } }
  )
}
