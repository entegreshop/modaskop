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
      sessionId?: string
      device?: "mobile" | "desktop"
      source?: string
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
        sessionId: body.sessionId,
        device: body.device,
        source: body.source,
      })
      if (db.events.length > 5000) {
        db.events = db.events.slice(0, 5000)
      }
      writeDb(db)
    }

    // Live Meta CAPI forwarding (reads from Admin Panel settings first, env as fallback)
    const integ = db.settings.integrations
    const pixelId = (integ.metaPixelId || process.env.META_PIXEL_ID || "").trim()
    const accessToken = (integ.metaCapiToken || process.env.META_CAPI_ACCESS_TOKEN || "").trim()
    const testEventCode = (integ.metaTestEventCode || process.env.META_TEST_EVENT_CODE || "").trim()
    const pixelAllowed = integ.metaPixelEnabled !== false
    let forwardedToMeta = false
    let metaError: string | undefined

    if (pixelAllowed && pixelId && accessToken && integ.metaCapiEnabled) {
      const forwardedFor = req.headers.get("x-forwarded-for") || ""
      const clientIp =
        forwardedFor.split(",")[0]?.trim() || req.headers.get("x-real-ip") || undefined
      const clientUa = req.headers.get("user-agent") || undefined
      const fbp = req.cookies.get("_fbp")?.value
      const fbc = req.cookies.get("_fbc")?.value

      const userData: Record<string, string> = {}
      if (clientIp) userData.client_ip_address = clientIp
      if (clientUa) userData.client_user_agent = clientUa
      if (fbp) userData.fbp = fbp
      if (fbc) userData.fbc = fbc

      const payload = {
        data: [
          {
            event_name: body.eventName,
            event_time: Math.floor(Date.now() / 1000),
            event_id: body.eventId,
            action_source: "website",
            event_source_url: body.sourceUrl || "https://modaskop.com",
            user_data: userData,
            custom_data: {
              currency: "TRY",
              ...(body.valueKurus !== undefined
                ? { value: Number((body.valueKurus / 100).toFixed(2)) }
                : {}),
              ...(body.productId
                ? { content_ids: [body.productId], content_type: "product" }
                : {}),
            },
          },
        ],
        ...(testEventCode ? { test_event_code: testEventCode } : {}),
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
      if (metaRes && !metaRes.ok) {
        metaError = `Meta HTTP ${metaRes.status}`
      }
    }

    return NextResponse.json(
      { ok: true, deduplicated: alreadyRecorded, forwardedToMeta, ...(metaError ? { metaError } : {}) },
      { headers: { "Cache-Control": "no-store" } }
    )
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 })
  }
}
