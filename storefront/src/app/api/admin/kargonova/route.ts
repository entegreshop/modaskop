import { NextRequest, NextResponse } from "next/server"
import { getAdminSessionFromRequest } from "@/lib/admin-auth"
import { readDb, writeDb } from "@/lib/server-db"
import {
  classifyNovaStatus,
  createNovaConsignment,
  getNovaBarcodePdf,
  getNovaTrackingUrl,
  sleepMs,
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
      const results: Array<{
        orderId: string
        orderNumber: string
        ok: boolean
        barcode?: string
        trackingUrl?: string
        error?: string
      }> = []
      let sentCount = 0

      for (let i = 0; i < ids.length; i++) {
        const id = ids[i]
        const order = db.orders.find((o) => o.id === id)
        if (!order) continue

        // Skip if already has a real KargoNOVA barcode
        if (order.shipping.trackingNumber) {
          results.push({
            orderId: order.id,
            orderNumber: order.orderNumber,
            ok: true,
            barcode: order.shipping.trackingNumber,
            trackingUrl:
              order.shipping.trackingUrl || getNovaTrackingUrl(order.shipping.trackingNumber),
          })
          continue
        }

        if (i > 0) await sleepMs(800)
        const r = await createNovaConsignment(order, db)
        if (r.success && r.barcode) {
          order.shipping.carrier = r.carrierName || "KargoNOVA"
          order.shipping.trackingNumber = r.barcode
          order.shipping.trackingUrl = r.trackingUrl || getNovaTrackingUrl(r.barcode)
          order.shipping.novaStatusCode = "00"
          order.shipping.novaStatusLabel = "Kabul Bekliyor"
          order.shipping.novaCategory = "in_transit"
          order.shipping.novaLastSyncAt = new Date().toISOString()
          order.status = "shipped"
          order.updatedAt = new Date().toISOString()
          sentCount++
          results.push({
            orderId: order.id,
            orderNumber: order.orderNumber,
            ok: true,
            barcode: r.barcode,
            trackingUrl: order.shipping.trackingUrl,
          })
        } else {
          results.push({
            orderId: order.id,
            orderNumber: order.orderNumber,
            ok: false,
            error: r.error,
          })
          if (r.error && r.error.includes("429")) break
        }
      }
      if (sentCount > 0) writeDb(db)
      return NextResponse.json(
        { ok: true, sentCount, results },
        { headers: { "X-Robots-Tag": "noindex, nofollow" } }
      )
    }

    if (body.action === "sync") {
      // Only query active tracked orders (skip cancelled; include delivered/returned only if explicitly needed)
      const tracked = db.orders.filter(
        (o) =>
          o.shipping.trackingNumber &&
          o.status !== "cancelled" &&
          o.status !== "delivered" &&
          o.status !== "returned"
      )
      const barcodes = tracked.map((o) => o.shipping.trackingNumber!)
      const res = await trackNovaBulk(barcodes, db)
      let updated = 0
      const nowIso = new Date().toISOString()

      if (Array.isArray(res.data) && res.data.length > 0) {
        for (const item of res.data) {
          const b = String(item.barkod || item.gonderino || "").trim()
          const ord = tracked.find((o) => o.shipping.trackingNumber === b)
          if (!ord) continue

          const cls = classifyNovaStatus(item.statu_no, item.durum, item.sonuc)
          const branch = String(
            item.kargo_firma || item.dagitim_sube || item.teslimat_sube || item.sube || ""
          ).trim()

          ord.status = cls.status
          ord.shipping.novaStatusCode = cls.statusCode
          ord.shipping.novaStatusLabel = cls.label
          ord.shipping.novaCategory = cls.category
          if (branch) ord.shipping.novaCarrierBranch = branch
          ord.shipping.trackingUrl = ord.shipping.trackingUrl || getNovaTrackingUrl(b)
          ord.shipping.novaLastSyncAt = nowIso
          ord.updatedAt = nowIso
          updated++
        }
        if (updated > 0) writeDb(db)
      }
      return NextResponse.json(
        { ok: res.success, checked: tracked.length, updated, error: res.error },
        { headers: { "X-Robots-Tag": "noindex, nofollow" } }
      )
    }

    return NextResponse.json({ ok: false, error: "Geçersiz işlem." }, { status: 400 })
  } catch {
    return NextResponse.json({ ok: false, error: "KargoNOVA isteği başarısız." }, { status: 500 })
  }
}
