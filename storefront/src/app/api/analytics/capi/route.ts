import crypto from "node:crypto"
import { NextRequest, NextResponse } from "next/server"
import { readDb, writeDb } from "@/lib/server-db"
import { sendModaskopMetaCapi, type MetaCapiContentItem } from "@/lib/meta-capi"
import { recordLiveVisitor } from "@/lib/live-visitors"

export const dynamic = "force-dynamic"

/**
 * POST /api/analytics/capi
 * 1. Deduplicates events by eventId and records real funnel telemetry in server DB.
 * 2. Forwards real e-commerce funnel events to Meta Conversions API with matching event_id,
 *    persistent external_id, _fbp/_fbc, IP/UA, and SHA-256 normalized user_data.
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      eventName: string
      eventId: string
      valueKurus?: number
      productId?: string
      contentIds?: string[]
      contents?: MetaCapiContentItem[]
      numItems?: number
      orderId?: string
      size?: string
      sourceUrl?: string
      sessionId?: string
      device?: "mobile" | "desktop"
      source?: string
      externalId?: string
      fbp?: string
      fbc?: string
      customerName?: string
      customerPhone?: string
      customerEmail?: string
      city?: string
      skipMetaForward?: boolean
    }

    if (!body?.eventName) {
      return NextResponse.json({ ok: false }, { status: 400 })
    }

    // Track active visitor presence on every storefront event & heartbeat
    if (body.sessionId) {
      recordLiveVisitor(body.sessionId, body.device === "mobile" ? "mobile" : "desktop")
    }

    // Lightweight keep-alive ping: never bloat db.events, never forward to Meta CAPI
    if (body.eventName === "Heartbeat") {
      return NextResponse.json(
        { ok: true, heartbeat: true },
        { headers: { "Cache-Control": "no-store" } }
      )
    }

    if (!body.eventId) {
      return NextResponse.json({ ok: false }, { status: 400 })
    }

    const db = readDb()
    const alreadyRecorded = db.events.some((e) => e.eventId === body.eventId)
    if (!alreadyRecorded) {
      db.events.unshift({
        id: `evt_${crypto.randomUUID().slice(0, 10)}`,
        createdAt: new Date().toISOString(),
        eventName: body.eventName,
        eventId: body.eventId,
        valueKurus: body.valueKurus,
        productId: body.productId || body.contentIds?.[0],
        size: body.size,
        sessionId: body.sessionId,
        device: body.device,
        source: body.source,
      })
      if (db.events.length > 5000) {
        db.events = db.events.slice(0, 5000)
      }
      writeDb(db)
    }

    let forwardedToMeta = false
    let metaError: string | undefined

    if (!alreadyRecorded && !body.skipMetaForward) {
      const contentIds =
        Array.isArray(body.contentIds) && body.contentIds.length > 0
          ? body.contentIds
          : body.productId
            ? [body.productId]
            : undefined

      const capiRes = await sendModaskopMetaCapi(req, {
        eventName: body.eventName,
        eventId: body.eventId,
        eventSourceUrl: body.sourceUrl || "https://modaskop.com/",
        externalId: body.externalId,
        fbp: body.fbp,
        fbc: body.fbc,
        customerName: body.customerName,
        customerPhone: body.customerPhone,
        customerEmail: body.customerEmail,
        city: body.city,
        valueKurus: body.valueKurus,
        contentIds,
        contents: body.contents,
        numItems: body.numItems,
        orderId: body.orderId,
      })
      forwardedToMeta = capiRes.forwarded
      metaError = capiRes.error
    }

    return NextResponse.json(
      {
        ok: true,
        deduplicated: alreadyRecorded,
        forwardedToMeta,
        ...(metaError ? { metaError } : {}),
      },
      { headers: { "Cache-Control": "no-store" } }
    )
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 })
  }
}
