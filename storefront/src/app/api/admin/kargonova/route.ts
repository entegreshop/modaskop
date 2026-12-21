import { NextRequest, NextResponse } from "next/server"
import { getAdminSessionFromRequest } from "@/lib/admin-auth"
import { readDb, writeDb } from "@/lib/server-db"
import {
  classifyNovaStatus,
  createNovaConsignment,
  getNovaBarcodePdf,
  testNovaConnection,
  trackNovaBulk,
} from "@/lib/kargonova"

export const dynamic = "force-dynamic"

export async function POST(req: NextRequest) {
  if (!getAdminSessionFromRequest(req)) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 })
  }
  try {
    const body = (await req.json()) as {
      action: "test" | "send" | "sync" | "barcode"
      orderIds?: string[]
      barcode?: string
    }
    const db = readDb()

    if (body.action === "test") {
      const res = await testNovaConnection(db)
      return NextResponse.json(res, { headers: { "X-Robots-Tag": "noindex, nofollow" } })
    }

    if (body.action === "barcode" && body.barcode) {
      const res = await getNovaBarcodePdf(body.barcode, db)
      return NextResponse.json(res, { headers: { "X-Robots-Tag": "noindex, nofollow" } })
    }

    if (body.action === "send") {
      const ids = body.orderIds || []
      const results: Array<{ orderNumber: string; ok: boolean; barcode?: string; error?: string }> = []
      let sentCount = 0

      for (const id of ids) {
        const order = db.orders.find((o) => o.id === id)
        if (!order) continue
        const r = await createNovaConsignment(order, db)
        if (r.success && r.barcode) {
          order.shipping.carrier = r.carrierName || "KargoNOVA"
          order.shipping.trackingNumber = r.barcode
          order.shipping.trackingUrl = r.trackingUrl
          order.status = "shipped"
          order.updatedAt = new Date().toISOString()
          sentCount++
          results.push({ orderNumber: order.orderNumber, ok: true, barcode: r.barcode })
        } else {
          results.push({ orderNumber: order.orderNumber, ok: false, error: r.error })
        }
      }
      if (sentCount > 0) writeDb(db)
      return NextResponse.json(
        { ok: true, sentCount, results },
        { headers: { "X-Robots-Tag": "noindex, nofollow" } }
      )
    }

    if (body.action === "sync") {
      const tracked = db.orders.filter((o) => o.shipping.trackingNumber)
      const barcodes = tracked.map((o) => o.shipping.trackingNumber!)
      const res = await trackNovaBulk(barcodes, db)
      let updated = 0
      if (res.success && Array.isArray(res.data)) {
        for (const item of res.data) {
          const b = String(item.barkod || item.gonderino || "")
          const ord = tracked.find((o) => o.shipping.trackingNumber === b)
          if (ord) {
            const cls = classifyNovaStatus(item.statu_no, item.durum, item.sonuc)
            ord.status = cls.status
            ord.updatedAt = new Date().toISOString()
            updated++
          }
        }
        if (updated > 0) writeDb(db)
      }
      return NextResponse.json(
        { ok: res.success, updated, error: res.error },
        { headers: { "X-Robots-Tag": "noindex, nofollow" } }
      )
    }

    return NextResponse.json({ ok: false, error: "Geçersiz işlem." }, { status: 400 })
  } catch {
    return NextResponse.json({ ok: false, error: "KargoNOVA isteği başarısız." }, { status: 500 })
  }
}
