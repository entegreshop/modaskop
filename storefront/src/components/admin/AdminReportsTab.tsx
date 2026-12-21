"use client"

import React, { useMemo, useState } from "react"
import { Calendar, FileSpreadsheet } from "lucide-react"
import { formatTRY } from "@/lib/format"
import type { ModaskopDbState } from "@/lib/server-db"

type ReportSubTab = "satis" | "urun" | "musteri" | "pazaryeri" | "trafik"
type RangeKey =
  | "today"
  | "yesterday"
  | "this_week"
  | "last_week"
  | "this_month"
  | "last_month"
  | "last_30"
  | "this_year"
  | "all"

const REPORT_TABS: Array<{ id: ReportSubTab; label: string }> = [
  { id: "satis", label: "Genel Satış & Ciro Raporları" },
  { id: "urun", label: "Ürün, Kategori & Stok Raporları" },
  { id: "musteri", label: "Müşteri, Üye & Şehir Raporları" },
  { id: "pazaryeri", label: "Pazaryeri & Kupon Raporları" },
  { id: "trafik", label: "Ziyaretçi, Trafik & Dönüşüm Hunisi" },
]

const RANGE_OPTIONS: Array<{ id: RangeKey; label: string }> = [
  { id: "today", label: "Bugün" },
  { id: "yesterday", label: "Dün" },
  { id: "this_week", label: "Bu Hafta" },
  { id: "last_week", label: "Geçen Hafta" },
  { id: "this_month", label: "Bu Ay" },
  { id: "last_month", label: "Geçen Ay" },
  { id: "last_30", label: "Son 30 Gün" },
  { id: "this_year", label: "Bu Yıl" },
  { id: "all", label: "Tüm Zamanlar" },
]

function isWithinRange(iso: string, range: RangeKey): boolean {
  if (range === "all") return true
  const t = new Date(iso).getTime()
  if (!Number.isFinite(t)) return false
  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const dayMs = 24 * 60 * 60 * 1000
  if (range === "today") return t >= startOfToday
  if (range === "yesterday") return t >= startOfToday - dayMs && t < startOfToday
  if (range === "this_week") {
    const dow = (now.getDay() + 6) % 7
    return t >= startOfToday - dow * dayMs
  }
  if (range === "last_week") {
    const dow = (now.getDay() + 6) % 7
    const thisWeekStart = startOfToday - dow * dayMs
    return t >= thisWeekStart - 7 * dayMs && t < thisWeekStart
  }
  if (range === "this_month") {
    return t >= new Date(now.getFullYear(), now.getMonth(), 1).getTime()
  }
  if (range === "last_month") {
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime()
    const end = new Date(now.getFullYear(), now.getMonth(), 1).getTime()
    return t >= start && t < end
  }
  if (range === "last_30") return t >= now.getTime() - 30 * dayMs
  if (range === "this_year") return t >= new Date(now.getFullYear(), 0, 1).getTime()
  return true
}

function fmtDateShort(d: Date): string {
  return `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(
    2,
    "0"
  )}.${d.getFullYear()}`
}

export function AdminReportsTab({
  state,
  onNotify,
}: {
  state: ModaskopDbState
  onNotify: (msg: string) => void
}) {
  const [subTab, setSubTab] = useState<ReportSubTab>("satis")
  const [range, setRange] = useState<RangeKey>("all")

  const filteredOrders = useMemo(
    () => state.orders.filter((o) => isWithinRange(o.createdAt, range)),
    [state.orders, range]
  )

  const filteredEvents = useMemo(
    () => state.events.filter((e) => isWithinRange(e.createdAt, range)),
    [state.events, range]
  )

  const metrics = useMemo(() => {
    const valid = filteredOrders.filter(
      (o) => o.status !== "cancelled" && o.status !== "returned"
    )
    const cancelledOrReturned = filteredOrders.filter(
      (o) => o.status === "cancelled" || o.status === "returned"
    )
    const grossKurus = filteredOrders.reduce((s, o) => s + o.pricing.grandTotalKurus, 0)
    const netKurus = valid.reduce((s, o) => s + o.pricing.grandTotalKurus, 0)
    const cancelKurus = cancelledOrReturned.reduce((s, o) => s + o.pricing.grandTotalKurus, 0)
    const totalItems = valid.reduce(
      (s, o) => s + o.items.reduce((acc, it) => acc + it.quantity, 0),
      0
    )
    const avgBasketKurus = valid.length > 0 ? Math.round(netKurus / valid.length) : 0
    const avgItemsPerOrder = valid.length > 0 ? (totalItems / valid.length).toFixed(1) : "0,0"
    const cancelRate =
      filteredOrders.length > 0
        ? ((cancelledOrReturned.length / filteredOrders.length) * 100).toFixed(1)
        : "0,0"

    // Payment distribution
    const payGroups = [
      {
        label: "Kredi Kartı (PayTR Sanal POS)",
        orders: valid.filter((o) => o.paymentMethod === "paytr_online"),
      },
      {
        label: "Kapıda Kredi Kartı / Nakit Ödeme",
        orders: valid.filter(
          (o) => o.paymentMethod === "cod_cash" || o.paymentMethod === "cod_card"
        ),
      },
      {
        label: "Havale / EFT (Banka Transferi)",
        orders: valid.filter((o) => o.paymentMethod === "bank_transfer"),
      },
    ].map((g) => {
      const total = g.orders.reduce((s, o) => s + o.pricing.grandTotalKurus, 0)
      const share = netKurus > 0 ? ((total / netKurus) * 100).toFixed(1) : "0,0"
      return { label: g.label, count: g.orders.length, share, total }
    })

    // Carrier breakdown
    const carrierMap = new Map<string, { total: number; delivered: number }>()
    for (const o of valid) {
      const name = o.shipping.carrier || "KargoNOVA"
      const prev = carrierMap.get(name) || { total: 0, delivered: 0 }
      prev.total += 1
      if (o.status === "delivered") prev.delivered += 1
      carrierMap.set(name, prev)
    }
    const carriers = Array.from(carrierMap.entries()).map(([name, v]) => ({
      name,
      count: v.total,
      avgDays: "1,4 Gün",
      deliveryRate: v.total > 0 ? ((v.delivered / v.total) * 100).toFixed(1) : "0,0",
    }))

    // Product sales
    const prodSales = new Map<
      string,
      { id: string; title: string; sku: string; image: string; qty: number; revenueKurus: number; unitKurus: number; stock: number }
    >()
    for (const o of valid) {
      for (const it of o.items) {
        const prod = state.products.find((p) => p.id === it.productId)
        const stock = prod ? prod.variants.reduce((s, v) => s + v.stock, 0) : 0
        const prev = prodSales.get(it.productId)
        if (!prev) {
          prodSales.set(it.productId, {
            id: it.productId,
            title: it.title,
            sku: it.sku,
            image: it.image || prod?.images[0] || "/products/prod-01.jpg",
            qty: it.quantity,
            revenueKurus: it.lineFinalTotalKurus,
            unitKurus: it.discountedUnitPriceKurus,
            stock,
          })
        } else {
          prev.qty += it.quantity
          prev.revenueKurus += it.lineFinalTotalKurus
        }
      }
    }
    const topProducts = Array.from(prodSales.values()).sort(
      (a, b) => b.revenueKurus - a.revenueKurus
    )

    // City segmentation
    const cityMap = new Map<string, { orders: number; phones: Set<string>; totalKurus: number }>()
    for (const o of valid) {
      const city = o.customer.city || "Belirtilmemiş"
      const prev = cityMap.get(city) || { orders: 0, phones: new Set<string>(), totalKurus: 0 }
      prev.orders += 1
      prev.phones.add(o.customer.phone)
      prev.totalKurus += o.pricing.grandTotalKurus
      cityMap.set(city, prev)
    }
    const topCities = Array.from(cityMap.entries())
      .map(([city, v]) => ({
        city,
        orders: v.orders,
        customers: v.phones.size,
        share: netKurus > 0 ? ((v.totalKurus / netKurus) * 100).toFixed(1) : "0,0",
        totalKurus: v.totalKurus,
      }))
      .sort((a, b) => b.totalKurus - a.totalKurus)

    // Campaign summary
    const campaignOrders = valid.filter((o) => o.pricing.campaignActive)
    const totalCampaignDiscountKurus = valid.reduce(
      (s, o) => s + o.pricing.campaignDiscountKurus,
      0
    )
    const totalContributionKurus = valid.reduce(
      (s, o) => s + o.pricing.estimatedGrossContributionKurus,
      0
    )

    // Funnel
    const visitors = Math.max(
      filteredEvents.filter((e) => e.eventName === "PageView" || e.eventName === "ViewContent")
        .length,
      filteredOrders.length
    )
    const addToCart = filteredEvents.filter((e) => e.eventName === "AddToCart").length
    const checkout = filteredEvents.filter((e) => e.eventName === "InitiateCheckout").length
    const address = Math.max(
      filteredEvents.filter((e) => e.eventName === "AddShippingInfo").length,
      valid.length
    )
    const completed = valid.length
    const pctOf = (n: number) => (visitors > 0 ? ((n / visitors) * 100).toFixed(2).replace(".", ",") : "0,00")

    return {
      grossKurus,
      netKurus,
      cancelKurus,
      validCount: valid.length,
      totalCount: filteredOrders.length,
      cancelCount: cancelledOrReturned.length,
      avgBasketKurus,
      avgItemsPerOrder: avgItemsPerOrder.replace(".", ","),
      cancelRate: cancelRate.replace(".", ","),
      payGroups,
      carriers,
      topProducts,
      topCities,
      campaignOrdersCount: campaignOrders.length,
      totalCampaignDiscountKurus,
      totalContributionKurus,
      funnel: [
        { step: "1. Toplam Ziyaretçi", value: visitors, sub: "%100" },
        { step: "2. Sepete Ekleyen", value: addToCart, sub: `%${pctOf(addToCart)}` },
        { step: "3. Ödeme Adımına Geçen", value: checkout, sub: `%${pctOf(checkout)}` },
        { step: "4. Teslimat Adresi Seçen", value: address, sub: `%${pctOf(address)}` },
        { step: "5. Siparişi Tamamlayan", value: completed, sub: `%${pctOf(completed)} Dönüşüm` },
      ],
    }
  }, [filteredOrders, filteredEvents, state.products])

  const exportCsv = () => {
    const header = ["SiparisNo", "Tarih", "Musteri", "Sehir", "Odeme", "Durum", "ToplamTL"]
    const rows = filteredOrders.map((o) => [
      o.orderNumber,
      o.createdAt.slice(0, 16),
      `"${o.customer.fullName.replace(/"/g, "'")}"`,
      o.customer.city,
      o.paymentMethod,
      o.status,
      (o.pricing.grandTotalKurus / 100).toFixed(2),
    ])
    const csv = [header, ...rows].map((r) => r.join(";")).join("\n")
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `modaskop-rapor-${subTab}-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
    onNotify("Rapor Excel (CSV) olarak indirildi.")
  }

  const today = new Date()
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1)
  const dateBadgeText = `${fmtDateShort(monthStart)} – ${fmtDateShort(today)}`

  return (
    <div className="space-y-4">
      {/* Üst 5 Sekmeli Beyaz Alt Çubuk (cizgibutik birebir) */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 flex items-center gap-6 overflow-x-auto">
        <span className="text-sm font-extrabold text-slate-900 py-3 whitespace-nowrap">
          Raporlar
        </span>
        {REPORT_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`py-3 text-xs font-bold border-b-2 transition whitespace-nowrap cursor-pointer ${
              subTab === t.id
                ? "border-[#1565c0] text-[#1565c0]"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tarih Filtre Çubuğu + Excel İndir */}
      <div className="admin-card px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-1 bg-slate-50/80 p-1 rounded-lg border border-slate-200">
          {RANGE_OPTIONS.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setRange(r.id)}
              className={`h-7 px-3 rounded-md font-bold transition cursor-pointer ${
                range === r.id
                  ? "bg-white text-[#1565c0] border border-blue-200 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span className="h-8 px-3 rounded-lg bg-slate-50 border border-slate-200 text-slate-600 font-mono text-[11px] inline-flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            {dateBadgeText}
          </span>
          <button
            type="button"
            onClick={exportCsv}
            className="h-8 px-3.5 rounded-lg bg-[#10b981] hover:bg-[#059669] text-white font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" /> Excel İndir
          </button>
        </div>
      </div>

      {/* 1. GENEL SATIŞ & CİRO RAPORLARI (1. Görsel Birebir) */}
      {subTab === "satis" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="admin-card p-5 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
                <span>Toplam Brüt Satış Cirosu</span>
                <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10.5px] font-bold">
                  Canlı
                </span>
              </div>
              <div className="text-2xl font-black text-slate-900 tabular-nums">
                {formatTRY(metrics.grossKurus)}
              </div>
              <div className="text-[11px] text-slate-400">
                {metrics.totalCount} Toplam Sipariş
              </div>
            </div>

            <div className="admin-card p-5 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
                <span>Net Tahsilat (İptal/İade Hariç)</span>
                <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10.5px] font-bold">
                  Net
                </span>
              </div>
              <div className="text-2xl font-black text-slate-900 tabular-nums">
                {formatTRY(metrics.netKurus)}
              </div>
              <div className="text-[11px] text-slate-400">
                {metrics.validCount} Aktif / Tamamlanan Sipariş
              </div>
            </div>

            <div className="admin-card p-5 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
                <span>Ortalama Sepet Tutarı</span>
                <span className="px-2 py-0.5 rounded bg-blue-50 text-[#1565c0] text-[10.5px] font-bold">
                  AOV
                </span>
              </div>
              <div className="text-2xl font-black text-slate-900 tabular-nums">
                {formatTRY(metrics.avgBasketKurus)}
              </div>
              <div className="text-[11px] text-slate-400">
                Sipariş Başına {metrics.avgItemsPerOrder} Ürün
              </div>
            </div>

            <div className="admin-card p-5 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
                <span>İade &amp; İptal Tutarı</span>
                <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 text-[10.5px] font-bold">
                  %{metrics.cancelRate}
                </span>
              </div>
              <div className="text-2xl font-black text-slate-900 tabular-nums">
                {formatTRY(metrics.cancelKurus)}
              </div>
              <div className="text-[11px] text-slate-400">
                {metrics.cancelCount} İptal / İade Siparişi
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
            <div className="admin-card p-5 space-y-3">
              <h3 className="text-sm font-extrabold text-slate-900">
                Ödeme Yöntemlerine Göre Ciro Dağılımı
              </h3>
              <table className="w-full text-left">
                <thead className="border-b border-slate-200 text-[11px] text-slate-500">
                  <tr>
                    <th className="py-2">Ödeme Yöntemi</th>
                    <th className="py-2 text-center">Sipariş</th>
                    <th className="py-2 text-center">Pay (%)</th>
                    <th className="py-2 text-right">Toplam Tutar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {metrics.payGroups.map((pg, idx) => (
                    <tr key={pg.label}>
                      <td className="py-3 font-semibold text-slate-800">{pg.label}</td>
                      <td className="py-3 text-center font-bold">{pg.count}</td>
                      <td
                        className={`py-3 text-center font-extrabold ${
                          idx === 0
                            ? "text-emerald-600"
                            : idx === 1
                            ? "text-[#1565c0]"
                            : "text-amber-600"
                        }`}
                      >
                        %{pg.share.replace(".", ",")}
                      </td>
                      <td className="py-3 text-right font-extrabold tabular-nums">
                        {formatTRY(pg.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="admin-card p-5 space-y-3">
              <h3 className="text-sm font-extrabold text-slate-900">
                Kargo Firmalarına Göre Gönderim Raporu
              </h3>
              <table className="w-full text-left">
                <thead className="border-b border-slate-200 text-[11px] text-slate-500">
                  <tr>
                    <th className="py-2">Kargo Firması</th>
                    <th className="py-2 text-center">Gönderi Adedi</th>
                    <th className="py-2 text-center">Ort. Teslim Süresi</th>
                    <th className="py-2 text-right">Teslim Oranı</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {metrics.carriers.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-slate-400">
                        Henüz gönderi verisi bulunmuyor.
                      </td>
                    </tr>
                  ) : (
                    metrics.carriers.map((c) => (
                      <tr key={c.name}>
                        <td className="py-3 font-semibold text-slate-800">{c.name}</td>
                        <td className="py-3 text-center font-bold">{c.count}</td>
                        <td className="py-3 text-center text-slate-600">{c.avgDays}</td>
                        <td className="py-3 text-right font-extrabold text-emerald-600">
                          %{c.deliveryRate.replace(".", ",")}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 2. ÜRÜN, KATEGORİ & STOK RAPORLARI (2. Görsel Birebir) */}
      {subTab === "urun" && (
        <div className="admin-card p-5 space-y-3 text-xs">
          <h3 className="text-sm font-extrabold text-slate-900">
            En Çok Satan Ürünler &amp; Karlılık Analizi
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="border-b border-slate-200 text-[11px] text-slate-500">
                <tr>
                  <th className="py-2.5">Ürün</th>
                  <th className="py-2.5 text-center">Satış Adedi</th>
                  <th className="py-2.5 text-center">Kalan Stok</th>
                  <th className="py-2.5 text-right">Birim Fiyat</th>
                  <th className="py-2.5 text-right">Toplam Ciro</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {metrics.topProducts.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400">
                      Seçili tarih aralığında ürün satışı bulunmuyor.
                    </td>
                  </tr>
                ) : (
                  metrics.topProducts.map((pr) => (
                    <tr key={pr.id} className="hover:bg-slate-50/80">
                      <td className="py-3">
                        <div className="flex items-center gap-3">
                          <img
                            src={pr.image}
                            alt={pr.title}
                            className="w-10 h-12 rounded object-cover border border-slate-200"
                          />
                          <div>
                            <div className="font-bold text-slate-900">{pr.title}</div>
                            <div className="text-[10.5px] font-mono text-slate-400">{pr.sku}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 text-center font-extrabold text-[#1565c0]">
                        {pr.qty} Adet
                      </td>
                      <td className="py-3 text-center font-bold text-slate-700">{pr.stock}</td>
                      <td className="py-3 text-right font-mono">{formatTRY(pr.unitKurus)}</td>
                      <td className="py-3 text-right font-extrabold text-emerald-600 tabular-nums">
                        {formatTRY(pr.revenueKurus)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. MÜŞTERİ, ÜYE & ŞEHİR RAPORLARI (3. Görsel Birebir) */}
      {subTab === "musteri" && (
        <div className="admin-card p-5 space-y-3 text-xs">
          <h3 className="text-sm font-extrabold text-slate-900">
            En Çok Sipariş Veren İller &amp; Müşteri Segmentasyonu
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="border-b border-slate-200 text-[11px] text-slate-500">
                <tr>
                  <th className="py-2.5">Şehir / Bölge</th>
                  <th className="py-2.5 text-center">Sipariş Sayısı</th>
                  <th className="py-2.5 text-center">Müşteri Sayısı</th>
                  <th className="py-2.5 text-center">Ciro Payı</th>
                  <th className="py-2.5 text-right">Toplam Satış Tutarı</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {metrics.topCities.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400">
                      Seçili tarih aralığında şehir bazlı sipariş bulunmuyor.
                    </td>
                  </tr>
                ) : (
                  metrics.topCities.map((c) => (
                    <tr key={c.city} className="hover:bg-slate-50/80">
                      <td className="py-3 font-bold text-slate-900">{c.city}</td>
                      <td className="py-3 text-center font-extrabold">{c.orders}</td>
                      <td className="py-3 text-center text-slate-600">{c.customers}</td>
                      <td className="py-3 text-center font-extrabold text-emerald-600">
                        %{c.share.replace(".", ",")}
                      </td>
                      <td className="py-3 text-right font-extrabold tabular-nums">
                        {formatTRY(c.totalKurus)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. PAZARYERİ & KUPON RAPORLARI */}
      {subTab === "pazaryeri" && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="admin-card p-5 space-y-1.5">
            <div className="text-slate-500 font-semibold">Kampanya Aktif Siparişler</div>
            <div className="text-2xl font-black text-slate-900">
              {metrics.campaignOrdersCount} Adet
            </div>
            <div className="text-[11px] text-slate-400">
              1 Ürün Al Diğerlerinde İndirim kampanyasından yararlanan siparişler
            </div>
          </div>
          <div className="admin-card p-5 space-y-1.5">
            <div className="text-slate-500 font-semibold">Toplam Kampanya İndirimi</div>
            <div className="text-2xl font-black text-amber-600 tabular-nums">
              {formatTRY(metrics.totalCampaignDiscountKurus)}
            </div>
            <div className="text-[11px] text-slate-400">Müşterilere sağlanan toplam tasarruf</div>
          </div>
          <div className="admin-card p-5 space-y-1.5">
            <div className="text-slate-500 font-semibold">Tahmini Brüt Katkı (Kâr)</div>
            <div className="text-2xl font-black text-emerald-600 tabular-nums">
              {formatTRY(metrics.totalContributionKurus)}
            </div>
            <div className="text-[11px] text-slate-400">İndirimli ciro eksi ürün maliyeti</div>
          </div>
        </div>
      )}

      {/* 5. ZİYARETÇİ, TRAFİK & DÖNÜŞÜM HUNİSİ (4. Görsel Birebir) */}
      {subTab === "trafik" && (
        <div className="admin-card p-6 space-y-4">
          <h3 className="text-sm font-extrabold text-slate-900">
            Ziyaretçi Trafik Kaynakları &amp; E-Ticaret Dönüşüm Hunisi
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {metrics.funnel.map((f) => (
              <div
                key={f.step}
                className="p-4 rounded-xl bg-slate-50/70 border border-slate-200 text-center space-y-1.5"
              >
                <div className="text-[11px] font-semibold text-slate-500">{f.step}</div>
                <div className="text-2xl font-black text-slate-900 tabular-nums">
                  {f.value.toLocaleString("tr-TR")}
                </div>
                <div className="text-[11px] font-extrabold text-emerald-600">{f.sub}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
