"use client"

/**
 * MODASKOP Analytics & Marketing Event Dispatcher
 * - Meta Pixel (fbq) + Conversions API (/api/analytics/capi) with shared event_id deduplication
 * - Persistent external_id, _fbp, _fbc (including fbclid capture) and SHA-256 PII matching on server
 * - Google Analytics 4 / GTM dataLayer e-commerce + custom campaign events
 * - Strictly isolated from Hero animation clicks (never fire on demo animations)
 * - Uses REAL discounted/paid order values on Purchase (never pre-discount revenue)
 */

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void
    dataLayer?: Array<Record<string, unknown>>
    __mskExtId?: string
    __mskPvEventId?: string
  }
}

export type ModaskopEventName =
  | "PageView"
  | "ViewContent"
  | "ViewCart"
  | "Search"
  | "AddToCart"
  | "RemoveFromCart"
  | "InitiateCheckout"
  | "AddShippingInfo"
  | "AddPaymentInfo"
  | "Purchase"
  | "CampaignViewed"
  | "CampaignUnlocked"
  | "CampaignLocked"
  | "CampaignCTA"
  | "SizeSelected"
  | "DiscountedProductAdded"
  | "CampaignCartUpdated"
  | "CampaignPurchase"

export interface TrackContentItem {
  id: string
  quantity: number
  item_price?: number
}

export interface TrackEventParams {
  eventName: ModaskopEventName
  eventId?: string
  contentIds?: string[]
  contents?: TrackContentItem[]
  contentType?: "product" | "product_group"
  valueKurus?: number
  numItems?: number
  orderId?: string
  campaignId?: string
  discountAmountKurus?: number
  campaignStatus?: "locked" | "unlocked"
  size?: string
  searchQuery?: string
  customerName?: string
  customerPhone?: string
  customerEmail?: string
  city?: string
  isDemoAnimation?: boolean
  skipBrowserPixel?: boolean
  skipServerCapi?: boolean
}

export function getMetaCookie(name: string): string {
  if (typeof document === "undefined") return ""
  try {
    const m = document.cookie.match(new RegExp("(?:^|;\\s*)" + name + "=([^;]*)"))
    return m ? decodeURIComponent(m[1]) : ""
  } catch {
    return ""
  }
}

export function getMetaFbc(): string {
  if (typeof window === "undefined") return ""
  try {
    const fbclid = new URLSearchParams(window.location.search).get("fbclid")
    if (fbclid) {
      const val = `fb.1.${Date.now()}.${fbclid}`
      document.cookie = `_fbc=${encodeURIComponent(val)};path=/;max-age=7776000;SameSite=Lax`
      window.localStorage.setItem("msk_fbc", val)
      return val
    }
  } catch {
    // ignore
  }
  const fromCookie = getMetaCookie("_fbc")
  if (fromCookie) return fromCookie
  try {
    const fromStorage = window.localStorage.getItem("msk_fbc") || ""
    if (fromStorage) {
      document.cookie = `_fbc=${encodeURIComponent(fromStorage)};path=/;max-age=7776000;SameSite=Lax`
      return fromStorage
    }
  } catch {
    // ignore
  }
  return ""
}

export function getMetaExternalId(): string {
  if (typeof window === "undefined") return ""
  if (window.__mskExtId) return window.__mskExtId
  try {
    let eid = window.localStorage.getItem("msk_ext_id") || ""
    if (!eid) {
      eid = `msk_u_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`
      window.localStorage.setItem("msk_ext_id", eid)
    }
    document.cookie = `msk_ext_id=${encodeURIComponent(eid)};path=/;max-age=31536000;SameSite=Lax`
    window.__mskExtId = eid
    return eid
  } catch {
    return ""
  }
}

function makeEventId(name: string): string {
  const rand =
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID().slice(0, 12)
      : Math.random().toString(36).slice(2, 12)
  return `msk_${name}_${Date.now()}_${rand}`
}

function getVisitorSessionId(): string {
  if (typeof window === "undefined") return "srv"
  try {
    const key = "msk_visitor_sid"
    let sid = window.sessionStorage.getItem(key)
    if (!sid) {
      sid =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? `s_${crypto.randomUUID().slice(0, 12)}`
          : `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
      window.sessionStorage.setItem(key, sid)
    }
    return sid
  } catch {
    return `s_${Date.now().toString(36)}`
  }
}

function detectDeviceType(): "mobile" | "desktop" {
  if (typeof window === "undefined") return "desktop"
  const ua = navigator.userAgent || ""
  if (/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua)) {
    return "mobile"
  }
  return window.innerWidth < 768 ? "mobile" : "desktop"
}

function detectTrafficSource(): string {
  if (typeof window === "undefined") return "Doğrudan"
  try {
    const cacheKey = "msk_traffic_source"
    const params = new URLSearchParams(window.location.search)
    const utmSource = (params.get("utm_source") || "").toLowerCase()
    const fbclid = params.get("fbclid")
    const gclid = params.get("gclid")
    const ttclid = params.get("ttclid")
    const ref = (document.referrer || "").toLowerCase()

    let detected = ""
    if (
      utmSource.includes("instagram") ||
      utmSource === "ig" ||
      ref.includes("instagram.com") ||
      ref.includes("l.instagram.com")
    ) {
      detected = "Instagram"
    } else if (
      utmSource.includes("facebook") ||
      utmSource === "fb" ||
      utmSource.includes("meta") ||
      fbclid ||
      ref.includes("facebook.com") ||
      ref.includes("fb.com")
    ) {
      detected = "Facebook / Meta"
    } else if (utmSource.includes("tiktok") || ttclid || ref.includes("tiktok.com")) {
      detected = "TikTok"
    } else if (utmSource.includes("google") || gclid || ref.includes("google.")) {
      detected = "Google"
    } else if (utmSource.includes("whatsapp") || ref.includes("whatsapp.com")) {
      detected = "WhatsApp"
    } else if (utmSource) {
      detected = utmSource.charAt(0).toUpperCase() + utmSource.slice(1)
    } else if (ref && !ref.includes(window.location.hostname.toLowerCase())) {
      try {
        detected = new URL(document.referrer).hostname.replace(/^www\./, "")
      } catch {
        detected = "Yönlendirme"
      }
    }

    if (detected) {
      window.sessionStorage.setItem(cacheKey, detected)
      return detected
    }
    return window.sessionStorage.getItem(cacheKey) || "Doğrudan"
  } catch {
    return "Doğrudan"
  }
}

const STANDARD_META_EVENTS = new Set<string>([
  "PageView",
  "ViewContent",
  "Search",
  "AddToCart",
  "InitiateCheckout",
  "AddPaymentInfo",
  "Purchase",
])

const CUSTOM_META_FUNNEL_EVENTS = new Set<string>([
  "ViewCart",
  "AddShippingInfo",
])

export function trackModaskopEvent(params: TrackEventParams): string | null {
  // CRITICAL: Hero animation clicks MUST NEVER trigger real ad/analytics events
  if (params.isDemoAnimation) return null
  if (typeof window === "undefined") return null

  const eventId = params.eventId || makeEventId(params.eventName)
  const valueTL =
    params.valueKurus !== undefined ? Number((params.valueKurus / 100).toFixed(2)) : undefined
  const discountTL =
    params.discountAmountKurus !== undefined
      ? Number((params.discountAmountKurus / 100).toFixed(2))
      : undefined

  // 1. Meta Pixel (browser side) with shared eventID — only for real funnel events
  if (
    !params.skipBrowserPixel &&
    typeof window.fbq === "function" &&
    (STANDARD_META_EVENTS.has(params.eventName) || CUSTOM_META_FUNNEL_EVENTS.has(params.eventName))
  ) {
    const metaPayload: Record<string, unknown> = {}
    if (params.eventName !== "PageView") {
      metaPayload.currency = "TRY"
    }
    if (params.contentIds && params.contentIds.length > 0) {
      metaPayload.content_ids = params.contentIds
      metaPayload.content_type = params.contentType || "product"
    }
    if (params.contents && params.contents.length > 0) {
      metaPayload.contents = params.contents
    }
    if (valueTL !== undefined) metaPayload.value = valueTL
    if (params.numItems !== undefined) metaPayload.num_items = params.numItems
    if (params.orderId) metaPayload.order_id = params.orderId
    if (params.size) metaPayload.size = params.size

    const method = STANDARD_META_EVENTS.has(params.eventName) ? "track" : "trackCustom"
    window.fbq(method, params.eventName, metaPayload, { eventID: eventId })
  }

  // 2. GA4 / GTM dataLayer
  window.dataLayer = window.dataLayer || []
  const ga4NameMap: Partial<Record<ModaskopEventName, string>> = {
    PageView: "page_view",
    ViewContent: "view_item",
    ViewCart: "view_cart",
    AddToCart: "add_to_cart",
    RemoveFromCart: "remove_from_cart",
    InitiateCheckout: "begin_checkout",
    AddShippingInfo: "add_shipping_info",
    AddPaymentInfo: "add_payment_info",
    Purchase: "purchase",
    CampaignUnlocked: "campaign_unlock",
    DiscountedProductAdded: "campaign_discount_applied",
    SizeSelected: "size_filter_selected",
  }
  const ga4Event = ga4NameMap[params.eventName] || params.eventName
  window.dataLayer.push({
    event: ga4Event,
    event_id: eventId,
    currency: "TRY",
    ...(valueTL !== undefined ? { value: valueTL } : {}),
    ...(discountTL !== undefined ? { discount: discountTL } : {}),
    ...(params.contentIds ? { item_ids: params.contentIds } : {}),
    ...(params.size ? { selected_size: params.size } : {}),
    ...(params.campaignStatus ? { campaign_status: params.campaignStatus } : {}),
  })

  // 3. Server-side CAPI & real funnel recorder (non-blocking)
  const bodyStr = JSON.stringify({
    eventName: params.eventName,
    eventId,
    valueKurus: params.valueKurus,
    productId: params.contentIds?.[0],
    contentIds: params.contentIds,
    contents: params.contents,
    numItems: params.numItems,
    orderId: params.orderId,
    size: params.size,
    campaignStatus: params.campaignStatus,
    sourceUrl: window.location.href,
    sessionId: getVisitorSessionId(),
    device: detectDeviceType(),
    source: detectTrafficSource(),
    externalId: getMetaExternalId(),
    fbp: getMetaCookie("_fbp"),
    fbc: getMetaFbc(),
    customerName: params.customerName,
    customerPhone: params.customerPhone,
    customerEmail: params.customerEmail,
    city: params.city,
    skipMetaForward: params.skipServerCapi === true,
  })

  try {
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const blob = new Blob([bodyStr], { type: "application/json" })
      navigator.sendBeacon("/api/analytics/capi", blob)
    } else {
      fetch("/api/analytics/capi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        keepalive: true,
        body: bodyStr,
      }).catch(() => {
        // Analytics must never block UX
      })
    }
  } catch {
    // Analytics must never block UX
  }

  return eventId
}

/**
 * Lightweight internal presence ping so active browsing visitors stay visible
 * in Admin Dashboard -> "Aktif Ziyaretçiler" without firing Meta Pixel or GA4.
 */
export function sendVisitorHeartbeat(): void {
  if (typeof window === "undefined") return
  try {
    const bodyStr = JSON.stringify({
      eventName: "Heartbeat",
      sessionId: getVisitorSessionId(),
      device: detectDeviceType(),
      skipMetaForward: true,
    })
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const blob = new Blob([bodyStr], { type: "application/json" })
      navigator.sendBeacon("/api/analytics/capi", blob)
    } else {
      fetch("/api/analytics/capi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        keepalive: true,
        body: bodyStr,
      }).catch(() => {
        // ignore
      })
    }
  } catch {
    // ignore
  }
}
