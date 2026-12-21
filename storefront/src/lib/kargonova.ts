import type { ModaskopDbState, ModaskopOrder, OrderStatus } from "@/lib/server-db"

const NOVA_BASE_URL = "https://webpostman.novakargo.com/restapi/client"
const NOVA_TRACKING_BASE_URL = "https://webpostman.novakargo.com/tracking"
const NOVA_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"

export const NOVA_STATUS_LABELS: Record<string, string> = {
  "00": "Kabul Bekliyor",
  "01": "Kabul Edildi",
  "10": "Teslim Edildi",
  "20": "İade - İade Süreci Başlatıldı",
  "21": "İade - Göndericiye İade Edildi",
  "22": "İade - Kurye İade Sürecini Başlattı",
  "23": "İade - İade Çıkış Şubesine Ulaştı",
  "24": "İade - Şubeden İade Süreci Başlatıldı",
  "30": "Teslim Edilemedi - Tekrar Dağıtım Planlamasında",
  "40": "Transfer Sürecinde",
  "41": "Teslimat Şubesinde",
  "42": "Kurye Dağıtımda",
  "50": "Teslim Edilemedi",
  "60": "Teslim Edilemedi - Teslimat Şubesinde",
}

export function getNovaTrackingUrl(barcode: string): string {
  return `${NOVA_TRACKING_BASE_URL}?har_kod=${encodeURIComponent(String(barcode || "").trim())}`
}

export function classifyNovaStatus(
  statuNo: unknown,
  durum: unknown,
  sonuc: unknown
): { status: OrderStatus; label: string; statusCode: string } {
  const code = String(statuNo ?? "").trim().padStart(2, "0")
  const durumStr = String(durum ?? "").trim()
  const sonucUpper = String(sonuc ?? "").toLocaleUpperCase("tr-TR")
  if (code === "10" || durumStr === "1" || sonucUpper === "TESLİM" || sonucUpper === "TESLIM") {
    return { status: "delivered", label: NOVA_STATUS_LABELS[code] || "Teslim Edildi", statusCode: code || "10" }
  }
  if (["20", "21", "22", "23", "24"].includes(code) || durumStr === "2" || sonucUpper.includes("İADE") || sonucUpper.includes("IADE")) {
    return { status: "returned", label: NOVA_STATUS_LABELS[code] || "İade Sürecinde", statusCode: code || "20" }
  }
  return {
    status: "shipped",
    label: NOVA_STATUS_LABELS[code] || (sonuc ? String(sonuc) : "Kargoda"),
    statusCode: code || "00",
  }
}

export function resolveNovaCarrierConfig(db: ModaskopDbState) {
  const carriers = db.settings.shippingConfig?.carriers || []
  let carrier = carriers.find(
    (c) =>
      c.key.toLowerCase() === "kargonova" &&
      c.api.apiAuthorization.trim() &&
      c.api.apiFrom.trim()
  )
  if (!carrier) {
    carrier = carriers.find(
      (c) =>
        c.general.name.toLowerCase().includes("nova") &&
        c.api.apiAuthorization.trim() &&
        c.api.apiFrom.trim()
    )
  }
  if (!carrier) {
    carrier = carriers.find(
      (c) =>
        c.api.apiFrom.toLowerCase().includes("novakargo") &&
        c.api.apiAuthorization.trim()
    )
  }
  if (!carrier) {
    carrier = carriers.find((c) => c.key.toLowerCase() === "kargonova") || undefined
  }
  if (!carrier) return null
  return {
    carrier,
    apiAuthorization: (carrier.api.apiAuthorization || process.env.KARGONOVA_API_KEY || "").trim(),
    apiFrom: (carrier.api.apiFrom || process.env.KARGONOVA_API_FROM || "").trim(),
    branchCode: (carrier.api.branchName || process.env.KARGONOVA_BRANCH_CODE || "IST").trim(),
    carrierName: carrier.general.name || "KargoNOVA",
  }
}

function buildNovaHeaders(
  cfg: { apiAuthorization: string; apiFrom: string },
  includeFormContentType = false
): Record<string, string> {
  const headers: Record<string, string> = {
    Authorization: cfg.apiAuthorization,
    From: cfg.apiFrom,
    "User-Agent": NOVA_USER_AGENT,
    Accept: "application/json",
  }
  if (includeFormContentType) {
    headers["Content-Type"] = "application/x-www-form-urlencoded"
  }
  return headers
}

function extractNovaError(result: unknown, httpStatus: number): string {
  if (!result) return `Nova Kargo HTTP ${httpStatus} hatası`
  if (typeof result === "string") return result
  const obj = result as Record<string, unknown>
  const codePrefix = obj.code ? `[Kod ${obj.code}] ` : ""
  if (Array.isArray(obj.result) && obj.result.length > 0) {
    return `${codePrefix}${obj.result.join(" | ")}`
  }
  if (typeof obj.message === "string" && obj.message) return `${codePrefix}${obj.message}`
  if (typeof obj.result === "string" && obj.result.trim()) return `${codePrefix}${obj.result}`
  return `${codePrefix}Bilinmeyen Nova Kargo API Hatası (HTTP ${httpStatus})`
}

export async function createNovaConsignment(order: ModaskopOrder, db: ModaskopDbState) {
  const cfg = resolveNovaCarrierConfig(db)
  if (!cfg || !cfg.apiAuthorization || !cfg.apiFrom) {
    return {
      success: false,
      error:
        "KargoNOVA API ayarları eksik. Araçlar > Kargo ve Teslimat > KargoNOVA > API Ayarları bölümünden anahtarınızı girin.",
    }
  }

  const toTrUpper = (s: string) => String(s || "").toLocaleUpperCase("tr-TR").trim()
  const isCodCash = order.paymentMethod === "cod_cash"
  const isCodCard = order.paymentMethod === "cod_card"
  const orderNum = String(order.orderNumber || order.id).replace(/^#/, "")
  const brandName = (db.settings.storeProfile?.brandName || "MODASKOP").trim()
  const itemsSummary = order.items
    .map((it) => `${it.title} (${it.color}/${it.size} x${it.quantity})`)
    .join(", ")
    .slice(0, 180)

  const formData = new URLSearchParams()
  formData.append("customer", order.customer.fullName.trim())
  formData.append("province_name", toTrUpper(order.customer.city || "İSTANBUL"))
  formData.append("county_name", toTrUpper(order.customer.district || "MERKEZ"))
  formData.append(
    "address",
    `${order.customer.neighborhood || ""} ${order.customer.address || ""}`.trim()
  )
  formData.append("telephone", order.customer.phone.replace(/\s+/g, "").trim())
  formData.append("branch_code", cfg.branchCode)
  formData.append("quantity", "1")
  formData.append("consignment_type_id", "2")
  formData.append("amount_type_id", isCodCard ? "6" : "3")
  formData.append("distribution_type_id", "1")
  if (isCodCash || isCodCard) {
    formData.append("amount", (order.pricing.grandTotalKurus / 100).toFixed(2))
  }
  formData.append("currency_name", "TL")
  formData.append("order_number", orderNum)
  formData.append("output_number", orderNum)
  formData.append("seller", brandName)
  formData.append("summary", itemsSummary)
  formData.append("weight", "1.00")
  formData.append("total_weight", "1.00")
  formData.append("total_bulk", "1.00")

  try {
    const response = await fetch(`${NOVA_BASE_URL}/consignment/add`, {
      method: "POST",
      headers: buildNovaHeaders(cfg, true),
      body: formData.toString(),
      signal: AbortSignal.timeout(15000),
    })
    const rawText = await response.text()
    let result: Record<string, unknown> | null = null
    try {
      result = JSON.parse(rawText)
    } catch {
      return {
        success: false,
        error: `Nova Kargo geçersiz yanıt döndü (HTTP ${response.status})`,
      }
    }
    const isSuccess =
      (result?.error === false || result?.error === "false" || result?.code === "200") &&
      (response.status === 200 || response.status === 201)
    if (isSuccess) {
      const dataObj = (result?.data || {}) as Record<string, unknown>
      const barcode = String(result?.barcode || dataObj.barcode || "")
      return {
        success: true,
        barcode,
        trackingUrl: barcode ? getNovaTrackingUrl(barcode) : "",
        carrierName: cfg.carrierName,
      }
    }
    return { success: false, error: extractNovaError(result, response.status) }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Nova Kargo bağlantı hatası",
    }
  }
}

export async function getNovaBarcodePdf(barcode: string, db: ModaskopDbState) {
  const cfg = resolveNovaCarrierConfig(db)
  if (!cfg || !cfg.apiAuthorization || !cfg.apiFrom) {
    return { success: false, error: "Nova Kargo API ayarları eksik." }
  }
  try {
    const url = new URL(`${NOVA_BASE_URL}/consignment/get_barcode`)
    url.searchParams.append("barcode", barcode.trim())
    url.searchParams.append("ext", "pdf")
    const response = await fetch(url.toString(), {
      method: "GET",
      headers: buildNovaHeaders(cfg, false),
      signal: AbortSignal.timeout(15000),
    })
    const result = (await response.json()) as {
      return?: Array<{ error?: unknown; barcode?: string }>
      ext?: string
    }
    const first = result?.return?.[0]
    if (first && (first.error === false || first.error === "false") && first.barcode) {
      return { success: true, base64: first.barcode, ext: result.ext || "pdf" }
    }
    return { success: false, error: extractNovaError(result, response.status) }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Barkod alınamadı" }
  }
}

export async function trackNovaBulk(barcodes: string[], db: ModaskopDbState) {
  const cfg = resolveNovaCarrierConfig(db)
  if (!cfg || !cfg.apiAuthorization || !cfg.apiFrom) {
    return { success: false, error: "Nova Kargo API ayarları eksik.", data: [] }
  }
  const clean = barcodes.map((b) => b.trim()).filter(Boolean)
  if (!clean.length) return { success: true, data: [] }
  try {
    const fd = new URLSearchParams()
    fd.append("gonderino", clean.join(","))
    fd.append("durums", "-1")
    const response = await fetch(`${NOVA_BASE_URL}/tracking`, {
      method: "POST",
      headers: buildNovaHeaders(cfg, true),
      body: fd.toString(),
      signal: AbortSignal.timeout(20000),
    })
    const result = (await response.json().catch(() => null)) as {
      error?: boolean
      data?: Array<Record<string, unknown>>
    } | null
    if (result && result.error === false && Array.isArray(result.data)) {
      return { success: true, data: result.data }
    }
    return { success: false, error: extractNovaError(result, response.status), data: [] }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Toplu takip hatası",
      data: [],
    }
  }
}

export async function testNovaConnection(db: ModaskopDbState) {
  const cfg = resolveNovaCarrierConfig(db)
  if (!cfg || !cfg.apiAuthorization || !cfg.apiFrom) {
    return {
      success: false,
      error: "API Yetki Anahtarı (Authorization) ve Gönderici E-Posta (From) alanlarını doldurun.",
    }
  }
  try {
    const fd = new URLSearchParams()
    fd.append("gonderino", "000000000000")
    fd.append("durums", "-1")
    const response = await fetch(`${NOVA_BASE_URL}/tracking`, {
      method: "POST",
      headers: buildNovaHeaders(cfg, true),
      body: fd.toString(),
      signal: AbortSignal.timeout(12000),
    })
    const result = (await response.json().catch(() => null)) as Record<string, unknown> | null
    if (response.status === 401 || response.status === 403 || String(result?.code) === "100") {
      return { success: false, error: extractNovaError(result, response.status) }
    }
    return {
      success: true,
      message: `${cfg.carrierName} API bağlantısı doğrulandı (Şube: ${cfg.branchCode}).`,
    }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Bağlantı testi başarısız",
    }
  }
}
