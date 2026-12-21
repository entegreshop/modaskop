"use client"

import React, { useMemo, useState } from "react"
import { Globe, RefreshCw } from "lucide-react"
import type { ModaskopDbState } from "@/lib/server-db"

type PeriodKey =
  | "today"
  | "yesterday"
  | "this_week"
  | "last_week"
  | "this_month"
  | "last_month"
  | "this_year"
  | "all"

const PERIOD_OPTIONS: Array<{ key: PeriodKey; label: string }> = [
  { key: "today", label: "Bugün" },
  { key: "yesterday", label: "Dün" },
  { key: "this_week", label: "Bu Hafta" },
  { key: "last_week", label: "Geçen Hafta" },
  { key: "this_month", label: "Bu Ay" },
  { key: "last_month", label: "Geçen Ay" },
  { key: "this_year", label: "Bu Yıl" },
  { key: "all", label: "Tüm Zamanlar" },
]

function formatMoneyFull(kurus: number): string {
  return (
    (kurus / 100).toLocaleString("tr-TR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }) + " TL"
  )
}

export function AdminDashboardTab({
  state,
  onRefresh,
  onGoOrders,
}: {
  state: ModaskopDbState
  onRefresh: () => void
  onGoOrders: () => void
}) {
  const [period, setPeriod] = useState<PeriodKey>("today")
  const [channel, setChannel] = useState("all")

  const periodLabel = PERIOD_OPTIONS.find((p) => p.key === period)?.label || "Bugün"

  const stats = useMemo(() => {
    const now = new Date()
    const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
    const todayStart = startOfDay(now)
    const yesterdayStart = new Date(todayStart.getTime() - 86400000)
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
    const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1)
    const yearStart = new Date(now.getFullYear(), 0, 1)

    const validOrders = state.orders.filter(
      (o) => o.status !== "cancelled" && o.status !== "returned"
    )

    const inPeriod = (iso: string) => {
      const d = new Date(iso)
      if (period === "all") return true
      if (period === "today") return d >= todayStart
      if (period === "yesterday") return d >= yesterdayStart && d < todayStart
      if (period === "this_week") return now.getTime() - d.getTime() <= 7 * 86400000
      if (period === "last_week") {
        const diff = now.getTime() - d.getTime()
        return diff > 7 * 86400000 && diff <= 14 * 86400000
      }
      if (period === "this_month") return d >= monthStart
      if (period === "last_month") return d >= lastMonthStart && d < monthStart
      return d >= yearStart
    }

    const periodOrders = validOrders.filter((o) => inPeriod(o.createdAt))
    const monthOrders = validOrders.filter((o) => new Date(o.createdAt) >= monthStart)
    const periodRevenue = periodOrders.reduce((s, o) => s + o.pricing.grandTotalKurus, 0)
    const monthRevenue = monthOrders.reduce((s, o) => s + o.pricing.grandTotalKurus, 0)
    const dayOfMonth = Math.max(1, now.getDate())
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
    const dailyAvgRevenue = Math.round(monthRevenue / dayOfMonth)
    const dailyAvgOrders = Math.round(monthOrders.length / dayOfMonth)
    const projectedMonthRevenue = dailyAvgRevenue * daysInMonth
    const projectedMonthOrders = Math.round((monthOrders.length / dayOfMonth) * daysInMonth)

    const newCount = state.orders.filter((o) => o.status === "new").length
    const prepCount = state.orders.filter((o) =>
      ["approved", "preparing", "shipped", "delivered"].includes(o.status)
    ).length
    const totalSoldItems = periodOrders.reduce(
      (s, o) => s + o.items.reduce((a, i) => a + i.quantity, 0),
      0
    )
    const avgBasket =
      periodOrders.length > 0 ? Math.round(periodRevenue / periodOrders.length) : 0
    const avgItems =
      periodOrders.length > 0 ? (totalSoldItems / periodOrders.length).toFixed(1) : "0,0"

    // Last 9 days chart points
    const days9: Array<{ label: string; revenueKurus: number; count: number }> = []
    for (let i = 8; i >= 0; i--) {
      const dt = new Date(todayStart.getTime() - i * 86400000)
      const nextDt = new Date(dt.getTime() + 86400000)
      const dayOrds = validOrders.filter((o) => {
        const od = new Date(o.createdAt)
        return od >= dt && od < nextDt
      })
      days9.push({
        label: dt.toLocaleDateString("tr-TR"),
        revenueKurus: dayOrds.reduce((s, o) => s + o.pricing.grandTotalKurus, 0),
        count: dayOrds.length,
      })
    }

    // Funnel from real events
    const periodEvents = state.events.filter((e) => inPeriod(e.createdAt))
    const visitors = periodEvents.filter((e) => e.eventName === "CampaignViewed").length
    const carts = periodEvents.filter(
      (e) => e.eventName === "AddToCart" || e.eventName === "CampaignUnlocked"
    ).length
    const checkouts = periodEvents.filter((e) => e.eventName === "InitiateCheckout").length
    const purchases = periodOrders.length
    const convRate =
      visitors > 0 ? ((purchases / visitors) * 100).toFixed(2).replace(".", ",") : "0,00"

    return {
      periodOrdersCount: periodOrders.length,
      periodRevenue,
      monthOrdersCount: monthOrders.length,
      monthRevenue,
      dailyAvgRevenue,
      dailyAvgOrders,
      projectedMonthRevenue,
      projectedMonthOrders,
      newCount,
      prepCount,
      totalSoldItems,
      avgBasket,
      avgItems,
      days9,
      visitors,
      carts,
      checkouts,
      purchases,
      convRate,
    }
  }, [state, period])

  // SVG area chart geometry
  const maxRev = Math.max(100000, ...stats.days9.map((d) => d.revenueKurus))
  const chartW = 540
  const chartH = 150
  const points = stats.days9.map((d, idx) => {
    const x = 16 + (idx * (chartW - 32)) / 8
    const y = chartH - 16 - (d.revenueKurus / maxRev) * (chartH - 32)
    return { x, y, ...d }
  })
  const polylinePoints = points.map((p) => `${p.x},${p.y}`).join(" ")
  const areaPath = `M ${points[0].x},${chartH - 16} L ${points
    .map((p) => `${p.x},${p.y}`)
    .join(" L ")} L ${points[points.length - 1].x},${chartH - 16} Z`

  return (
    <div className="space-y-4">
      {/* Top Filter Row (1. Görsel birebir) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="relative flex items-center bg-white border border-slate-200 rounded-lg px-2.5 h-8 shadow-2xs">
            <Globe className="w-3.5 h-3.5 text-slate-500 mr-1.5" />
            <select
              value={channel}
              onChange={(e) => setChannel(e.target.value)}
              className="text-xs font-semibold text-slate-700 bg-transparent focus:outline-none pr-4"
            >
              <option value="all">Hepsi</option>
              <option value="web">MODASKOP Mağaza</option>
            </select>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="h-8 px-3 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 flex items-center gap-1.5 shadow-2xs cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Canlı Yenile
          </button>
        </div>

        <div className="inline-flex flex-wrap items-center bg-white border border-slate-200 rounded-lg p-0.5 shadow-2xs">
          {PERIOD_OPTIONS.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => setPeriod(p.key)}
              className={`px-2.5 py-1 rounded-md text-[11.5px] font-bold transition cursor-pointer ${
                period === p.key
                  ? "bg-blue-50 text-[#1565c0]"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Row 1: 4 Primary Cards (1. Görsel birebir) */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Card 1: Siparişler */}
        <div className="admin-card p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-bold text-slate-900">Siparişler</h2>
              <p className="text-[11px] text-slate-400 mt-0.5">Anlık Gerçek Sipariş Akışı</p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onGoOrders}
                className="w-12 h-12 rounded-full bg-emerald-50 border-2 border-emerald-200 flex flex-col items-center justify-center cursor-pointer hover:scale-105 transition"
              >
                <span className="text-sm font-black text-emerald-700 leading-none">
                  {stats.newCount}
                </span>
                <span className="text-[8.5px] font-extrabold text-emerald-600 mt-0.5">YENİ</span>
              </button>
              <div className="text-center">
                <div className="text-base font-black text-slate-900 leading-none">
                  {stats.prepCount}
                </div>
                <div className="text-[9px] font-bold text-slate-400 mt-1">HAZIRLANAN</div>
              </div>
            </div>
          </div>

          <div className="w-full h-5 rounded bg-[#1d6ef2] text-white text-[10.5px] font-extrabold flex items-center justify-center">
            %100
          </div>

          <div className="divide-y divide-slate-100 text-xs">
            {[
              { name: "MODASKOP Mağaza", badge: "M", bg: "bg-slate-900 text-white", n: stats.newCount, p: stats.prepCount },
              { name: "Trendyol", badge: "ty", bg: "bg-orange-500 text-white", n: null, p: 0 },
              { name: "N11", badge: "n11", bg: "bg-purple-700 text-white", n: null, p: 0 },
              { name: "Hepsiburada", badge: "HB", bg: "bg-amber-100 text-orange-600", n: null, p: 0 },
            ].map((row) => (
              <div key={row.name} className="py-2 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className={`w-6 h-6 rounded text-[10px] font-black flex items-center justify-center ${row.bg}`}
                  >
                    {row.badge}
                  </span>
                  <span className="font-semibold text-slate-700">{row.name}</span>
                </div>
                <div className="flex items-center gap-5 font-mono text-xs">
                  <span className={row.n ? "text-emerald-600 font-bold" : "text-slate-300"}>
                    {row.n ?? "-"}
                  </span>
                  <span className="font-bold text-slate-700 w-5 text-right">{row.p}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Card 2: Satış Performansı */}
        <div className="admin-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="text-[15px] font-bold text-slate-900">Satış Performansı</h2>
              <span className="admin-period-badge">{periodLabel}</span>
            </div>
            <span className="text-[11px] font-semibold text-slate-400">Gerçek Veri</span>
          </div>

          <div className="grid grid-cols-12 gap-2.5 text-xs">
            <div className="col-span-7 p-3 rounded-lg bg-emerald-50/70 border border-emerald-200/80">
              <div className="text-sm font-black text-emerald-700 tabular-nums">
                {formatMoneyFull(stats.periodRevenue)}
              </div>
              <div className="text-[10.5px] text-emerald-700/80 font-semibold mt-0.5">
                {periodLabel} Ciro
              </div>
            </div>
            <div className="col-span-5 p-3 rounded-lg bg-emerald-50/70 border border-emerald-200/80">
              <div className="text-sm font-black text-emerald-700 tabular-nums">
                {stats.periodOrdersCount}
              </div>
              <div className="text-[10.5px] text-emerald-700/80 font-semibold mt-0.5">
                {periodLabel} Sipariş
              </div>
            </div>

            <div className="col-span-7 p-3 rounded-lg bg-slate-50 border border-slate-100">
              <div className="text-sm font-extrabold text-slate-900 tabular-nums">
                {formatMoneyFull(stats.monthRevenue)}
              </div>
              <div className="text-[10.5px] text-slate-500 mt-0.5">Bu Ayki Ciro</div>
            </div>
            <div className="col-span-5 p-3 rounded-lg bg-slate-50 border border-slate-100">
              <div className="text-sm font-extrabold text-slate-900 tabular-nums">
                {stats.monthOrdersCount}
              </div>
              <div className="text-[10.5px] text-slate-500 mt-0.5">Bu Ayki Sipariş</div>
            </div>

            <div className="col-span-7 p-3 rounded-lg bg-slate-50 border border-slate-100">
              <div className="text-sm font-extrabold text-slate-900 tabular-nums">
                {formatMoneyFull(stats.dailyAvgRevenue)}
              </div>
              <div className="text-[10.5px] text-slate-500 mt-0.5">Günlük Ortalama Ciro</div>
            </div>
            <div className="col-span-5 p-3 rounded-lg bg-slate-50 border border-slate-100">
              <div className="text-sm font-extrabold text-slate-900 tabular-nums">
                {stats.dailyAvgOrders}
              </div>
              <div className="text-[10.5px] text-slate-500 mt-0.5">Ortalama Sipariş</div>
            </div>

            <div className="col-span-7 p-3 rounded-lg bg-slate-50 border border-slate-100">
              <div className="text-sm font-extrabold text-slate-900 tabular-nums">
                {formatMoneyFull(stats.projectedMonthRevenue)}
              </div>
              <div className="text-[10.5px] text-slate-500 mt-0.5">Ay Sonu Tahmini Ciro</div>
            </div>
            <div className="col-span-5 p-3 rounded-lg bg-slate-50 border border-slate-100">
              <div className="text-sm font-extrabold text-slate-900 tabular-nums">
                {stats.projectedMonthOrders}
              </div>
              <div className="text-[10.5px] text-slate-500 mt-0.5">Tahmini Sipariş</div>
            </div>
          </div>
        </div>

        {/* Card 3: Sepet Özeti */}
        <div className="admin-card p-5 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <h2 className="text-[15px] font-bold text-slate-900">Sepet Özeti</h2>
              <span className="admin-period-badge">{periodLabel}</span>
            </div>
            <div className="grid grid-cols-2 gap-4 pt-1">
              <div>
                <div className="text-[11px] text-slate-500">Sepet Ortalaması</div>
                <div className="text-sm font-extrabold text-slate-900 mt-1 tabular-nums">
                  {formatMoneyFull(stats.avgBasket)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Toplam Satılan Ürün</div>
                <div className="text-sm font-extrabold text-slate-900 mt-1 tabular-nums">
                  {stats.totalSoldItems} Adet
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Sepet Ürün Ortalaması</div>
                <div className="text-sm font-extrabold text-slate-900 mt-1 tabular-nums">
                  {stats.avgItems}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Aktif Sipariş</div>
                <div className="text-sm font-extrabold text-slate-900 mt-1 tabular-nums">
                  {stats.periodOrdersCount}
                </div>
              </div>
            </div>
          </div>
          <div className="pt-3 border-t border-slate-100 text-[11px] text-slate-400">
            {stats.periodOrdersCount === 0
              ? "Henüz bu dönemde gerçekleşen sipariş bulunmuyor."
              : `Bu dönemde ${stats.periodOrdersCount} gerçek sipariş tamamlandı.`}
          </div>
        </div>

        {/* Card 4: Aktif Ziyaretçiler */}
        <div className="admin-card p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-bold text-slate-900">Aktif Ziyaretçiler</h2>
            <span className="admin-period-badge">Son 10 Dakika</span>
          </div>
          <div className="my-4 flex items-center justify-center">
            <div className="w-28 h-28 rounded-full border-[6px] border-slate-200/80 ring-4 ring-slate-100 flex flex-col items-center justify-center">
              <span className="text-2xl font-black text-slate-900">{stats.visitors}</span>
              <span className="text-[10.5px] font-semibold text-slate-400">Kullanıcı</span>
            </div>
          </div>
          <div className="flex items-center justify-center gap-6 text-[11px] font-bold text-slate-600">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-indigo-500" />
              Masaüstü %0
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-pink-500" />
              Mobil %0
            </span>
          </div>
        </div>
      </div>

      {/* Row 2: Satış Grafiği + Satış Kanalları + Dönüşüm Oranları (1. Görsel birebir) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Satış Grafiği */}
        <div className="lg:col-span-5 admin-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="text-[15px] font-bold text-slate-900">Satış Grafiği</h2>
              <span className="admin-period-badge">Son 9 Gün (Gerçek)</span>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-bold text-slate-600">
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-600" /> Sipariş
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#1565c0]" /> Ciro
              </span>
            </div>
          </div>
          <div className="w-full overflow-x-auto">
            <svg viewBox={`0 0 ${chartW} ${chartH + 22}`} className="w-full h-44">
              <defs>
                <linearGradient id="mskArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#1565c0" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="#1565c0" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              <path d={areaPath} fill="url(#mskArea)" />
              <polyline
                fill="none"
                stroke="#1565c0"
                strokeWidth="2.2"
                points={polylinePoints}
              />
              {points.map((p) => (
                <g key={p.label}>
                  <circle cx={p.x} cy={p.y} r="3.5" fill="#ffffff" stroke="#1565c0" strokeWidth="2" />
                  <text
                    x={p.x}
                    y={chartH + 10}
                    textAnchor="middle"
                    fontSize="8.5"
                    fill="#64748b"
                  >
                    {p.label.slice(0, 5)}
                  </text>
                </g>
              ))}
            </svg>
          </div>
        </div>

        {/* Satış Kanalları */}
        <div className="lg:col-span-3 admin-card p-5 flex flex-col justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-[15px] font-bold text-slate-900">Satış Kanalları</h2>
            <span className="admin-period-badge">{periodLabel}</span>
          </div>
          <div className="flex items-end justify-center gap-10 h-36 pt-6">
            <div className="flex flex-col items-center gap-2">
              <div
                className="w-12 rounded-t bg-[#1d6ef2] transition-all"
                style={{ height: `${Math.max(4, Math.min(96, stats.periodOrdersCount * 16))}px` }}
              />
              <span className="text-[11px] font-semibold text-slate-600">
                Web Mağaza ({stats.periodOrdersCount})
              </span>
            </div>
            <div className="flex flex-col items-center gap-2">
              <div className="w-12 rounded-t bg-slate-200 h-1" />
              <span className="text-[11px] font-semibold text-slate-600">Pazaryeri (0)</span>
            </div>
          </div>
        </div>

        {/* Dönüşüm Oranları */}
        <div className="lg:col-span-4 admin-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="text-[15px] font-bold text-slate-900">Dönüşüm Oranları</h2>
              <span className="admin-period-badge">{periodLabel}</span>
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-black text-slate-900">%{stats.convRate}</span>
            <span className="text-[11px] font-semibold text-slate-400">Canlı Huni</span>
          </div>
          <div className="space-y-2.5 text-xs">
            {[
              { label: "Ziyaretçiler", count: stats.visitors, pct: stats.visitors > 0 ? 100 : 0 },
              {
                label: "Oluşturulan Sepetler",
                count: stats.carts,
                pct: stats.visitors > 0 ? Math.min(100, (stats.carts / stats.visitors) * 100) : 0,
              },
              {
                label: "Ödeme Başlatanlar",
                count: stats.checkouts,
                pct: stats.visitors > 0 ? Math.min(100, (stats.checkouts / stats.visitors) * 100) : 0,
              },
              {
                label: "Tamamlanan Satışlar",
                count: stats.purchases,
                pct: stats.visitors > 0 ? Math.min(100, (stats.purchases / stats.visitors) * 100) : 0,
              },
            ].map((row) => (
              <div key={row.label} className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-slate-600">{row.label}</span>
                  <span className="font-mono font-bold text-slate-500">
                    %{row.pct.toFixed(2).replace(".", ",")}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-2.5 rounded bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-[#1d6ef2] rounded"
                      style={{ width: `${Math.max(row.count > 0 ? 6 : 0, row.pct)}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-extrabold text-slate-700 w-5 text-right">
                    {row.count}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
