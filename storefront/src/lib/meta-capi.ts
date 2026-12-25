import crypto from "node:crypto"
import { NextRequest } from "next/server"
import { readDb } from "@/lib/server-db"
import { getCustomerFromRequest } from "@/lib/customer-auth"

export interface MetaCapiContentItem {
  id: string
  quantity: number
  item_price?: number
}

export interface SendMetaCapiOptions {
  eventName: string
  eventId: string
  eventSourceUrl?: string
  externalId?: string
  fbp?: string
  fbc?: string
  customerName?: string
  customerPhone?: string
  customerEmail?: string
  city?: string
  valueKurus?: number
  contentIds?: string[]
  contents?: MetaCapiContentItem[]
  numItems?: number
  orderId?: string
}

export const META_FUNNEL_EVENTS = new Set<string>([
  "PageView",
  "ViewContent",
  "ViewCart",
  "Search",
  "AddToCart",
  "InitiateCheckout",
  "AddShippingInfo",
  "AddPaymentInfo",
  "Purchase",
])

function sha256(value?: string): string | undefined {
  const cleaned = String(value || "").trim().toLowerCase()
  if (!cleaned) return undefined
  return crypto.createHash("sha256").update(cleaned).digest("hex")
}

function normalizeTurkishPhone(raw?: string): string {
  const digits = String(raw || "").replace(/\D/g, "")
  if (!digits) return ""
  if (digits.startsWith("90") && digits.length >= 12) return digits
  return `90${digits.replace(/^0+/, "")}`
}

export async function sendModaskopMetaCapi(
  req: NextRequest,
  opts: SendMetaCapiOptions
): Promise<{ forwarded: boolean; error?: string }> {
  try {
    if (!META_FUNNEL_EVENTS.has(opts.eventName)) {
      return { forwarded: false }
    }

    const db = readDb()
    const integ = db.settings.integrations
    const pixelId = String(integ.metaPixelId || process.env.META_PIXEL_ID || "")
      .replace(/[^\d]/g, "")
      .trim()
    const accessToken = String(
      integ.metaCapiToken || process.env.META_CAPI_ACCESS_TOKEN || ""
    ).trim()
    const testEventCode = String(
      integ.metaTestEventCode || process.env.META_TEST_EVENT_CODE || ""
    ).trim()

    const pixelAllowed = integ.metaPixelEnabled !== false
    const capiAllowed = integ.metaCapiEnabled !== false
    if (!pixelAllowed || !capiAllowed || !pixelId || !accessToken) {
      return { forwarded: false }
    }

    const cfIp = (req.headers.get("cf-connecting-ip") || "").trim()
    const forwardedFor = req.headers.get("x-forwarded-for") || ""
    const forwardedIps = forwardedFor
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
    // Prefer IPv6 if provided by Cloudflare / reverse proxy, else first client IP
    const ipv6Candidate = [cfIp, ...forwardedIps].find((ip) => ip.includes(":"))
    const clientIp =
      ipv6Candidate || cfIp || forwardedIps[0] || req.headers.get("x-real-ip") || undefined
    const clientUa = req.headers.get("user-agent") || undefined
    const fbp = String(opts.fbp || req.cookies.get("_fbp")?.value || "").trim() || undefined
    const fbc = String(opts.fbc || req.cookies.get("_fbc")?.value || "").trim() || undefined
    const extId = String(opts.externalId || req.cookies.get("msk_ext_id")?.value || "").trim()

    // Automatically enrich user_data with authenticated customer profile (ph, em, fn, ln, ct)
    // so ViewContent, AddToCart, ViewCart and PageView also achieve high EMQ for returning buyers!
    const sessionCustomer = getCustomerFromRequest(req)
    const effectiveName = opts.customerName || sessionCustomer?.fullName || ""
    const effectivePhone = opts.customerPhone || sessionCustomer?.phone || ""
    const effectiveEmail = opts.customerEmail || sessionCustomer?.email || ""
    const effectiveCity = opts.city || sessionCustomer?.city || ""

    const normPhone = normalizeTurkishPhone(effectivePhone)
    const nameParts = String(effectiveName)
      .trim()
      .split(/\s+/)
      .filter(Boolean)
    const firstName = nameParts[0]
    const lastName = nameParts.length > 1 ? nameParts.slice(1).join(" ") : undefined

    const userData: Record<string, unknown> = {}
    if (clientIp) userData.client_ip_address = clientIp
    if (clientUa) userData.client_user_agent = clientUa
    if (fbp) userData.fbp = fbp
    if (fbc) userData.fbc = fbc
    if (extId) userData.external_id = [sha256(extId)]
    if (normPhone) userData.ph = [sha256(normPhone)]
    if (effectiveEmail) {
      const hashedEm = sha256(effectiveEmail)
      if (hashedEm) userData.em = [hashedEm]
    }
    if (firstName) userData.fn = [sha256(firstName)]
    if (lastName) userData.ln = [sha256(lastName)]
    if (effectiveCity) {
      const hashedCt = sha256(effectiveCity)
      if (hashedCt) userData.ct = [hashedCt]
    }
    userData.country = [sha256("tr")]

    const customData: Record<string, unknown> = {}
    if (opts.eventName !== "PageView") {
      customData.currency = "TRY"
    }
    if (opts.valueKurus !== undefined) {
      customData.value = Number((opts.valueKurus / 100).toFixed(2))
    }
    if (opts.contentIds && opts.contentIds.length > 0) {
      customData.content_ids = opts.contentIds
      customData.content_type = "product"
    }
    if (opts.contents && opts.contents.length > 0) {
      customData.contents = opts.contents
    }
    if (opts.numItems !== undefined) {
      customData.num_items = opts.numItems
    }
    if (opts.orderId) {
      customData.order_id = opts.orderId
    }

    const payload = {
      data: [
        {
          event_name: opts.eventName,
          event_time: Math.floor(Date.now() / 1000),
          event_id: opts.eventId,
          action_source: "website",
          event_source_url: opts.eventSourceUrl || "https://modaskop.com/",
          user_data: userData,
          ...(Object.keys(customData).length > 0 ? { custom_data: customData } : {}),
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

    if (metaRes && metaRes.ok) {
      return { forwarded: true }
    }
    return {
      forwarded: false,
      error: metaRes ? `Meta HTTP ${metaRes.status}` : "Network error",
    }
  } catch {
    return { forwarded: false, error: "Internal CAPI error" }
  }
}
