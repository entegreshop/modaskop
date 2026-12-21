import crypto from "node:crypto"
import { NextRequest, NextResponse } from "next/server"
import { readDb, writeDb } from "@/lib/server-db"

export const dynamic = "force-dynamic"

/**
 * POST /api/analytics/capi
 * 1. Deduplicates events by eventId and records real funnel telemetry in server DB.
 * 2. When META_PIXEL_ID and META_CAPI_ACCESS_TOKEN are configured in env,
 *    forwards the server-side event to Meta Conversions API with matching event_id.
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      eventName: string
      eventId: string
      valueKurus?: number
      productId?: string
      size?: string
      sourceUrl?: string
    }

    if (!body?.eventName || !body?.eventId) {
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
        productId: body.productId,
        size: body.size,
      })
      if (db.events.length > 5000) {
        db.events = db.events.slice(0, 5000)
      }
      writeDb(db)
    }

    // Optional live Meta CAPI forwarding (only when env credentials exist)
    const pixelId = process.env.META_PIXEL_ID || db.settings.integrations.metaPixelId
    const accessToken = process.env.META_CAPI_ACCESS_TOKEN
    let forwardedToMeta = false

    if (pixelId && accessToken && db.settings.integrations.metaCapiEnabled) {
      const payload = {
        data: [
          {
            event_name: body.eventName,
            event_time: Math.floor(Date.now() / 1000),
            event_id: body.eventId,
            action_source: "website",
            event_source_url: body.sourceUrl || "https://modaskop.com",
            custom_data: {
              currency: "TRY",
              ...(body.valueKurus !== undefined
                ? { value: Number((body.valueKurus / 100).toFixed(2)) }
                : {}),
              ...(body.productId ? { content_ids: [body.productId] } : {}),
            },
          },
        ],
        ...(process.env.META_TEST_EVENT_CODE
          ? { test_event_code: process.env.META_TEST_EVENT_CODE }
          : {}),
      }

      const metaRes = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(pixelId)}/events?access_token=${encodeURIComponent(accessToken)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      ).catch(() => null)

      forwardedToMeta = Boolean(metaRes && metaRes.ok)
    }

    return NextResponse.json(
      { ok: true, deduplicated: alreadyRecorded, forwardedToMeta },
      { headers: { "Cache-Control": "no-store" } }
    )
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 })
  }
}
