"use client"

/**
 * MODASKOP Analytics & Marketing Event Dispatcher
 * - Meta Pixel (fbq) + Conversions API (/api/analytics/capi) with shared event_id deduplication
 * - Google Analytics 4 / GTM dataLayer e-commerce + custom campaign events
 * - Strictly isolated from Hero animation clicks (never fire on demo animations)
 * - Uses REAL discounted/paid order values on Purchase (never pre-discount revenue)
 */

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void
    dataLayer?: Array<Record<string, unknown>>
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

export interface TrackEventParams {
  eventName: ModaskopEventName
  eventId?: string
  contentIds?: string[]
  contentType?: "product" | "product_group"
  valueKurus?: number
  numItems?: number
  campaignId?: string
  discountAmountKurus?: number
  campaignStatus?: "locked" | "unlocked"
  size?: string
  searchQuery?: string
  isDemoAnimation?: boolean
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
    if (utmSource.includes("instagram") || utmSource === "ig" || ref.includes("instagram.com") || ref.includes("l.instagram.com")) {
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

  // 1. Meta Pixel (browser side) with shared eventID
  if (typeof window.fbq === "function") {
    const metaPayload: Record<string, unknown> = {
      currency: "TRY",
      ...(params.contentIds ? { content_ids: params.contentIds } : {}),
      ...(params.contentType ? { content_type: params.contentType } : {}),
      ...(valueTL !== undefined ? { value: valueTL } : {}),
      ...(params.numItems !== undefined ? { num_items: params.numItems } : {}),
      ...(params.campaignId ? { campaign_id: params.campaignId } : {}),
      ...(discountTL !== undefined ? { discount_amount: discountTL } : {}),
      ...(params.campaignStatus ? { campaign_status: params.campaignStatus } : {}),
      ...(params.size ? { size: params.size } : {}),
    }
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
  fetch("/api/analytics/capi", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    keepalive: true,
    body: JSON.stringify({
      eventName: params.eventName,
      eventId,
      valueKurus: params.valueKurus,
      productId: params.contentIds?.[0],
      size: params.size,
      campaignStatus: params.campaignStatus,
      sourceUrl: window.location.href,
      sessionId: getVisitorSessionId(),
      device: detectDeviceType(),
      source: detectTrafficSource(),
    }),
  }).catch(() => {
    // Analytics must never block UX
  })

  return eventId
}
