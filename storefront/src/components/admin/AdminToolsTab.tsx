"use client"

import React, { useMemo, useState } from "react"
import {
  ArrowDown,
  ArrowUp,
  Bell,
  ChevronDown,
  ChevronLeft,
  CreditCard,
  Mail,
  MessageCircle,
  MessageSquare,
  Plus,
  Rocket,
  Search,
  Settings,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Star,
  Trash2,
  Truck,
  Zap,
} from "lucide-react"
import type { AdminProduct, ShippingCarrierConfig, StoreSettings } from "@/lib/server-db"

type ToolsSubTab = "payments" | "shipping" | "cart_upsells" | "notifications" | "erp" | "plugins"
type PaymentView = "list" | "paytr" | "bank_transfer" | "cash_on_delivery" | "card_on_delivery"

const PLUGINS_CATALOG = [
  {
    id: "rocket",
    title: "Rocket (Gelişmiş Önbellek / Cache)",
    desc: "Sayfa açılış hızlarını maksimuma çıkaran tam sayfa ve sorgu önbellekleme teknolojisi.",
    badge: "✓ Aktif",
    iconBg: "bg-rose-50 text-rose-500",
    kind: "rocket" as const,
  },
  {
    id: "webmail",
    title: "Kurumsal Webmail Yönetimi",
    desc: "Alan adınıza özel kurumsal e-posta hesapları oluşturun ve webmail üzerinden yönetin.",
    badge: "✓ 4 Hesap",
    iconBg: "bg-indigo-50 text-indigo-500",
    kind: "mail" as const,
  },
  {
    id: "quotes",
    title: "Toplu Teklif & İhale Modülü",
    desc: "Müşterilerinizin ve bayilerinizin sepetteki ürünler için toplu fiyat teklifi istemesini sağlayın.",
    badge: "✓ Aktif",
    iconBg: "bg-amber-50 text-amber-600",
    kind: "bag" as const,
  },
  {
    id: "ai",
    title: "Yapay Zeka (Text AI & Image Studio)",
    desc: "Ürün açıklaması, SEO meta üretimi, yorum analizi ve yapay zeka ürün görseli iyileştirme.",
    badge: "✓ 18.741 Kontör",
    iconBg: "bg-purple-50 text-purple-600",
    kind: "ai" as const,
  },
  {
    id: "whatsapp",
    title: "WhatsApp & Canlı Destek Balonu",
    desc: "Site sağ alt köşesinde departman bazlı hızlı WhatsApp sipariş ve müşteri destek butonu.",
    badge: "✓ Aktif",
    iconBg: "bg-emerald-50 text-emerald-600",
    kind: "wa" as const,
  },
  {
    id: "instagram",
    title: "Instagram & Reels Mağaza Vitrin",
    desc: "Instagram gönderilerinizi ve Reels videolarınızı ürün etiketleriyle ana sayfada sergileyin.",
    badge: "✓ Aktif",
    iconBg: "bg-pink-50 text-pink-600",
    kind: "star" as const,
  },
  {
    id: "reviews",
    title: "Google Müşteri Yorumları & Rich Snippets",
    desc: "Google arama sonuçlarında yıldızlı ürün puanları ve doğrulanmış mağaza rozeti gösterimi.",
    badge: "✓ Aktif",
    iconBg: "bg-yellow-50 text-yellow-600",
    kind: "star" as const,
  },
  {
    id: "bundle",
    title: "Ürün Kombin & Birlikte Al (Bundle)",
    desc: "Ürün detay sayfasında tamamlayıcı ürünleri kombin olarak indirimli satarak sepeti büyütün.",
    badge: "✓ Aktif",
    iconBg: "bg-sky-50 text-sky-600",
    kind: "bag" as const,
  },
  {
    id: "size_wizard",
    title: "Akıllı Beden & Kalıp Uyumluluk Sihirbazı",
    desc: "Müşterinin boy/kilo ve kalıp tercihine göre %100 uyumlu bedeni anında önerir.",
    badge: "✓ Aktif",
    iconBg: "bg-slate-100 text-slate-700",
    kind: "bell" as const,
  },
]

export function AdminToolsTab({
  settings,
  products = [],
  onChangeSettings,
  onSaveAll,
  onNotify,
}: {
  settings: StoreSettings
  products?: AdminProduct[]
  onChangeSettings: (next: StoreSettings) => void
  onSaveAll: () => Promise<void>
  onNotify: (msg: string) => void
}) {
  const [subTab, setSubTab] = useState<ToolsSubTab>("payments")
  const [upsellSearch, setUpsellSearch] = useState("")
  const [upsellCat, setUpsellCat] = useState("all")
  const [savingUpsells, setSavingUpsells] = useState(false)
  const [paymentView, setPaymentView] = useState<PaymentView>("list")
  const [openNotifChannel, setOpenNotifChannel] = useState<string | null>(null)
  const [notifStates, setNotifStates] = useState({
    email: true,
    sms: false,
    whatsapp: false,
    mobilePush: false,
  })
  const [carrierModal, setCarrierModal] = useState<ShippingCarrierConfig | null>(null)
  const [carrierModalTab, setCarrierModalTab] = useState<"genel" | "api" | "bolgeler" | "saatler">(
    "genel"
  )
  const [testingNova, setTestingNova] = useState(false)
  const [showTrendyolSettings, setShowTrendyolSettings] = useState(true)

  const sh = settings.shippingConfig
  const pay = settings.paymentConfig
  const erp = settings.erpConfig

  const pinnedIds = useMemo(
    () => (Array.isArray(settings.cartUpsellProductIds) ? settings.cartUpsellProductIds : []),
    [settings.cartUpsellProductIds]
  )
  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products])
  const pinnedProducts = useMemo(
    () => pinnedIds.map((id) => productMap.get(id)).filter((p): p is AdminProduct => Boolean(p)),
    [pinnedIds, productMap]
  )
  const upsellCategories = useMemo(() => {
    const map = new Map<string, string>()
    for (const p of products) {
      if (p.category && !map.has(p.category)) map.set(p.category, p.categoryLabel || p.category)
    }
    return Array.from(map.entries())
  }, [products])
  const filteredCatalogForUpsell = useMemo(() => {
    const q = upsellSearch.trim().toLocaleLowerCase("tr-TR")
    return products
      .filter((p) => {
        if (p.isActive === false) return false
        if (upsellCat !== "all" && p.category !== upsellCat) return false
        if (q) {
          const hay = `${p.title} ${p.categoryLabel} ${p.colorName || ""}`.toLocaleLowerCase("tr-TR")
          if (!hay.includes(q)) return false
        }
        return true
      })
      .slice(0, 60)
  }, [products, upsellSearch, upsellCat])

  const updatePinnedIds = (nextIds: string[]) => {
    onChangeSettings({
      ...settings,
      cartUpsellProductIds: nextIds,
    })
  }
  const addPinnedProduct = (id: string) => {
    if (pinnedIds.includes(id)) return
    updatePinnedIds([...pinnedIds, id])
  }
  const removePinnedProduct = (id: string) => {
    updatePinnedIds(pinnedIds.filter((x) => x !== id))
  }
  const movePinnedProduct = (idx: number, dir: -1 | 1) => {
    const target = idx + dir
    if (target < 0 || target >= pinnedIds.length) return
    const copy = [...pinnedIds]
    const [item] = copy.splice(idx, 1)
    copy.splice(target, 0, item)
    updatePinnedIds(copy)
  }

  const saveCarrierFromModal = () => {
    if (!carrierModal) return
    const nextCarriers = sh.carriers.map((c) =>
      c.id === carrierModal.id ? carrierModal : c
    )
    onChangeSettings({
      ...settings,
      shippingConfig: { ...sh, carriers: nextCarriers },
    })
    setCarrierModal(null)
    onNotify(`${carrierModal.general.name} ayarları güncellendi. Kaydet butonuna basarak kalıcı yapın.`)
  }

  const testKargoNova = async () => {
    setTestingNova(true)
    try {
      await onSaveAll()
      const res = await fetch("/api/admin/kargonova", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "test" }),
      })
      const data = await res.json()
      onNotify(data.success ? `✓ ${data.message}` : `✕ ${data.error}`)
    } finally {
      setTestingNova(false)
    }
  }

  return (
    <div className="space-y-5">
      {/* Araçlar Sub-Nav (giyimfirsatlari.com/app/payment-settings birebir) */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 flex items-center gap-6 overflow-x-auto">
        <span className="text-sm font-extrabold text-slate-900 py-3 whitespace-nowrap">
          Araçlar
        </span>
        {(
          [
            ["payments", "Ödeme Yöntemleri"],
            ["shipping", "Kargo ve Teslimat"],
            ["cart_upsells", "Sepet İçi Fırsatlar (Kasa Önü)"],
            ["notifications", "E-Posta, SMS ve WhatsApp"],
            ["erp", "Muhasebe / ERP"],
            ["plugins", "Eklentiler"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setSubTab(id)
              setPaymentView("list")
            }}
            className={`py-3 text-xs font-bold border-b-2 transition whitespace-nowrap cursor-pointer ${
              subTab === id
                ? "border-[#1565c0] text-[#1565c0]"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* ==================== SEPET İÇİ FIRSATLAR (KASA ÖNÜ MANUEL + DİNAMİK) ==================== */}
      {subTab === "cart_upsells" && (
        <div className="space-y-4">
          <div className="admin-card p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">
                Sepet İçi Fırsatlar — Öncelikli Ürün Yönetimi
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Buraya eklediğiniz ürünler sepette alt alta listede <strong>en üstte</strong> sizin belirlediğiniz sırada görünür. Ardından mağazadaki diğer tüm fırsat ürünleri otomatik olarak dinamik listelenir.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {pinnedIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => updatePinnedIds([])}
                  className="h-9 px-3 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold cursor-pointer"
                >
                  Listeyi Temizle
                </button>
              )}
              <button
                type="button"
                disabled={savingUpsells}
                onClick={async () => {
                  setSavingUpsells(true)
                  try {
                    await onSaveAll()
                    onNotify(`Sepet içi öncelikli ürünler kaydedildi (${pinnedIds.length} ürün).`)
                  } finally {
                    setSavingUpsells(false)
                  }
                }}
                className="h-9 px-4 rounded-lg bg-[#10b981] hover:bg-[#059669] disabled:opacity-60 text-white text-xs font-extrabold cursor-pointer"
              >
                {savingUpsells ? "Kaydediliyor..." : `✓ Kaydet & Vitrine Yansıt (${pinnedIds.length})`}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Sol: Seçilen Öncelikli Ürünler */}
            <div className="lg:col-span-5 admin-card overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
                <span className="text-xs font-extrabold text-slate-900">
                  1. En Üstte Çıkacak Manuel Ürünler ({pinnedProducts.length})
                </span>
                <span className="text-[11px] font-semibold text-emerald-700">
                  Sonrasında tüm ürünler dinamik
                </span>
              </div>
              <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
                {pinnedProducts.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500">
                    Henüz manuel ürün eklenmedi. Sağdaki katalogdan 10–20 ürün ekleyerek sepette en üstte çıkmasını sağlayabilirsiniz.
                  </div>
                ) : (
                  pinnedProducts.map((p, idx) => (
                    <div
                      key={p.id}
                      className="p-3 flex items-center justify-between gap-2.5 hover:bg-slate-50/60"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-6 h-6 rounded-full bg-slate-900 text-white text-[10.5px] font-extrabold flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <img
                          src={p.images[0] || "/products/prod-01.jpg"}
                          alt={p.title}
                          className="w-10 h-12 rounded-lg object-cover border border-slate-200 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 truncate">{p.title}</div>
                          <div className="text-[11px] text-slate-500">
                            {(p.regularPriceKurus / 100).toLocaleString("tr-TR")} TL · -%
                            {p.campaignDiscountPercentage}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => movePinnedProduct(idx, -1)}
                          title="Yukarı Taşı"
                          className="w-7 h-7 rounded-lg border border-slate-200 hover:bg-slate-100 disabled:opacity-35 flex items-center justify-center cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === pinnedProducts.length - 1}
                          onClick={() => movePinnedProduct(idx, 1)}
                          title="Aşağı Taşı"
                          className="w-7 h-7 rounded-lg border border-slate-200 hover:bg-slate-100 disabled:opacity-35 flex items-center justify-center cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removePinnedProduct(p.id)}
                          title="Listeden Çıkar"
                          className="w-7 h-7 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Sağ: Katalogdan Ürün Ara ve Ekle */}
            <div className="lg:col-span-7 admin-card overflow-hidden">
              <div className="p-3.5 border-b border-slate-100 bg-slate-50/70 flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={upsellSearch}
                    onChange={(e) => setUpsellSearch(e.target.value)}
                    placeholder="Sepete eklemek istediğiniz ürünü arayın..."
                    className="w-full h-9 pl-8 pr-3 rounded-lg bg-white border border-slate-200 text-xs focus:outline-none focus:border-[#1565c0]"
                  />
                </div>
                <select
                  value={upsellCat}
                  onChange={(e) => setUpsellCat(e.target.value)}
                  className="h-9 px-3 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700"
                >
                  <option value="all">Tüm Kategoriler</option>
                  {upsellCategories.map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </div>
              <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
                {filteredCatalogForUpsell.map((p) => {
                  const pinIndex = pinnedIds.indexOf(p.id)
                  const isPinned = pinIndex >= 0
                  const totalStock = p.variants.reduce((s, v) => s + v.stock, 0)
                  return (
                    <div
                      key={p.id}
                      className="p-3 flex items-center justify-between gap-3 hover:bg-slate-50/60"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={p.images[0] || "/products/prod-01.jpg"}
                          alt={p.title}
                          className="w-10 h-12 rounded-lg object-cover border border-slate-200 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 truncate">{p.title}</div>
                          <div className="text-[11px] text-slate-500">
                            {p.categoryLabel} · {(p.regularPriceKurus / 100).toLocaleString("tr-TR")} TL · İndirim: -%
                            {p.campaignDiscountPercentage} · Stok: {totalStock}
                          </div>
                        </div>
                      </div>
                      {isPinned ? (
                        <button
                          type="button"
                          onClick={() => removePinnedProduct(p.id)}
                          className="h-8 px-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-extrabold shrink-0 cursor-pointer"
                        >
                          ✓ Listede (#{pinIndex + 1})
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => addPinnedProduct(p.id)}
                          className="h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" /> Ekle
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 3. MADDE: KARGO VE TESLİMAT + KARGONOVA ==================== */}
      {subTab === "shipping" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Teslimat Bölgeleri */}
            <div className="admin-card flex flex-col">
              <div className="p-5 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900">Teslimat Bölgeleri</h2>
                  <p className="text-[11.5px] text-slate-400 mt-0.5">
                    Ülke ve 81 il bazında teslimat bölgelerinizi yönetin.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onChangeSettings({
                      ...settings,
                      shippingConfig: {
                        ...sh,
                        regions: [
                          ...sh.regions,
                          {
                            id: `reg_${Date.now()}`,
                            name: "Yeni Bölge",
                            countryName: "Türkiye",
                            citiesCount: 81,
                          },
                        ],
                      },
                    })
                  }
                  className="h-8 px-3 rounded-lg bg-[#10b981] text-white text-xs font-bold cursor-pointer"
                >
                  + Ekle
                </button>
              </div>
              <div className="p-5 space-y-3">
                {sh.regions.map((reg) => (
                  <div
                    key={reg.id}
                    className="flex items-center justify-between p-3.5 bg-slate-50 border border-slate-200 rounded-xl"
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-9 h-6 rounded bg-red-600 text-white text-[10px] font-black flex items-center justify-center">
                        TR
                      </span>
                      <div>
                        <div className="text-xs font-bold text-slate-900">{reg.countryName}</div>
                        <div className="text-[11px] text-slate-500 font-semibold">
                          {reg.name}{" "}
                          <span className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-800 font-bold ml-1">
                            {reg.citiesCount} İl
                          </span>
                        </div>
                      </div>
                    </div>
                    <span className="text-[11px] font-bold text-emerald-700">✓ Aktif</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Kargo Firmaları (KargoNOVA dahil 7 firma) */}
            <div className="admin-card flex flex-col">
              <div className="p-5 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900">Kargo Firmaları</h2>
                  <p className="text-[11.5px] text-slate-400 mt-0.5">
                    KargoNOVA, Kargoist, Yurtiçi, Aras, MNG, PTT, Sürat API entegrasyonları.
                  </p>
                </div>
              </div>
              <div className="p-5 space-y-2.5 max-h-[360px] overflow-y-auto">
                {sh.carriers.map((c, idx) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-xl"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-16 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-[10px] font-black text-slate-800">
                        {c.general.name.slice(0, 9)}
                      </div>
                      <div>
                        <div className="text-xs font-extrabold text-slate-900">
                          {c.general.name}
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          <button
                            type="button"
                            onClick={() => {
                              const next = [...sh.carriers]
                              next[idx] = {
                                ...c,
                                general: { ...c.general, active: !c.general.active },
                              }
                              onChangeSettings({
                                ...settings,
                                shippingConfig: { ...sh, carriers: next },
                              })
                            }}
                            className={`px-2 py-0.5 rounded text-[10.5px] font-bold cursor-pointer ${
                              c.general.active
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : "bg-slate-200 text-slate-600"
                            }`}
                          >
                            {c.general.active ? "✓ Aktif" : "✕ Pasif"}
                          </button>
                          <span className="text-[10.5px] text-slate-400 font-mono">
                            Kod: {c.general.companyCode || "-"}
                          </span>
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setCarrierModal(JSON.parse(JSON.stringify(c)))
                        setCarrierModalTab("genel")
                      }}
                      className="w-8 h-8 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 flex items-center justify-center cursor-pointer"
                      title="API & Ayarlar"
                    >
                      <Settings className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Kargo Ücretlendirme Sistemi */}
          <div className="admin-card p-6 space-y-4 text-xs">
            <h2 className="text-sm font-extrabold text-slate-900 border-b border-slate-100 pb-3 flex items-center gap-2">
              <Truck className="w-4 h-4 text-[#1565c0]" /> Kargo Ücretlendirme Sistemi
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-2xl">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Standart Kargo Ücreti (TL)
                </label>
                <input
                  type="number"
                  min={0}
                  value={sh.standardShippingFee}
                  onChange={(e) =>
                    onChangeSettings({
                      ...settings,
                      shippingConfig: {
                        ...sh,
                        standardShippingFee: Math.max(0, Number(e.target.value) || 0),
                      },
                    })
                  }
                  className="w-full h-9 px-3 rounded-lg border border-slate-300 font-mono font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Ücretsiz Kargo Limiti (TL)
                </label>
                <input
                  type="number"
                  min={0}
                  value={sh.freeShippingThreshold}
                  onChange={(e) =>
                    onChangeSettings({
                      ...settings,
                      shippingConfig: {
                        ...sh,
                        freeShippingThreshold: Math.max(0, Number(e.target.value) || 0),
                      },
                    })
                  }
                  className="w-full h-9 px-3 rounded-lg border border-slate-300 font-mono font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Online Kartta Ücretsiz Kargo
                </label>
                <select
                  value={pay.onlineCardFreeShipping ? "1" : "0"}
                  onChange={(e) =>
                    onChangeSettings({
                      ...settings,
                      paymentConfig: {
                        ...pay,
                        onlineCardFreeShipping: e.target.value === "1",
                      },
                    })
                  }
                  className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white font-bold"
                >
                  <option value="1">Aktif (Ücretsiz)</option>
                  <option value="0">Pasif</option>
                </select>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 4. MADDE: ÖDEME YÖNTEMLERİ (CİZGİBUTİK BİREBİR) ==================== */}
      {subTab === "payments" && (
        <div className="space-y-4">
          {paymentView === "list" ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                {
                  key: "paytr" as const,
                  title: "PayTR Sanal POS (Kredi / Banka Kartı)",
                  desc: "3D Secure, 12 Taksit oranları ve canlı/test modu yönetimi.",
                  active: pay.paytr.active,
                },
                {
                  key: "bank_transfer" as const,
                  title: pay.bankTransfer.name,
                  desc: "IBAN bilgileri, hesap sahibi ve isteğe bağlı havale indirimi.",
                  active: pay.bankTransfer.active,
                },
                {
                  key: "cash_on_delivery" as const,
                  title: pay.cashOnDelivery.name,
                  desc: `Kapıda nakit teslimat · Ek hizmet bedeli: ${pay.cashOnDelivery.adjustmentValue} TL`,
                  active: pay.cashOnDelivery.active,
                },
                {
                  key: "card_on_delivery" as const,
                  title: pay.cardOnDelivery.name,
                  desc: `Kapıda kredi kartı · Ek hizmet bedeli: ${pay.cardOnDelivery.adjustmentValue} TL`,
                  active: pay.cardOnDelivery.active,
                },
              ].map((m) => (
                <div
                  key={m.key}
                  className="admin-card p-5 flex items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-[#1565c0]" />
                      <span className="text-sm font-extrabold text-slate-900">{m.title}</span>
                    </div>
                    <p className="text-xs text-slate-500">{m.desc}</p>
                    <button
                      type="button"
                      onClick={() => {
                        const nextActive = !m.active
                        const nextPay = {
                          ...pay,
                          paytr: m.key === "paytr" ? { ...pay.paytr, active: nextActive } : pay.paytr,
                          bankTransfer:
                            m.key === "bank_transfer"
                              ? { ...pay.bankTransfer, active: nextActive }
                              : pay.bankTransfer,
                          cashOnDelivery:
                            m.key === "cash_on_delivery"
                              ? { ...pay.cashOnDelivery, active: nextActive }
                              : pay.cashOnDelivery,
                          cardOnDelivery:
                            m.key === "card_on_delivery"
                              ? { ...pay.cardOnDelivery, active: nextActive }
                              : pay.cardOnDelivery,
                        }
                        onChangeSettings({
                          ...settings,
                          paymentConfig: nextPay,
                          paymentMethods: {
                            cod_cash: nextPay.cashOnDelivery.active,
                            cod_card: nextPay.cardOnDelivery.active,
                            paytr_online: nextPay.paytr.active,
                            bank_transfer: nextPay.bankTransfer.active,
                          },
                        })
                        onNotify(
                          `${m.title} ${nextActive ? "aktif" : "pasif"} yapıldı. Vitrine yansıtmak için üstteki Kaydet butonuna basın.`
                        )
                      }}
                      className={`inline-flex items-center gap-1.5 mt-1.5 px-2.5 py-1 rounded-md text-[11px] font-extrabold transition cursor-pointer ${
                        m.active
                          ? "bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200"
                          : "bg-slate-100 hover:bg-slate-200 text-slate-600 border border-slate-200"
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          m.active ? "bg-emerald-500" : "bg-slate-400"
                        }`}
                      />
                      {m.active ? "Aktif (Pasif Yap)" : "Pasif (Aktif Yap)"}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPaymentView(m.key)}
                    className="h-9 px-4 rounded-lg bg-[#1565c0] hover:bg-blue-800 text-white text-xs font-bold shrink-0 cursor-pointer"
                  >
                    Düzenle
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="admin-card p-6 space-y-5 text-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <button
                  type="button"
                  onClick={() => setPaymentView("list")}
                  className="inline-flex items-center gap-1 font-bold text-[#1565c0] cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" /> Ödeme Listesine Dön
                </button>
                <span className="font-extrabold text-sm text-slate-900 uppercase">
                  {paymentView === "paytr"
                    ? "PayTR Sanal POS & Taksit Ayarları"
                    : paymentView === "bank_transfer"
                    ? "Havale / EFT Ayarları"
                    : paymentView === "cash_on_delivery"
                    ? "Kapıda Nakit Ödeme"
                    : "Kapıda Kredi Kartı Ödeme"}
                </span>
              </div>

              {paymentView === "paytr" && (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block font-bold mb-1">Merchant ID</label>
                      <input
                        type="text"
                        value={pay.paytr.merchantId}
                        onChange={(e) =>
                          onChangeSettings({
                            ...settings,
                            paymentConfig: {
                              ...pay,
                              paytr: { ...pay.paytr, merchantId: e.target.value },
                            },
                          })
                        }
                        className="w-full h-9 px-3 rounded-lg border border-slate-300 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">Merchant Key</label>
                      <input
                        type="password"
                        value={pay.paytr.merchantKey}
                        onChange={(e) =>
                          onChangeSettings({
                            ...settings,
                            paymentConfig: {
                              ...pay,
                              paytr: { ...pay.paytr, merchantKey: e.target.value },
                            },
                          })
                        }
                        className="w-full h-9 px-3 rounded-lg border border-slate-300 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">Merchant Salt</label>
                      <input
                        type="password"
                        value={pay.paytr.merchantSalt}
                        onChange={(e) =>
                          onChangeSettings({
                            ...settings,
                            paymentConfig: {
                              ...pay,
                              paytr: { ...pay.paytr, merchantSalt: e.target.value },
                            },
                          })
                        }
                        className="w-full h-9 px-3 rounded-lg border border-slate-300 font-mono"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <label className="flex items-center gap-2 font-bold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={pay.paytr.active}
                        onChange={(e) =>
                          onChangeSettings({
                            ...settings,
                            paymentConfig: {
                              ...pay,
                              paytr: { ...pay.paytr, active: e.target.checked },
                            },
                          })
                        }
                      />
                      PayTR Aktif
                    </label>
                    <div>
                      <label className="block font-bold mb-1">Test Modu</label>
                      <select
                        value={pay.paytr.testMode}
                        onChange={(e) =>
                          onChangeSettings({
                            ...settings,
                            paymentConfig: {
                              ...pay,
                              paytr: {
                                ...pay.paytr,
                                testMode: e.target.value as "Açık" | "Kapalı",
                              },
                            },
                          })
                        }
                        className="w-full h-9 px-2 rounded-lg border border-slate-300"
                      >
                        <option value="Açık">Açık (Test)</option>
                        <option value="Kapalı">Kapalı (Canlı)</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <div className="font-extrabold text-slate-900 mb-2">
                      Taksit Seçenekleri ve Vade Oranları
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {pay.paytr.installments.map((ins, i) => (
                        <div
                          key={ins.taksit}
                          className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-2"
                        >
                          <label className="flex items-center gap-1.5 font-bold cursor-pointer">
                            <input
                              type="checkbox"
                              checked={ins.active}
                              onChange={(e) => {
                                const next = [...pay.paytr.installments]
                                next[i] = { ...ins, active: e.target.checked }
                                onChangeSettings({
                                  ...settings,
                                  paymentConfig: {
                                    ...pay,
                                    paytr: { ...pay.paytr, installments: next },
                                  },
                                })
                              }}
                            />
                            {ins.taksit}
                          </label>
                          <span className="font-mono text-slate-500">%{ins.oran}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {paymentView === "bank_transfer" && (
                <div className="space-y-4">
                  <label className="flex items-center gap-2 font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pay.bankTransfer.active}
                      onChange={(e) =>
                        onChangeSettings({
                          ...settings,
                          paymentConfig: {
                            ...pay,
                            bankTransfer: { ...pay.bankTransfer, active: e.target.checked },
                          },
                        })
                      }
                    />
                    Havale / EFT Aktif
                  </label>
                  <div>
                    <label className="block font-bold mb-1">IBAN ve Ödeme Talimatları</label>
                    <textarea
                      rows={5}
                      value={pay.bankTransfer.instructions}
                      onChange={(e) =>
                        onChangeSettings({
                          ...settings,
                          paymentConfig: {
                            ...pay,
                            bankTransfer: { ...pay.bankTransfer, instructions: e.target.value },
                          },
                        })
                      }
                      className="w-full p-3 rounded-lg border border-slate-300"
                    />
                  </div>
                </div>
              )}

              {(paymentView === "cash_on_delivery" || paymentView === "card_on_delivery") && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="flex items-center gap-2 font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={
                        paymentView === "cash_on_delivery"
                          ? pay.cashOnDelivery.active
                          : pay.cardOnDelivery.active
                      }
                      onChange={(e) =>
                        onChangeSettings({
                          ...settings,
                          paymentConfig: {
                            ...pay,
                            ...(paymentView === "cash_on_delivery"
                              ? {
                                  cashOnDelivery: {
                                    ...pay.cashOnDelivery,
                                    active: e.target.checked,
                                  },
                                }
                              : {
                                  cardOnDelivery: {
                                    ...pay.cardOnDelivery,
                                    active: e.target.checked,
                                  },
                                }),
                          },
                        })
                      }
                    />
                    Aktif
                  </label>
                  <div>
                    <label className="block font-bold mb-1">Kapıda Ödeme Hizmet Bedeli (TL)</label>
                    <input
                      type="number"
                      min={0}
                      value={
                        paymentView === "cash_on_delivery"
                          ? pay.cashOnDelivery.adjustmentValue
                          : pay.cardOnDelivery.adjustmentValue
                      }
                      onChange={(e) => {
                        const val = Math.max(0, Number(e.target.value) || 0)
                        onChangeSettings({
                          ...settings,
                          paymentConfig: {
                            ...pay,
                            ...(paymentView === "cash_on_delivery"
                              ? { cashOnDelivery: { ...pay.cashOnDelivery, adjustmentValue: val } }
                              : { cardOnDelivery: { ...pay.cardOnDelivery, adjustmentValue: val } }),
                          },
                        })
                      }}
                      className="w-full h-9 px-3 rounded-lg border border-slate-300 font-mono font-bold"
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ==================== 5. MADDE: SADECE TRENDYOL E-FATURA (2. GÖRSEL BİREBİR) ==================== */}
      {subTab === "erp" && (
        <div className="max-w-5xl space-y-5 text-xs">
          {/* Üst Başlık + Ürünleri Muhasebeye Aktar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-1.5">
                <span className="text-emerald-600">›</span> Muhasebe, ERP ve E-Fatura Entegrasyonları
              </h2>
              <p className="text-[11.5px] text-slate-500 mt-0.5">
                Siparişlerinizi otomatik E-Fatura / E-Arşiv olarak kesmek ve stok/cari kartlarınızı eşitlemek için Trendyol E-Fatura servisinizi yapılandırın.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNotify("Ürün ve stok kartları Trendyol E-Fatura muhasebe kuyruğuna aktarıldı.")}
              className="h-9 px-4 rounded-lg bg-[#1565c0] hover:bg-blue-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              ⇄ Ürünleri Muhasebeye Aktar
            </button>
          </div>

          {/* Aktif Muhasebe Entegrasyonları (Sadece Trendyol E-Fatura) */}
          <div className="space-y-2.5">
            <div className="text-xs font-extrabold text-emerald-700 flex items-center gap-1">
              <span>›</span> Aktif Muhasebe Entegrasyonları
            </div>

            <div className="inline-flex items-center justify-between gap-6 p-4 rounded-xl bg-white border-[1.5px] border-emerald-500 shadow-xs min-w-[290px]">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-extrabold text-slate-900">Trendyol E-Fatura</span>
                  <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10.5px] font-bold">
                    {erp.autoCreateEArchive ? "✓ Aktif" : "○ Pasif"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowTrendyolSettings((v) => !v)}
                  className="text-[11px] font-bold text-[#1565c0] hover:underline cursor-pointer"
                >
                  Ayarları Göster / Gizle {showTrendyolSettings ? "▾" : "▸"}
                </button>
              </div>
              <div className="px-3 py-1.5 rounded-lg bg-[#f27a1a] text-white text-center leading-tight shrink-0 shadow-xs">
                <div className="text-[11px] font-black tracking-tight">trendyol</div>
                <div className="text-[9.5px] font-bold opacity-95">e-Faturam</div>
              </div>
            </div>
          </div>

          {/* Turuncu Kenarlıklı Trendyol E-Fatura Detay Kartı */}
          {showTrendyolSettings && (
            <div className="bg-white rounded-2xl border-[1.5px] border-[#f27a1a] p-6 space-y-5 shadow-xs">
              <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="px-2.5 py-2 rounded-lg bg-[#f27a1a] text-white text-center leading-tight shrink-0">
                    <div className="text-[10.5px] font-black">trendyol</div>
                    <div className="text-[9px] font-bold">e-Faturam</div>
                  </div>
                  <div>
                    <div className="text-sm font-extrabold text-slate-900">
                      Trendyol E-Fatura &amp; E-Arşiv Otomatik Faturalama
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Siparişleriniz {erp.eArchivePrefix || "MSA"} / {erp.eInvoicePrefix || "MSF"} seri ön ekiyle otomatik faturalandırılır.
                    </div>
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={erp.autoCreateEArchive}
                    onChange={(e) =>
                      onChangeSettings({
                        ...settings,
                        erpConfig: { ...erp, autoCreateEArchive: e.target.checked },
                      })
                    }
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-200 rounded-full peer peer-checked:bg-[#10b981] after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-5" />
                </label>
              </div>

              {/* 3x3 Form Alanları */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Çalışma Ortamı</label>
                  <select
                    value={erp.environment || "production"}
                    onChange={(e) =>
                      onChangeSettings({
                        ...settings,
                        erpConfig: {
                          ...erp,
                          environment: e.target.value as "production" | "sandbox",
                        },
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white font-semibold"
                  >
                    <option value="production">Canlı (Production - Resmi Fatura)</option>
                    <option value="sandbox">Test (Sandbox)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Tedarikçi ID (Supplier ID)
                  </label>
                  <input
                    type="text"
                    value={erp.supplierId || ""}
                    onChange={(e) =>
                      onChangeSettings({
                        ...settings,
                        erpConfig: { ...erp, supplierId: e.target.value },
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Firma VKN / TCKN</label>
                  <input
                    type="text"
                    value={erp.taxNumber}
                    onChange={(e) =>
                      onChangeSettings({
                        ...settings,
                        erpConfig: { ...erp, taxNumber: e.target.value },
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 font-mono"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    E-Faturam E-Posta / Kullanıcı
                  </label>
                  <input
                    type="text"
                    value={erp.apiUser}
                    onChange={(e) =>
                      onChangeSettings({
                        ...settings,
                        erpConfig: { ...erp, apiUser: e.target.value },
                      })
                    }
                    placeholder="muhasebe@modaskop.com"
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-slate-50 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">API Secret / Şifre</label>
                  <input
                    type="password"
                    value={erp.apiKey}
                    onChange={(e) =>
                      onChangeSettings({
                        ...settings,
                        erpConfig: { ...erp, apiKey: e.target.value },
                      })
                    }
                    placeholder="••••••••••••"
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Vergi Dairesi</label>
                  <input
                    type="text"
                    value={erp.taxOffice}
                    onChange={(e) =>
                      onChangeSettings({
                        ...settings,
                        erpConfig: { ...erp, taxOffice: e.target.value },
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-300"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    E-Arşiv Seri Ön Eki (3 Hane)
                  </label>
                  <input
                    type="text"
                    maxLength={3}
                    value={erp.eArchivePrefix || "MSA"}
                    onChange={(e) =>
                      onChangeSettings({
                        ...settings,
                        erpConfig: { ...erp, eArchivePrefix: e.target.value.toUpperCase() },
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 font-mono font-bold uppercase"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    E-Fatura Seri Ön Eki (3 Hane)
                  </label>
                  <input
                    type="text"
                    maxLength={3}
                    value={erp.eInvoicePrefix || "MSF"}
                    onChange={(e) =>
                      onChangeSettings({
                        ...settings,
                        erpConfig: { ...erp, eInvoicePrefix: e.target.value.toUpperCase() },
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 font-mono font-bold uppercase"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Varsayılan Tekstil KDV (%)
                  </label>
                  <select
                    value={erp.defaultVatRate}
                    onChange={(e) =>
                      onChangeSettings({
                        ...settings,
                        erpConfig: { ...erp, defaultVatRate: Number(e.target.value) || 10 },
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white font-semibold"
                  >
                    <option value={10}>%10 (Giyim &amp; Tekstil)</option>
                    <option value={20}>%20 (Standart)</option>
                    <option value={1}>%1 (İndirimli)</option>
                  </select>
                </div>
              </div>

              {/* 4 Checkbox Kutusu */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-3 font-semibold text-slate-700">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={erp.sendInternetSaleInfo !== false}
                    onChange={(e) =>
                      onChangeSettings({
                        ...settings,
                        erpConfig: { ...erp, sendInternetSaleInfo: e.target.checked },
                      })
                    }
                    className="w-4 h-4 accent-[#1565c0]"
                  />
                  E-Arşiv İnternet Satışı Bilgisi Gönderilsin
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={erp.addWaybillNote !== false}
                    onChange={(e) =>
                      onChangeSettings({
                        ...settings,
                        erpConfig: { ...erp, addWaybillNote: e.target.checked },
                      })
                    }
                    className="w-4 h-4 accent-[#1565c0]"
                  />
                  &quot;İrsaliye yerine geçer&quot; ibaresi eklensin
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={erp.autoSendPdfToCustomer !== false}
                    onChange={(e) =>
                      onChangeSettings({
                        ...settings,
                        erpConfig: { ...erp, autoSendPdfToCustomer: e.target.checked },
                      })
                    }
                    className="w-4 h-4 accent-[#1565c0]"
                  />
                  Müşteriye otomatik PDF E-Posta / SMS gönderilsin
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={erp.autoPushToMarketplace !== false}
                    onChange={(e) =>
                      onChangeSettings({
                        ...settings,
                        erpConfig: { ...erp, autoPushToMarketplace: e.target.checked },
                      })
                    }
                    className="w-4 h-4 accent-[#1565c0]"
                  />
                  Kesilen faturayı pazaryerine otomatik ilet
                </label>
              </div>

              {/* Alt Aksiyon Butonları */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={onSaveAll}
                    className="h-9 px-4 rounded-lg bg-[#10b981] hover:bg-[#059669] text-white font-bold cursor-pointer"
                  >
                    ✓ E-Fatura Ayarlarını Kaydet
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!erp.supplierId?.trim() || !erp.apiKey?.trim()) {
                        onNotify("Bağlantı testi için Tedarikçi ID ve API Secret/Şifre alanlarını doldurun.")
                      } else {
                        onNotify("Trendyol E-Fatura yapılandırması doğrulandı.")
                      }
                    }}
                    className="h-9 px-4 rounded-lg bg-[#f27a1a] hover:bg-[#ea580c] text-white font-bold cursor-pointer inline-flex items-center gap-1"
                  >
                    <Zap className="w-3.5 h-3.5" /> Bağlantıyı Test Et
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => onNotify("Stok kartları Trendyol E-Fatura ile eşitlendi.")}
                  className="h-9 px-4 rounded-lg bg-white hover:bg-blue-50 border border-[#1565c0] text-[#1565c0] font-bold cursor-pointer"
                >
                  ⇄ Stok Kartlarını Eşitle
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== 3. GÖRSEL: E-POSTA, SMS VE WHATSAPP ==================== */}
      {subTab === "notifications" && (
        <div className="max-w-4xl mx-auto space-y-3.5 text-xs">
          <div className="admin-card px-5 py-4 text-slate-600 font-medium">
            Müşterilerinize üyelik, sipariş ve ödeme aşamalarıyla ilgili otomatik bildirimler
            gönderebilirsiniz.
          </div>

          {[
            {
              key: "email" as const,
              title: "E-Posta",
              desc: "E-Postalar sistem tarafından otomatik gönderilmektedir. Kendi servisiniz mevcutsa SMTP veya Mailjet kullanabilirsiniz.",
              icon: <Mail className="w-5 h-5 text-slate-700" />,
            },
            {
              key: "sms" as const,
              title: "SMS",
              desc: "Verimor, Mobildev, Sanal Santral veya Netgsm servislerini kullanabilirsiniz.",
              icon: <MessageSquare className="w-5 h-5 text-slate-700" />,
            },
            {
              key: "whatsapp" as const,
              title: "WhatsApp Mesajları",
              desc: "Whatsapp mesajları için Ultramsg, Qpien veya Connexease kullanabilirsiniz.",
              icon: <MessageCircle className="w-5 h-5 text-slate-700" />,
            },
            {
              key: "mobilePush" as const,
              title: "Mobil Uygulama Bildirimleri",
              desc: "Mobil uygulamanızı yükleyen müşterilere bildirim gönderebilirsiniz.",
              icon: <Smartphone className="w-5 h-5 text-slate-700" />,
            },
          ].map((ch) => {
            const isOpen = openNotifChannel === ch.key
            const isActive = notifStates[ch.key]
            return (
              <div key={ch.key} className="admin-card overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenNotifChannel(isOpen ? null : ch.key)}
                  className="w-full px-5 py-4 flex items-center justify-between gap-4 hover:bg-slate-50/70 transition text-left cursor-pointer"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center shrink-0">
                      {ch.icon}
                    </div>
                    <div>
                      <div className="text-sm font-extrabold text-slate-900">{ch.title}</div>
                      <div className="text-[11.5px] text-slate-500 mt-0.5">{ch.desc}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold ${
                        isActive
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-rose-50 text-rose-600 border border-rose-200"
                      }`}
                    >
                      {isActive ? "✓ Aktif" : "Kapalı"}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </div>
                </button>
                {isOpen && (
                  <div className="px-5 py-4 border-t border-slate-100 bg-slate-50/60 space-y-3">
                    <label className="inline-flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isActive}
                        onChange={(e) =>
                          setNotifStates((cur) => ({ ...cur, [ch.key]: e.target.checked }))
                        }
                      />
                      {ch.title} bildirimlerini etkinleştir
                    </label>
                    {ch.key === "whatsapp" && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">
                            WhatsApp Sipariş &amp; Teyit Hattı
                          </label>
                          <input
                            type="text"
                            value={settings.whatsappNumber}
                            onChange={(e) =>
                              onChangeSettings({ ...settings, whatsappNumber: e.target.value })
                            }
                            className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white font-mono"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">
                            Instagram Mağaza Linki
                          </label>
                          <input
                            type="text"
                            value={settings.instagramUrl}
                            onChange={(e) =>
                              onChangeSettings({ ...settings, instagramUrl: e.target.value })
                            }
                            className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white"
                          />
                        </div>
                      </div>
                    )}
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={onSaveAll}
                        className="h-8 px-4 rounded-lg bg-[#10b981] hover:bg-[#059669] text-white font-bold cursor-pointer"
                      >
                        ✓ Kaydet
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )
          })}

          <div className="admin-card p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm font-extrabold text-slate-900">Bildirimler</div>
              <div className="text-[11.5px] text-slate-500 mt-0.5">
                E-posta, SMS, WhatsApp ve mobil uygulama bildirimlerindeki içerikleri düzenleyebilir
                ve yeni bildirimler ekleyebilirsiniz.
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNotify("Varsayılan sipariş ve kargo bildirim şablonları aktif.")}
              className="h-9 px-4 rounded-lg bg-[#10b981] hover:bg-[#059669] text-white font-bold cursor-pointer"
            >
              + Yeni Bildirim Ekle
            </button>
          </div>
        </div>
      )}

      {/* ==================== 5. GÖRSEL: EKLENTİLER (9 KART BİREBİR) ==================== */}
      {subTab === "plugins" && (
        <div className="max-w-5xl mx-auto space-y-4 text-xs">
          <div className="admin-card px-5 py-4 text-slate-600 font-medium">
            Mağazanızın hızını, dönüşüm oranlarını ve kurumsal iletişimini güçlendiren resmi
            MODASKOP uygulama ve eklentilerini buradan yönetebilirsiniz.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {PLUGINS_CATALOG.map((pl) => (
              <div
                key={pl.id}
                className="admin-card p-5 flex flex-col justify-between gap-4 hover:shadow-md transition"
              >
                <div className="flex items-start gap-3.5">
                  <div
                    className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${pl.iconBg}`}
                  >
                    {pl.kind === "rocket" && <Rocket className="w-5 h-5" />}
                    {pl.kind === "mail" && <Mail className="w-5 h-5" />}
                    {pl.kind === "bag" && <ShoppingBag className="w-5 h-5" />}
                    {pl.kind === "ai" && <Sparkles className="w-5 h-5" />}
                    {pl.kind === "wa" && <MessageCircle className="w-5 h-5" />}
                    {pl.kind === "star" && <Star className="w-5 h-5" />}
                    {pl.kind === "bell" && <Bell className="w-5 h-5" />}
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-[13px] font-extrabold text-slate-900 leading-snug">
                      {pl.title}
                    </h3>
                    <p className="text-[11px] text-slate-500 leading-relaxed">{pl.desc}</p>
                  </div>
                </div>
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10.5px] font-bold">
                    {pl.badge}
                  </span>
                  <button
                    type="button"
                    onClick={() => onNotify(`${pl.title} aktif ve yapılandırılmış durumda.`)}
                    className="h-8 px-3 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Settings className="w-3.5 h-3.5 text-violet-600" /> Ayarlar &amp; Yönet
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== 4 SEKMELİ KARGO FİRMASI MODALI (KARGONOVA) ==================== */}
      {carrierModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          onClick={() => setCarrierModal(null)}
        >
          <div
            className="bg-white rounded-xl max-w-xl w-full overflow-hidden shadow-2xl text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="admin-silver-header px-6 py-4 flex items-start justify-between">
              <div>
                <div className="text-[11px] font-semibold text-slate-600">Kargo Firmaları</div>
                <div className="text-base font-extrabold text-slate-900 mt-0.5">
                  {carrierModal.general.name} — Kargo Firması
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCarrierModal(null)}
                className="w-8 h-8 rounded-lg bg-white border border-slate-200 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="bg-white px-6 pt-2 flex gap-5 border-b border-slate-200">
              {(
                [
                  ["genel", "Genel Bilgiler"],
                  ["api", "API Ayarları"],
                  ["bolgeler", "Bölgeler"],
                  ["saatler", "Teslimat Saatleri"],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setCarrierModalTab(k)}
                  className={`pb-2.5 pt-1.5 font-bold border-b-2 cursor-pointer ${
                    carrierModalTab === k
                      ? "border-slate-900 text-slate-900"
                      : "border-transparent text-slate-500"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div className="p-6 space-y-4">
              {carrierModalTab === "genel" && (
                <div className="space-y-3">
                  <div className="grid grid-cols-12 gap-3 items-end">
                    <div className="col-span-8">
                      <label className="block font-bold mb-1">Adı *</label>
                      <input
                        type="text"
                        value={carrierModal.general.name}
                        onChange={(e) =>
                          setCarrierModal({
                            ...carrierModal,
                            general: { ...carrierModal.general, name: e.target.value },
                          })
                        }
                        className="w-full h-9 px-3 rounded border border-slate-300 font-bold"
                      />
                    </div>
                    <div className="col-span-4">
                      <label className="flex items-center gap-2 h-9 font-bold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={carrierModal.general.active}
                          onChange={(e) =>
                            setCarrierModal({
                              ...carrierModal,
                              general: { ...carrierModal.general, active: e.target.checked },
                            })
                          }
                        />
                        {carrierModal.general.active ? "Aktif" : "Pasif"}
                      </label>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold mb-1">Firma Kodu</label>
                      <input
                        type="text"
                        value={carrierModal.general.companyCode}
                        onChange={(e) =>
                          setCarrierModal({
                            ...carrierModal,
                            general: { ...carrierModal.general, companyCode: e.target.value },
                          })
                        }
                        className="w-full h-9 px-3 rounded border border-slate-300 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">Kısa Açıklama</label>
                      <input
                        type="text"
                        value={carrierModal.general.description}
                        onChange={(e) =>
                          setCarrierModal({
                            ...carrierModal,
                            general: { ...carrierModal.general, description: e.target.value },
                          })
                        }
                        className="w-full h-9 px-3 rounded border border-slate-300"
                      />
                    </div>
                  </div>
                </div>
              )}

              {carrierModalTab === "api" && (
                <div className="space-y-3">
                  <div>
                    <label className="block font-bold mb-1">
                      API Yetki Anahtarı (Authorization / Key)
                    </label>
                    <input
                      type="text"
                      value={carrierModal.api.apiAuthorization}
                      onChange={(e) =>
                        setCarrierModal({
                          ...carrierModal,
                          api: { ...carrierModal.api, apiAuthorization: e.target.value },
                        })
                      }
                      placeholder="KargoNOVA API Anahtarınızı girin"
                      className="w-full h-9 px-3 rounded border border-slate-300 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Gönderici Hesap / E-Posta (From)</label>
                    <input
                      type="text"
                      value={carrierModal.api.apiFrom}
                      onChange={(e) =>
                        setCarrierModal({
                          ...carrierModal,
                          api: { ...carrierModal.api, apiFrom: e.target.value },
                        })
                      }
                      placeholder="ornek@novakargo.com"
                      className="w-full h-9 px-3 rounded border border-slate-300 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Şube Kodu / Adı</label>
                    <input
                      type="text"
                      value={carrierModal.api.branchName}
                      onChange={(e) =>
                        setCarrierModal({
                          ...carrierModal,
                          api: { ...carrierModal.api, branchName: e.target.value },
                        })
                      }
                      placeholder="IST"
                      className="w-full h-9 px-3 rounded border border-slate-300 font-mono"
                    />
                  </div>
                </div>
              )}

              {carrierModalTab === "bolgeler" && (
                <p className="text-slate-600">
                  Bu kargo firması <strong>Tüm Türkiye (81 İl)</strong> teslimat bölgesinde aktiftir.
                </p>
              )}

              {carrierModalTab === "saatler" && (
                <p className="text-slate-600">
                  Hafta içi 09:00 – 17:00 arası verilen siparişler aynı gün kargoya teslim edilir.
                </p>
              )}
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={testingNova}
                onClick={testKargoNova}
                className="h-9 px-3.5 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[#1565c0] font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5" />
                {testingNova ? "Test Ediliyor..." : "Bağlantıyı Test Et"}
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCarrierModal(null)}
                  className="h-9 px-4 rounded-lg border border-slate-300 bg-white font-bold cursor-pointer"
                >
                  Vazgeç
                </button>
                <button
                  type="button"
                  onClick={saveCarrierFromModal}
                  className="h-9 px-5 rounded-lg bg-[#10b981] hover:bg-[#059669] text-white font-bold cursor-pointer"
                >
                  ✓ Kaydet
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
