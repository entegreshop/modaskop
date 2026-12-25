import fs from "node:fs"
import path from "node:path"
import crypto from "node:crypto"
import { MOCK_PRODUCTS } from "@/data/products"
import {
  DEFAULT_CAMPAIGN_CONFIG,
  calculateCartPricing,
  computeProtectedUnitDiscount,
  getRealMaxDiscountPercentage,
  type CampaignConfig,
  type StoreProduct,
} from "@/lib/campaign-engine"

export interface AdminProduct extends StoreProduct {
  costPriceKurus: number
  isActive?: boolean
  lastSoldAt?: string
  daysInStock?: number
  desi?: number
  brand?: string
  barcode?: string
}

export type OrderStatus =
  | "new"
  | "pending_approval"
  | "approved"
  | "preparing"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "return_requested"
  | "returned"

export type PaymentMethod =
  | "cod_cash"
  | "cod_card"
  | "paytr_online"
  | "bank_transfer"

export interface OrderLineSnapshot {
  productId: string
  variantId: string
  sku: string
  title: string
  image: string
  color: string
  size: string
  quantity: number
  regularUnitPriceKurus: number
  discountedUnitPriceKurus: number
  effectiveDiscountPct: number
  costPriceKurus: number
  isUnlockerLine: boolean
  fullPriceQty: number
  discountedQty: number
  lineRegularTotalKurus: number
  lineFinalTotalKurus: number
  lineSavingsKurus: number
}

export interface ModaskopOrder {
  id: string
  orderNumber: string
  idempotencyKey: string
  createdAt: string
  updatedAt: string
  status: OrderStatus
  paymentMethod: PaymentMethod
  paymentStatus: "pending" | "paid" | "failed" | "refunded"
  customer: {
    fullName: string
    phone: string
    email?: string
    city: string
    district: string
    neighborhood: string
    address: string
    note?: string
    invoiceType?: "individual" | "corporate"
    taxOffice?: string
    taxNumber?: string
  }
  shipping: {
    carrier: string
    trackingNumber?: string
    trackingUrl?: string
    transparentPackage: boolean
    shippingFeeKurus: number
    codFeeKurus: number
    novaStatusCode?: string
    novaStatusLabel?: string
    novaCategory?: "in_transit" | "problem" | "delivered" | "returned"
    novaCarrierBranch?: string
    novaLastSyncAt?: string
  }
  pricing: {
    campaignActive: boolean
    regularSubtotalKurus: number
    campaignDiscountKurus: number
    discountedSubtotalKurus: number
    shippingFeeKurus: number
    codFeeKurus: number
    grandTotalKurus: number
    totalCostKurus: number
    estimatedGrossContributionKurus: number
  }
  items: OrderLineSnapshot[]
  mergedFrom?: string[]
  mergedInto?: string
}

export interface AuditLogEntry {
  id: string
  createdAt: string
  actor: string
  action: string
  summary: string
}

export interface AnalyticsEventRecord {
  id: string
  createdAt: string
  eventName: string
  eventId: string
  valueKurus?: number
  productId?: string
  size?: string
  sessionId?: string
  device?: "mobile" | "desktop"
  source?: string
}

export interface ShippingRegion {
  id: string
  name: string
  countryName: string
  citiesCount: number
}

export interface ShippingCarrierConfig {
  id: string
  key: string
  general: {
    name: string
    active: boolean
    description: string
    sortOrder: number
    taxNumber: string
    customerType: "Hepsi" | "Bireysel" | "Kurumsal"
    companyCode: string
  }
  api: {
    apiActive: boolean
    autoGenerateBarcode: boolean
    apiAuthorization: string
    apiFrom: string
    branchName: string
  }
}

export interface PaymentInstallment {
  taksit: string
  oran: number
  active: boolean
}

export interface DetailedPaymentConfig {
  freeShippingThreshold: number
  onlineCardFreeShipping: boolean
  onlineCardDiscountPct: number
  paytr: {
    active: boolean
    minTotal: number
    maxTotal: number
    merchantId: string
    merchantKey: string
    merchantSalt: string
    testMode: "Açık" | "Kapalı"
    disable3dSecureIntl: boolean
    installments: PaymentInstallment[]
  }
  bankTransfer: {
    active: boolean
    name: string
    adjustmentType: "discount_percentage" | "none"
    adjustmentValue: number
    instructions: string
    minTotal: number
    maxTotal: number
  }
  cashOnDelivery: {
    active: boolean
    name: string
    adjustmentValue: number
    instructions: string
    minTotal: number
    maxTotal: number
  }
  cardOnDelivery: {
    active: boolean
    name: string
    adjustmentValue: number
    instructions: string
    minTotal: number
    maxTotal: number
  }
}

export interface ErpConfig {
  activeProviderId: string
  autoCreateEArchive: boolean
  environment: "production" | "sandbox"
  supplierId: string
  defaultVatRate: number
  eArchivePrefix: string
  eInvoicePrefix: string
  invoiceSeries: string
  companyTitle: string
  taxOffice: string
  taxNumber: string
  mersisNo: string
  apiUrl: string
  apiUser: string
  apiKey: string
  sendInternetSaleInfo: boolean
  addWaybillNote: boolean
  autoSendPdfToCustomer: boolean
  autoPushToMarketplace: boolean
}

export interface CardPromoBand {
  text: string
  bgColor: string
  textColor: string
}

export interface CategoryRecord {
  id: string
  no: number
  name: string
  parentName: string
  slug: string
  active: boolean
  sortOrder: number
}

export interface StoreSettings {
  topAnnouncement: string
  heroBadge: string
  heroTitleLine1: string
  heroTitleLine2: string
  heroSubtitle: string
  heroCtaText: string
  animationEnabled: boolean
  animationDurationSec: number
  unlockEffectEnabled: boolean
  shippingFeeKurus: number
  freeShippingThresholdKurus: number
  freeShippingBasedOnDiscountedTotal: boolean
  codFeeKurus: number
  transparentPackageEnabled: boolean
  defaultCarrier: string
  whatsappNumber: string
  instagramUrl: string
  paymentMethods: {
    cod_cash: boolean
    cod_card: boolean
    paytr_online: boolean
    bank_transfer: boolean
  }
  cartUpsellProductIds?: string[]
  integrations: {
    searchEnginesEnabled?: boolean
    googleVerificationCode?: string
    facebookVerificationCode?: string
    yandexVerificationCode?: string
    bingVerificationCode?: string
    pinterestVerificationCode?: string
    metaPixelEnabled?: boolean
    metaPixelId: string
    metaCapiEnabled: boolean
    metaCapiToken?: string
    metaTestEventCode?: string
    ga4Enabled?: boolean
    ga4MeasurementId: string
    googleAdsEnabled?: boolean
    googleAdsConversionId: string
    googleAdsConversionLabel?: string
    gtmEnabled?: boolean
    gtmId: string
    openaiAdsEnabled?: boolean
    openaiAdsPixelId?: string
    openaiAdsApiKey?: string
    tiktokPixelEnabled?: boolean
    tiktokPixelId?: string
    tiktokAccessToken?: string
    yandexMetrikaEnabled?: boolean
    yandexMetrikaId?: string
    robotsTxtEnabled?: boolean
    robotsTxtContent?: string
    llmsTxtEnabled?: boolean
    llmsTxtContent?: string
    scriptsEnabled?: boolean
    customHeadScripts?: string
    customBodyScripts?: string
    verificationFiles?: Array<{ id: string; filename: string; content: string }>
  }
  storeProfile: {
    domain: string
    brandName: string
    brandBadge: string
    brandSlogan: string
    logoUrl: string
    logoHeight: number
    cardPromoBandEnabled: boolean
    cardPromoBandIntervalMs: number
    cardPromoBands: CardPromoBand[]
    faqs: Array<{ id: string; q: string; a: string }>
  }
  shippingConfig: {
    systemType: "advanced" | "simple"
    standardShippingFee: number
    freeShippingThreshold: number
    regions: ShippingRegion[]
    carriers: ShippingCarrierConfig[]
  }
  paymentConfig: DetailedPaymentConfig
  erpConfig: ErpConfig
  categories: CategoryRecord[]
  contracts?: Record<string, string>
}

export interface XmlExportFeedRecord {
  id: string
  no: number
  name: string
  format: "facebook_instagram" | "google_merchant" | "akakce" | "cimri" | "standart"
  currency: "TRY" | "USD" | "EUR"
  language: "tr" | "en"
  source: "all" | "storefront"
  categories: string[]
  brand: string
  tag: string
  priceType: "regular" | "discounted"
  productStatus: "active" | "all" | "passive"
  titleMode: "default" | "with_brand"
  shortDescMode: "default" | "fabric_fit"
  stockStatus: "all" | "in_stock" | "out_of_stock"
  minStock: number
  includeBarcodes: boolean
  profitMarginPct: number
  sortByNewest: boolean
  preferWebp: boolean
  hideWithoutImage: boolean
  createdAt: string
}

export interface ModaskopDbState {
  campaign: CampaignConfig
  products: AdminProduct[]
  orders: ModaskopOrder[]
  auditLogs: AuditLogEntry[]
  events: AnalyticsEventRecord[]
  settings: StoreSettings
  xmlExports?: XmlExportFeedRecord[]
}

const DATA_DIR = path.join(process.cwd(), "data")
const DB_FILE = path.join(DATA_DIR, "modaskop-db.json")

const DEFAULT_INSTALLMENTS: PaymentInstallment[] = [
  { taksit: "Tek Çekim", oran: 0, active: true },
  { taksit: "2 Taksit", oran: 7.31, active: true },
  { taksit: "3 Taksit", oran: 9.35, active: true },
  { taksit: "4 Taksit", oran: 11.38, active: true },
  { taksit: "5 Taksit", oran: 13.43, active: true },
  { taksit: "6 Taksit", oran: 15.46, active: true },
  { taksit: "7 Taksit", oran: 17.49, active: true },
  { taksit: "8 Taksit", oran: 18.53, active: true },
  { taksit: "9 Taksit", oran: 21.58, active: true },
  { taksit: "10 Taksit", oran: 23.8, active: true },
  { taksit: "11 Taksit", oran: 25.84, active: true },
  { taksit: "12 Taksit", oran: 27.68, active: true },
]

const DEFAULT_CATEGORIES: CategoryRecord[] = [
  { id: "cat-1", no: 280, name: "ALT GİYİM", parentName: "", slug: "alt-giyim", active: true, sortOrder: 0 },
  { id: "cat-2", no: 279, name: "Pantolon", parentName: "ALT GİYİM", slug: "pantolon", active: true, sortOrder: 1 },
  { id: "cat-3", no: 278, name: "Jean", parentName: "ALT GİYİM", slug: "jean", active: true, sortOrder: 2 },
  { id: "cat-4", no: 273, name: "ÜST GİYİM", parentName: "", slug: "ust-giyim", active: true, sortOrder: 3 },
  { id: "cat-5", no: 272, name: "Tişört", parentName: "ÜST GİYİM", slug: "tisort", active: true, sortOrder: 4 },
  { id: "cat-6", no: 271, name: "Sweatshirt", parentName: "ÜST GİYİM", slug: "sweatshirt", active: true, sortOrder: 5 },
  { id: "cat-7", no: 270, name: "Polar", parentName: "ÜST GİYİM", slug: "polar", active: true, sortOrder: 6 },
  { id: "cat-8", no: 268, name: "Takımlar", parentName: "", slug: "takim", active: true, sortOrder: 7 },
  { id: "cat-9", no: 267, name: "Elbise", parentName: "", slug: "elbise", active: true, sortOrder: 8 },
  { id: "cat-10", no: 266, name: "DIŞ GİYİM", parentName: "", slug: "dis-giyim", active: true, sortOrder: 9 },
  { id: "cat-11", no: 265, name: "Mont", parentName: "DIŞ GİYİM", slug: "mont", active: true, sortOrder: 10 },
  { id: "cat-12", no: 264, name: "Ceket", parentName: "DIŞ GİYİM", slug: "ceket", active: true, sortOrder: 11 },
]

const DEFAULT_SETTINGS: StoreSettings = {
  topAnnouncement: "ŞEFFAF KARGO • KAPIDA ÖDEME • HIZLI GÖNDERİM",
  heroBadge: "SON BEDENLER • SINIRLI STOK",
  heroTitleLine1: "1 ÜRÜN AL",
  heroTitleLine2: "DİĞER TÜM ÜRÜNLER YARI FİYATINA!",
  heroSubtitle: "Adet sınırı yok! Ne kadar çok alırsan o kadar çok kazanırsın.",
  heroCtaText: "İLK ÜRÜNÜNÜ SEÇ • İNDİRİMLERİ AÇ",
  animationEnabled: true,
  animationDurationSec: 6,
  unlockEffectEnabled: true,
  shippingFeeKurus: 9900,
  freeShippingThresholdKurus: 200000,
  freeShippingBasedOnDiscountedTotal: true,
  codFeeKurus: 4900,
  transparentPackageEnabled: true,
  defaultCarrier: "KargoNOVA",
  whatsappNumber: "+905550000000",
  instagramUrl: "https://instagram.com/modaskop",
  paymentMethods: {
    cod_cash: true,
    cod_card: true,
    paytr_online: true,
    bank_transfer: true,
  },
  integrations: {
    metaPixelId: "",
    metaCapiEnabled: false,
    gtmId: "",
    ga4MeasurementId: "",
    googleAdsConversionId: "",
    tiktokPixelId: "",
    yandexMetrikaId: "",
    robotsTxtContent: "User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/",
    customHeadScripts: "",
  },
  storeProfile: {
    domain: "modaskop.com",
    brandName: "MODASKOP",
    brandBadge: "BİRİNİ SEÇ, İNDİRİMLERİ AÇ!",
    brandSlogan: "1 Ürün Al, Diğerlerinde %70'e Varan İndirimi Kap!",
    logoUrl: "",
    logoHeight: 40,
    cardPromoBandEnabled: true,
    cardPromoBandIntervalMs: 3000,
    cardPromoBands: [
      { text: "👁️ Önce Gör Sonra Öde", bgColor: "#16a34a", textColor: "#ffffff" },
      { text: "📦 Şeffaf Kargo Güvencesi", bgColor: "#1565c0", textColor: "#ffffff" },
      { text: "⚡ Hızlı Teslimat", bgColor: "#0284c7", textColor: "#ffffff" },
      { text: "🔥 Adet Sınırı Yok", bgColor: "#111827", textColor: "#ffffff" },
    ],
    faqs: [
      {
        id: "fq-1",
        q: "1 Ürün Al Diğerlerinde %70'e Varan İndirim nasıl çalışır?",
        a: "1.000 TL ve üzeri kampanyaya uygun ilk ürününüzü sepete eklediğinizde diğer tüm kampanyalı ürünlerde indirim kilidi otomatik açılır.",
      },
      {
        id: "fq-2",
        q: "En fazla kaç ürün alabilirim?",
        a: "Adet sınırı yoktur. Stokta bulunduğu sürece 2, 5, 10 veya daha fazla ürünü indirimli olarak sepetinize ekleyebilirsiniz.",
      },
    ],
  },
  shippingConfig: {
    systemType: "advanced",
    standardShippingFee: 99,
    freeShippingThreshold: 2000,
    regions: [
      {
        id: "reg_tr_all",
        name: "Tüm Türkiye (81 İl)",
        countryName: "Türkiye",
        citiesCount: 81,
      },
    ],
    carriers: [
      {
        id: "carrier_kargonova",
        key: "kargonova",
        general: {
          name: "KargoNOVA",
          active: true,
          description: "KargoNOVA / Nova Kargo Otomatik Barkod & Takip",
          sortOrder: 0,
          taxNumber: "",
          customerType: "Hepsi",
          companyCode: "1190",
        },
        api: {
          apiActive: true,
          autoGenerateBarcode: true,
          apiAuthorization: "",
          apiFrom: "",
          branchName: "IST",
        },
      },
      {
        id: "carrier_kargoist",
        key: "kargoist",
        general: {
          name: "KARGOİST",
          active: false,
          description: "Şeffaf Kargo Teslimatı",
          sortOrder: 1,
          taxNumber: "",
          customerType: "Hepsi",
          companyCode: "1193",
        },
        api: {
          apiActive: false,
          autoGenerateBarcode: false,
          apiAuthorization: "",
          apiFrom: "",
          branchName: "IST",
        },
      },
      {
        id: "carrier_yurtici",
        key: "yurtici",
        general: {
          name: "Yurtiçi Kargo",
          active: false,
          description: "Standart Yurtiçi Kargo",
          sortOrder: 2,
          taxNumber: "",
          customerType: "Hepsi",
          companyCode: "YK",
        },
        api: {
          apiActive: false,
          autoGenerateBarcode: false,
          apiAuthorization: "",
          apiFrom: "",
          branchName: "",
        },
      },
      {
        id: "carrier_aras",
        key: "aras",
        general: {
          name: "Aras Kargo",
          active: false,
          description: "Standart Aras Kargo",
          sortOrder: 3,
          taxNumber: "",
          customerType: "Hepsi",
          companyCode: "ARAS",
        },
        api: {
          apiActive: false,
          autoGenerateBarcode: false,
          apiAuthorization: "",
          apiFrom: "",
          branchName: "",
        },
      },
      {
        id: "carrier_mng",
        key: "mng",
        general: {
          name: "DHL eCommerce / MNG",
          active: false,
          description: "MNG / DHL eCommerce",
          sortOrder: 4,
          taxNumber: "",
          customerType: "Hepsi",
          companyCode: "MNG",
        },
        api: {
          apiActive: false,
          autoGenerateBarcode: false,
          apiAuthorization: "",
          apiFrom: "",
          branchName: "",
        },
      },
      {
        id: "carrier_ptt",
        key: "ptt",
        general: {
          name: "PTT Kargo",
          active: false,
          description: "PTT Kargo",
          sortOrder: 5,
          taxNumber: "",
          customerType: "Hepsi",
          companyCode: "PTT",
        },
        api: {
          apiActive: false,
          autoGenerateBarcode: false,
          apiAuthorization: "",
          apiFrom: "",
          branchName: "",
        },
      },
      {
        id: "carrier_surat",
        key: "surat",
        general: {
          name: "Sürat Kargo",
          active: false,
          description: "Sürat Kargo",
          sortOrder: 6,
          taxNumber: "",
          customerType: "Hepsi",
          companyCode: "SURAT",
        },
        api: {
          apiActive: false,
          autoGenerateBarcode: false,
          apiAuthorization: "",
          apiFrom: "",
          branchName: "",
        },
      },
    ],
  },
  paymentConfig: {
    freeShippingThreshold: 2000,
    onlineCardFreeShipping: true,
    onlineCardDiscountPct: 0,
    paytr: {
      active: true,
      minTotal: 0,
      maxTotal: 100000,
      merchantId: "",
      merchantKey: "",
      merchantSalt: "",
      testMode: "Açık",
      disable3dSecureIntl: false,
      installments: DEFAULT_INSTALLMENTS,
    },
    bankTransfer: {
      active: true,
      name: "Havale / EFT",
      adjustmentType: "none",
      adjustmentValue: 0,
      instructions: "Havale / EFT bilgilerinizi buradan düzenleyin.",
      minTotal: 0,
      maxTotal: 100000,
    },
    cashOnDelivery: {
      active: true,
      name: "Kapıda Ödeme (Nakit)",
      adjustmentValue: 49,
      instructions: "Kapıda nakit ödeme ile teslimat sırasında ödemenizi yapabilirsiniz.",
      minTotal: 0,
      maxTotal: 10000,
    },
    cardOnDelivery: {
      active: true,
      name: "Kapıda Ödeme (Kredi Kartı)",
      adjustmentValue: 49,
      instructions: "Kapıda kredi kartı ödemesi ile teslimat sırasında kartınızla ödemenizi yapabilirsiniz.",
      minTotal: 0,
      maxTotal: 10000,
    },
  },
  erpConfig: {
    activeProviderId: "trendyol-efatura",
    autoCreateEArchive: true,
    environment: "production",
    supplierId: "",
    defaultVatRate: 10,
    eArchivePrefix: "MSA",
    eInvoicePrefix: "MSF",
    invoiceSeries: "MSA",
    companyTitle: "MODASKOP TEKSTİL",
    taxOffice: "",
    taxNumber: "",
    mersisNo: "",
    apiUrl: "",
    apiUser: "muhasebe@modaskop.com",
    apiKey: "",
    sendInternetSaleInfo: true,
    addWaybillNote: true,
    autoSendPdfToCustomer: true,
    autoPushToMarketplace: true,
  },
  categories: DEFAULT_CATEGORIES,
}

function seedProductsWithCosts(): AdminProduct[] {
  return MOCK_PRODUCTS.map((p, idx) => {
    const minPrice = p.minimumSellingPriceKurus ?? Math.round(p.regularPriceKurus * 0.45)
    const estimatedCost = Math.round(minPrice * 0.72)
    return {
      ...JSON.parse(JSON.stringify(p)),
      costPriceKurus: estimatedCost,
      daysInStock: 18 + ((idx * 7) % 85),
      desi: 1,
      brand: "MODASKOP",
      barcode: `MSK-${1400 + idx}`,
    }
  })
}

function createInitialState(): ModaskopDbState {
  return {
    campaign: { ...DEFAULT_CAMPAIGN_CONFIG },
    products: seedProductsWithCosts(),
    orders: [],
    auditLogs: [
      {
        id: "audit-init",
        createdAt: new Date().toISOString(),
        actor: "system",
        action: "init",
        summary: "MODASKOP başlangıç kataloğu ve dinamik kampanya motoru yüklendi.",
      },
    ],
    events: [],
    settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS)),
  }
}

export const DEFAULT_XML_EXPORTS: XmlExportFeedRecord[] = [
  {
    id: "e5066f92-a651-49ac-970b-29d85575f824",
    no: 3,
    name: "Meta Katalog",
    format: "facebook_instagram",
    currency: "TRY",
    language: "tr",
    source: "all",
    categories: [],
    brand: "",
    tag: "",
    priceType: "regular",
    productStatus: "active",
    titleMode: "default",
    shortDescMode: "default",
    stockStatus: "all",
    minStock: -9999,
    includeBarcodes: true,
    profitMarginPct: 0,
    sortByNewest: false,
    preferWebp: true,
    hideWithoutImage: true,
    createdAt: "2026-12-20T00:00:00.000Z",
  },
  {
    id: "9d6ccd92-9415-47c5-bf3c-854444433122",
    no: 2,
    name: "Google Merchant Tüm Ürünler",
    format: "google_merchant",
    currency: "TRY",
    language: "tr",
    source: "all",
    categories: [],
    brand: "",
    tag: "",
    priceType: "regular",
    productStatus: "active",
    titleMode: "default",
    shortDescMode: "default",
    stockStatus: "in_stock",
    minStock: 1,
    includeBarcodes: true,
    profitMarginPct: 0,
    sortByNewest: false,
    preferWebp: true,
    hideWithoutImage: true,
    createdAt: "2026-12-20T00:00:00.000Z",
  },
  {
    id: "1cea239f-0208-4731-b728-bcfb300807e0",
    no: 1,
    name: "Cimri & Akakçe Fiyat Karşılaştırma",
    format: "akakce",
    currency: "TRY",
    language: "tr",
    source: "all",
    categories: [],
    brand: "",
    tag: "",
    priceType: "regular",
    productStatus: "active",
    titleMode: "default",
    shortDescMode: "default",
    stockStatus: "in_stock",
    minStock: 1,
    includeBarcodes: true,
    profitMarginPct: 0,
    sortByNewest: false,
    preferWebp: true,
    hideWithoutImage: true,
    createdAt: "2026-12-20T00:00:00.000Z",
  },
]

export function readDb(): ModaskopDbState {
  try {
    if (!fs.existsSync(DB_FILE)) {
      const initial = createInitialState()
      writeDb(initial)
      return initial
    }
    const raw = fs.readFileSync(DB_FILE, "utf-8")
    const parsed = JSON.parse(raw) as Partial<ModaskopDbState>
    const s = (parsed.settings || {}) as Partial<StoreSettings>
    return {
      campaign: parsed.campaign ?? { ...DEFAULT_CAMPAIGN_CONFIG },
      products: Array.isArray(parsed.products) ? parsed.products : seedProductsWithCosts(),
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
      events: Array.isArray(parsed.events) ? parsed.events : [],
      xmlExports:
        Array.isArray(parsed.xmlExports) && parsed.xmlExports.length > 0
          ? parsed.xmlExports
          : JSON.parse(JSON.stringify(DEFAULT_XML_EXPORTS)),
      settings: {
        ...DEFAULT_SETTINGS,
        ...s,
        paymentMethods: { ...DEFAULT_SETTINGS.paymentMethods, ...(s.paymentMethods || {}) },
        integrations: { ...DEFAULT_SETTINGS.integrations, ...(s.integrations || {}) },
        storeProfile: { ...DEFAULT_SETTINGS.storeProfile, ...(s.storeProfile || {}) },
        shippingConfig: {
          ...DEFAULT_SETTINGS.shippingConfig,
          ...(s.shippingConfig || {}),
          regions:
            s.shippingConfig?.regions && s.shippingConfig.regions.length > 0
              ? s.shippingConfig.regions
              : DEFAULT_SETTINGS.shippingConfig.regions,
          carriers:
            s.shippingConfig?.carriers && s.shippingConfig.carriers.length > 0
              ? s.shippingConfig.carriers
              : DEFAULT_SETTINGS.shippingConfig.carriers,
        },
        paymentConfig: {
          ...DEFAULT_SETTINGS.paymentConfig,
          ...(s.paymentConfig || {}),
          paytr: {
            ...DEFAULT_SETTINGS.paymentConfig.paytr,
            ...(s.paymentConfig?.paytr || {}),
          },
          bankTransfer: {
            ...DEFAULT_SETTINGS.paymentConfig.bankTransfer,
            ...(s.paymentConfig?.bankTransfer || {}),
          },
          cashOnDelivery: {
            ...DEFAULT_SETTINGS.paymentConfig.cashOnDelivery,
            ...(s.paymentConfig?.cashOnDelivery || {}),
          },
          cardOnDelivery: {
            ...DEFAULT_SETTINGS.paymentConfig.cardOnDelivery,
            ...(s.paymentConfig?.cardOnDelivery || {}),
          },
        },
        erpConfig: { ...DEFAULT_SETTINGS.erpConfig, ...(s.erpConfig || {}) },
        categories:
          Array.isArray(s.categories) && s.categories.length > 0
            ? s.categories
            : DEFAULT_CATEGORIES,
      },
    }
  } catch {
    return createInitialState()
  }
}

export function writeDb(state: ModaskopDbState): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true })
  }
  const tmpFile = `${DB_FILE}.tmp`
  fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), "utf-8")
  fs.renameSync(tmpFile, DB_FILE)
}

export function sanitizeProductForStore(p: AdminProduct): StoreProduct {
  const {
    costPriceKurus: _c,
    isActive: _act,
    lastSoldAt: _ls,
    daysInStock: _d,
    desi: _de,
    brand: _br,
    barcode: _bc,
    ...publicFields
  } = p
  return publicFields
}

export function getPublicStorePayload() {
  const db = readDb()
  const publicProducts = db.products
    .filter((p) => p.isActive !== false)
    .map(sanitizeProductForStore)
  const realMaxDiscountPct = getRealMaxDiscountPercentage(publicProducts, db.campaign)
  return {
    campaign: {
      ...db.campaign,
      realMaxDiscountPct,
    },
    settings: {
      topAnnouncement: db.settings.topAnnouncement,
      heroBadge: db.settings.heroBadge,
      heroTitleLine1: db.settings.heroTitleLine1,
      heroTitleLine2: db.settings.heroTitleLine2,
      heroSubtitle: db.settings.heroSubtitle,
      heroCtaText: db.settings.heroCtaText,
      animationEnabled: db.settings.animationEnabled,
      animationDurationSec: db.settings.animationDurationSec,
      unlockEffectEnabled: db.settings.unlockEffectEnabled,
      shippingFeeKurus: db.settings.shippingFeeKurus,
      freeShippingThresholdKurus: db.settings.freeShippingThresholdKurus,
      freeShippingBasedOnDiscountedTotal: db.settings.freeShippingBasedOnDiscountedTotal,
      codFeeKurus: db.settings.codFeeKurus,
      transparentPackageEnabled: db.settings.transparentPackageEnabled,
      whatsappNumber: db.settings.whatsappNumber,
      instagramUrl: db.settings.instagramUrl,
      paymentMethods: db.settings.paymentMethods,
      cartUpsellProductIds: Array.isArray(db.settings.cartUpsellProductIds)
        ? db.settings.cartUpsellProductIds
        : [],
      storeProfile: {
        brandName: db.settings.storeProfile.brandName,
        brandBadge: db.settings.storeProfile.brandBadge,
        brandSlogan: db.settings.storeProfile.brandSlogan,
        logoUrl: db.settings.storeProfile.logoUrl,
        logoHeight: db.settings.storeProfile.logoHeight,
        cardPromoBandEnabled: db.settings.storeProfile.cardPromoBandEnabled,
        cardPromoBandIntervalMs: db.settings.storeProfile.cardPromoBandIntervalMs,
        cardPromoBands: db.settings.storeProfile.cardPromoBands,
        faqs: db.settings.storeProfile.faqs,
      },
      integrations: {
        metaPixelId: db.settings.integrations.metaPixelId,
        gtmId: db.settings.integrations.gtmId,
        ga4MeasurementId: db.settings.integrations.ga4MeasurementId,
        googleAdsConversionId: db.settings.integrations.googleAdsConversionId,
      },
    },
    products: publicProducts,
  }
}

export interface CreateOrderInput {
  idempotencyKey: string
  paymentMethod: PaymentMethod
  customer: ModaskopOrder["customer"]
  items: Array<{
    productId: string
    variantId: string
    quantity: number
  }>
}

export function createOrderAtomic(input: CreateOrderInput): {
  ok: boolean
  status: number
  order?: ModaskopOrder
  error?: string
  duplicate?: boolean
} {
  const db = readDb()

  if (input.idempotencyKey) {
    const existing = db.orders.find((o) => o.idempotencyKey === input.idempotencyKey)
    if (existing) {
      return { ok: true, status: 200, order: existing, duplicate: true }
    }
  }

  if (!input.items || input.items.length === 0) {
    return { ok: false, status: 400, error: "Sepet boş. Sipariş oluşturulamaz." }
  }

  const cartEntries: Array<{
    product: AdminProduct
    variantId: string
    size: string
    color: string
    quantity: number
  }> = []

  for (const reqItem of input.items) {
    const qty = Math.floor(Number(reqItem.quantity))
    if (!Number.isFinite(qty) || qty <= 0) {
      return { ok: false, status: 400, error: "Geçersiz ürün adedi." }
    }
    const product = db.products.find((p) => p.id === reqItem.productId)
    if (!product || product.isActive === false) {
      return { ok: false, status: 404, error: `Ürün satışta değil veya bulunamadı: ${reqItem.productId}` }
    }
    const variant = product.variants.find((v) => v.id === reqItem.variantId)
    if (!variant) {
      return { ok: false, status: 404, error: `Beden/varyant bulunamadı: ${reqItem.variantId}` }
    }
    if (variant.stock < qty) {
      return {
        ok: false,
        status: 409,
        error: `${product.title} (${variant.size}) için yeterli stok yok. Mevcut stok: ${variant.stock}`,
      }
    }
    cartEntries.push({
      product,
      variantId: variant.id,
      size: variant.size,
      color: variant.color,
      quantity: qty,
    })
  }

  const activeConfig: CampaignConfig = {
    ...db.campaign,
    shippingFeeKurus: db.settings.shippingFeeKurus,
    freeShippingThresholdKurus: db.settings.freeShippingThresholdKurus,
    codFeeKurus: db.settings.codFeeKurus,
  }

  const calc = calculateCartPricing(
    cartEntries.map((c) => ({
      variantId: c.variantId,
      product: sanitizeProductForStore(c.product),
      size: c.size,
      color: c.color,
      quantity: c.quantity,
    })),
    activeConfig
  )

  const shippingBasis = db.settings.freeShippingBasedOnDiscountedTotal
    ? calc.finalSubtotalKurus
    : calc.regularSubtotalKurus
  const shippingFeeKurus =
    shippingBasis >= db.settings.freeShippingThresholdKurus
      ? 0
      : db.settings.shippingFeeKurus
  const codFeeKurus =
    input.paymentMethod === "cod_cash" || input.paymentMethod === "cod_card"
      ? db.settings.codFeeKurus
      : 0

  const grandTotalKurus = Math.max(
    0,
    calc.finalSubtotalKurus + shippingFeeKurus + codFeeKurus
  )

  let totalCostKurus = 0
  const snapshots: OrderLineSnapshot[] = calc.lines.map((line) => {
    const entry = cartEntries.find((c) => c.variantId === line.variantId)!
    const variant = entry.product.variants.find((v) => v.id === line.variantId)!
    const cost = entry.product.costPriceKurus
    totalCostKurus += cost * line.quantity
    return {
      productId: entry.product.id,
      variantId: variant.id,
      sku: variant.sku,
      title: entry.product.title,
      image: entry.product.images[0] || "",
      color: variant.color,
      size: variant.size,
      quantity: line.quantity,
      regularUnitPriceKurus: line.regularUnitPriceKurus,
      discountedUnitPriceKurus: line.discountedUnitPriceKurus,
      effectiveDiscountPct: line.effectiveDiscountPct,
      costPriceKurus: cost,
      isUnlockerLine: line.isUnlockerLine,
      fullPriceQty: line.fullPriceQty,
      discountedQty: line.discountedQty,
      lineRegularTotalKurus: line.lineRegularTotalKurus,
      lineFinalTotalKurus: line.lineFinalTotalKurus,
      lineSavingsKurus: line.lineSavingsKurus,
    }
  })

  const now = new Date().toISOString()
  for (const entry of cartEntries) {
    const product = db.products.find((p) => p.id === entry.product.id)!
    const variant = product.variants.find((v) => v.id === entry.variantId)!
    variant.stock = Math.max(0, variant.stock - entry.quantity)
    product.lastSoldAt = now
  }

  const orderNumber = `MSK-${String(100001 + db.orders.length)}`
  const order: ModaskopOrder = {
    id: `ord_${crypto.randomUUID().slice(0, 12)}`,
    orderNumber,
    idempotencyKey: input.idempotencyKey || crypto.randomUUID(),
    createdAt: now,
    updatedAt: now,
    status: "new",
    paymentMethod: input.paymentMethod,
    paymentStatus: "pending",
    customer: input.customer,
    shipping: {
      carrier: db.settings.defaultCarrier,
      transparentPackage: db.settings.transparentPackageEnabled,
      shippingFeeKurus,
      codFeeKurus,
    },
    pricing: {
      campaignActive: calc.campaignActive,
      regularSubtotalKurus: calc.regularSubtotalKurus,
      campaignDiscountKurus: calc.totalSavingsKurus,
      discountedSubtotalKurus: calc.finalSubtotalKurus,
      shippingFeeKurus,
      codFeeKurus,
      grandTotalKurus,
      totalCostKurus,
      estimatedGrossContributionKurus: calc.finalSubtotalKurus - totalCostKurus,
    },
    items: snapshots,
  }

  db.orders.unshift(order)
  db.events.unshift({
    id: `evt_${crypto.randomUUID().slice(0, 10)}`,
    createdAt: now,
    eventName: calc.campaignActive ? "CampaignPurchase" : "Purchase",
    eventId: `purchase_${order.id}`,
    valueKurus: grandTotalKurus,
  })
  writeDb(db)

  return { ok: true, status: 201, order }
}

export function previewOrApplyBulkUpdate(params: {
  productIds: string[]
  discountPercentage?: number
  minimumSellingPriceKurus?: number
  campaignEnabled?: boolean
  dryRun?: boolean
}) {
  const db = readDb()
  const idSet = new Set(params.productIds)
  const targets = db.products.filter((p) => idSet.has(p.id))

  const preview = targets.map((p) => {
    const nextDiscount =
      params.discountPercentage !== undefined
        ? Math.min(90, Math.max(0, Math.round(params.discountPercentage)))
        : p.campaignDiscountPercentage
    const nextMin =
      params.minimumSellingPriceKurus !== undefined
        ? Math.max(0, Math.round(params.minimumSellingPriceKurus))
        : p.minimumSellingPriceKurus

    const before = computeProtectedUnitDiscount(p, db.campaign)
    const after = computeProtectedUnitDiscount(
      {
        ...p,
        campaignDiscountPercentage: nextDiscount,
        minimumSellingPriceKurus: nextMin,
      },
      db.campaign
    )

    return {
      productId: p.id,
      title: p.title,
      regularPriceKurus: p.regularPriceKurus,
      costPriceKurus: p.costPriceKurus,
      beforeFinalPriceKurus: before.discountedUnitPriceKurus,
      afterFinalPriceKurus: after.discountedUnitPriceKurus,
      afterAppliedDiscountPct: after.effectiveDiscountPct,
      floorProtected: after.floorProtected,
      invalidMinPrice: nextMin !== null && nextMin > p.regularPriceKurus,
    }
  })

  if (params.dryRun) {
    return { ok: true, dryRun: true, preview }
  }

  const invalid = preview.filter((x) => x.invalidMinPrice)
  if (invalid.length > 0) {
    return {
      ok: false,
      dryRun: false,
      error: "Minimum satış fiyatı normal fiyattan yüksek olan ürünler var.",
      preview,
    }
  }

  for (const p of targets) {
    if (params.discountPercentage !== undefined) {
      p.campaignDiscountPercentage = Math.min(
        90,
        Math.max(0, Math.round(params.discountPercentage))
      )
    }
    if (params.minimumSellingPriceKurus !== undefined) {
      p.minimumSellingPriceKurus = Math.max(
        0,
        Math.round(params.minimumSellingPriceKurus)
      )
    }
    if (params.campaignEnabled !== undefined) {
      p.campaignEnabled = params.campaignEnabled
    }
  }

  db.auditLogs.unshift({
    id: `audit_${crypto.randomUUID().slice(0, 10)}`,
    createdAt: new Date().toISOString(),
    actor: "admin",
    action: "bulk_update",
    summary: `${targets.length} ürüne toplu güncelleme uygulandı${
      params.discountPercentage !== undefined ? ` (%${params.discountPercentage})` : ""
    }`,
  })
  writeDb(db)

  return { ok: true, dryRun: false, updatedCount: targets.length, preview }
}
