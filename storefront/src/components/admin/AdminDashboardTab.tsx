"use client"

import React, { useEffect, useMemo, useRef, useState } from "react"
import { Globe, HelpCircle, RefreshCw, Trash2 } from "lucide-react"
import type { ModaskopDbState } from "@/lib/server-db"

type DashboardState = ModaskopDbState & {
  liveVisitors?: {
    count: number
    mobile: number
    desktop: number
    windowMinutes: number
  }
}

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

function formatMoneyCompact(kurus: number): string {
  return Math.round(kurus / 100).toLocaleString("tr-TR") + " ₺"
}

function formatPct(value: number): string {
  return "%" + value.toFixed(2).replace(".", ",")
}

interface DonutSlice {
  label: string
  count: number
  pct: number
  color: string
}

function SvgDonut({
  slices,
  centerValue,
  centerLabel,
  size = 112,
  strokeWidth = 14,
}: {
  slices: DonutSlice[]
  centerValue: string | number
  centerLabel: string
  size?: number
  strokeWidth?: number
}) {
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const total = slices.reduce((s, x) => s + x.count, 0)

  let accOffset = 0

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#e2e8f0"
          strokeWidth={strokeWidth}
        />
        {total > 0 &&
          slices
            .filter((s) => s.count > 0)
            .map((slice) => {
              const frac = slice.count / total
              const dash = frac * circumference
              const gap = circumference - dash
              const offset = -accOffset
              accOffset += dash
              return (
                <circle
                  key={slice.label}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke={slice.color}
                  strokeWidth={strokeWidth}
                  strokeDasharray={`${dash} ${gap}`}
                  strokeDashoffset={offset}
                  strokeLinecap="butt"
                />
              )
            })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
        <span className="text-xl font-black text-slate-900 leading-none tabular-nums">
          {centerValue}
        </span>
        <span className="text-[10px] font-semibold text-slate-400 mt-1">{centerLabel}</span>
      </div>
    </div>
  )
}

export function AdminDashboardTab({
  state,
  onRefresh,
  onGoOrders,
  onGoProducts,
}: {
  state: DashboardState
  onRefresh: () => void
  onGoOrders: () => void
  onGoProducts?: () => void
}) {
  const [period, setPeriod] = useState<PeriodKey>("today")
  const [channel, setChannel] = useState("all")
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [resetting, setResetting] = useState(false)
  const onRefreshRef = useRef(onRefresh)
  onRefreshRef.current = onRefresh

  // Silent live auto-refresh every 30s while on Dashboard
  useEffect(() => {
    const timer = setInterval(() => {
      onRefreshRef.current()
    }, 30_000)
    return () => clearInterval(timer)
  }, [])

  const handleManualRefresh = () => {
    setRefreshing(true)
    onRefresh()
    setTimeout(() => setRefreshing(false), 600)
  }

  const handleResetTestData = async () => {
    const ok = window.confirm(
      "Tüm deneme siparişleri, trafik kaynakları, dönüşüm istatistikleri ve test müşteri hesapları sıfırlanacaktır.\n\nÜrünleriniz, kampanya kurallarınız, logo ve entegrasyon ayarlarınız korunur.\n\nDevam etmek istiyor musunuz?"
    )
    if (!ok) return
    setResetting(true)
    try {
      const res = await fetch("/api/admin/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "reset_test_data", payload: {} }),
      })
      if (res.ok) {
        onRefresh()
      } else {
        window.alert("Sıfırlama sırasında bir hata oluştu.")
      }
    } finally {
      setResetting(false)
    }
  }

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
      periodOrders.length > 0
        ? (totalSoldItems / periodOrders.length).toFixed(1).replace(".", ",")
        : "0,0"

    // Last 9 days real chart points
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

    // Active Visitors in last 30 minutes (matches GA4 Realtime) — prefers live heartbeat summary
    let activeVisitorsCount = 0
    let activeMobile = 0
    let activeDesktop = 0
    const activeWindowMin = state.liveVisitors?.windowMinutes || 30

    if (state.liveVisitors) {
      activeVisitorsCount = state.liveVisitors.count
      activeMobile = state.liveVisitors.mobile
      activeDesktop = state.liveVisitors.desktop
    } else {
      const thirtyMinsAgo = now.getTime() - 30 * 60 * 1000
      const recentEvents = state.events.filter(
        (e) => new Date(e.createdAt).getTime() >= thirtyMinsAgo
      )
      const activeSessionDevice = new Map<string, "mobile" | "desktop">()
      for (const ev of recentEvents) {
        const sid = ev.sessionId || ev.eventId || ev.id
        if (!activeSessionDevice.has(sid)) {
          activeSessionDevice.set(sid, ev.device === "mobile" ? "mobile" : "desktop")
        }
      }
      activeVisitorsCount = activeSessionDevice.size
      for (const dev of activeSessionDevice.values()) {
        if (dev === "mobile") activeMobile += 1
        else activeDesktop += 1
      }
    }
    const mobilePct =
      activeVisitorsCount > 0 ? Math.round((activeMobile / activeVisitorsCount) * 100) : 0
    const desktopPct =
      activeVisitorsCount > 0 ? 100 - mobilePct : 0

    // Live 5-Step Conversion Funnel from real period events
    const periodEvents = state.events.filter((e) => inPeriod(e.createdAt))
    const uniqueSessionsFor = (predicate: (eventName: string) => boolean) => {
      const set = new Set<string>()
      for (const ev of periodEvents) {
        if (predicate(ev.eventName)) {
          set.add(ev.sessionId || ev.eventId || ev.id)
        }
      }
      return set.size
    }

    const visitorsRaw = uniqueSessionsFor(
      (n) => n === "PageView" || n === "CampaignViewed" || n === "ViewContent"
    )
    const carts = uniqueSessionsFor(
      (n) => n === "AddToCart" || n === "CampaignUnlocked"
    )
    const totalAddToCartEvents = periodEvents.filter((e) => e.eventName === "AddToCart").length
    const checkouts = uniqueSessionsFor((n) => n === "InitiateCheckout")
    const shippingInfo = uniqueSessionsFor(
      (n) => n === "AddShippingInfo" || n === "AddPaymentInfo"
    )
    const purchases = periodOrders.length
    const visitors = Math.max(visitorsRaw, carts, checkouts, shippingInfo, purchases)

    const convRateNum = visitors > 0 ? (purchases / visitors) * 100 : 0
    const convRate = convRateNum.toFixed(2).replace(".", ",")

    // Payment Methods Donut (from periodOrders)
    const payCounts = {
      cod_cash: 0,
      cod_card: 0,
      paytr_online: 0,
      bank_transfer: 0,
    }
    for (const o of periodOrders) {
      if (o.paymentMethod === "cod_cash") payCounts.cod_cash += 1
      else if (o.paymentMethod === "cod_card") payCounts.cod_card += 1
      else if (o.paymentMethod === "paytr_online") payCounts.paytr_online += 1
      else if (o.paymentMethod === "bank_transfer") payCounts.bank_transfer += 1
    }
    const payTotal = periodOrders.length
    const paymentSlices: DonutSlice[] = [
      {
        label: "Kapıda Nakit",
        count: payCounts.cod_cash,
        pct: payTotal > 0 ? Math.round((payCounts.cod_cash / payTotal) * 100) : 0,
        color: "#10b981",
      },
      {
        label: "Kapıda Kart",
        count: payCounts.cod_card,
        pct: payTotal > 0 ? Math.round((payCounts.cod_card / payTotal) * 100) : 0,
        color: "#3b82f6",
      },
      {
        label: "Online Kart",
        count: payCounts.paytr_online,
        pct: payTotal > 0 ? Math.round((payCounts.paytr_online / payTotal) * 100) : 0,
        color: "#8b5cf6",
      },
      {
        label: "Havale / EFT",
        count: payCounts.bank_transfer,
        pct: payTotal > 0 ? Math.round((payCounts.bank_transfer / payTotal) * 100) : 0,
        color: "#f59e0b",
      },
    ]

    // Şeffaf Kargo Dağılımı Donut (gerçek sipariş shipping.transparentPackage alanı)
    const transparentCount = periodOrders.filter((o) => o.shipping.transparentPackage).length
    const standardCount = Math.max(0, payTotal - transparentCount)
    const shippingSlices: DonutSlice[] = [
      {
        label: "Şeffaf Kargo",
        count: transparentCount,
        pct: payTotal > 0 ? Math.round((transparentCount / payTotal) * 100) : 0,
        color: "#0ea5e9",
      },
      {
        label: "Standart Kargo",
        count: standardCount,
        pct: payTotal > 0 ? Math.round((standardCount / payTotal) * 100) : 0,
        color: "#94a3b8",
      },
    ]

    // Trafik Kaynakları Table (live from periodEvents grouped by source)
    const sourceMap = new Map<
      string,
      { sessions: Set<string>; purchases: Set<string> }
    >()
    for (const ev of periodEvents) {
      const src = ev.source || "Doğrudan"
      const sid = ev.sessionId || ev.eventId || ev.id
      if (!sourceMap.has(src)) {
        sourceMap.set(src, { sessions: new Set(), purchases: new Set() })
      }
      const entry = sourceMap.get(src)!
      entry.sessions.add(sid)
      if (ev.eventName === "Purchase") {
        entry.purchases.add(ev.eventId || ev.id)
      }
    }
    const trafficSources = Array.from(sourceMap.entries())
      .map(([name, data]) => {
        const sessions = data.sessions.size
        const sales = data.purchases.size
        const rate = sessions > 0 ? (sales / sessions) * 100 : 0
        return { name, sessions, sales, rate }
      })
      .sort((a, b) => b.sessions - a.sessions)
      .slice(0, 6)

    // Çok Satan Ürünler Table (from periodOrders; fallback to all validOrders if period empty)
    const ordersForTop = periodOrders.length > 0 ? periodOrders : validOrders
    const topOrdersAreFallback = periodOrders.length === 0 && validOrders.length > 0
    const productMap = new Map<
      string,
      {
        productId: string
        title: string
        category: string
        image: string
        qty: number
        unitPriceKurus: number
        revenueKurus: number
      }
    >()
    const catalogById = new Map(state.products.map((p) => [p.id, p]))
    for (const ord of ordersForTop) {
      for (const item of ord.items) {
        const prod = catalogById.get(item.productId)
        const existing = productMap.get(item.productId)
        const lineRev = item.lineFinalTotalKurus
        const unitPaid =
          item.quantity > 0
            ? Math.round(item.lineFinalTotalKurus / item.quantity)
            : item.discountedUnitPriceKurus
        if (existing) {
          existing.qty += item.quantity
          existing.revenueKurus += lineRev
        } else {
          productMap.set(item.productId, {
            productId: item.productId,
            title: prod?.title || item.title,
            category: prod?.category || "Genel",
            image: item.image || prod?.images?.[0] || "",
            qty: item.quantity,
            unitPriceKurus: unitPaid,
            revenueKurus: lineRev,
          })
        }
      }
    }
    const topProducts = Array.from(productMap.values())
      .sort((a, b) => b.qty - a.qty || b.revenueKurus - a.revenueKurus)
      .slice(0, 8)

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
      activeVisitorsCount,
      activeWindowMin,
      activeMobile,
      activeDesktop,
      mobilePct,
      desktopPct,
      visitors,
      carts,
      totalAddToCartEvents,
      checkouts,
      shippingInfo,
      purchases,
      convRate,
      paymentSlices,
      shippingSlices,
      trafficSources,
      topProducts,
      topOrdersAreFallback,
    }
  }, [state, period])

  // SVG Area Chart geometry (Son 9 Gün)
  const maxRev = Math.max(10000, ...stats.days9.map((d) => d.revenueKurus))
  const maxCount = Math.max(1, ...stats.days9.map((d) => d.count))
  const chartW = 580
  const chartH = 158
  const padL = 18
  const padR = 18
  const padT = 18
  const padB = 16
  const points = stats.days9.map((d, idx) => {
    const x = padL + (idx * (chartW - padL - padR)) / 8
    const y = chartH - padB - (d.revenueKurus / maxRev) * (chartH - padT - padB)
    return { x, y, ...d }
  })
  const polylinePoints = points.map((p) => `${p.x},${p.y}`).join(" ")
  const areaPath = `M ${points[0].x},${chartH - padB} L ${points
    .map((p) => `${p.x},${p.y}`)
    .join(" L ")} L ${points[points.length - 1].x},${chartH - padB} Z`

  const funnelSteps = [
    {
      label: "Ziyaretçiler",
      count: stats.visitors,
      pct: stats.visitors > 0 ? 100 : 0,
      showPct: false,
    },
    {
      label:
        stats.totalAddToCartEvents > stats.carts
          ? `Oluşturulan Sepetler (${stats.totalAddToCartEvents} Ürün Ekleme)`
          : "Oluşturulan Sepetler",
      count: stats.carts,
      pct: stats.visitors > 0 ? Math.min(100, (stats.carts / stats.visitors) * 100) : 0,
      showPct: true,
    },
    {
      label: "Ödeme Başlatanlar",
      count: stats.checkouts,
      pct: stats.visitors > 0 ? Math.min(100, (stats.checkouts / stats.visitors) * 100) : 0,
      showPct: true,
    },
    {
      label: "Adres Bilgisi Girenler",
      count: stats.shippingInfo,
      pct: stats.visitors > 0 ? Math.min(100, (stats.shippingInfo / stats.visitors) * 100) : 0,
      showPct: true,
    },
    {
      label: "Tamamlanan Satışlar",
      count: stats.purchases,
      pct: stats.visitors > 0 ? Math.min(100, (stats.purchases / stats.visitors) * 100) : 0,
      showPct: true,
    },
  ]

  return (
    <div className="space-y-4">
      {/* Top Filter Row (giyimfirsatlari.com/admin 1:1) */}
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
            onClick={handleManualRefresh}
            className="h-8 px-3 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 flex items-center gap-1.5 shadow-2xs cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin text-blue-600" : ""}`} />
            Canlı Yenile
          </button>
          <button
            type="button"
            disabled={resetting}
            onClick={() => void handleResetTestData()}
            className="h-8 px-3 rounded-lg bg-rose-50 hover:bg-rose-100 disabled:opacity-60 border border-rose-200 text-xs font-bold text-rose-700 flex items-center gap-1.5 shadow-2xs cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {resetting ? "Sıfırlanıyor..." : "Deneme Verilerini Sıfırla"}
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

      {/* Row 1: 4 Primary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Card 1: Siparişler */}
        <div className="admin-card p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-bold text-slate-900">Siparişler</h2>
              <p className="text-[11px] text-slate-400 mt-0.5">Anlık Gerçek Sipariş Akışı</p>
            </div>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={onGoOrders}
                title="Siparişlere Git"
                className="relative flex items-center justify-center w-14 h-14 rounded-full bg-zinc-50 border border-zinc-200/90 shadow-inner cursor-pointer hover:scale-105 transition"
              >
                <span className="absolute w-12 h-12 rounded-full border-2 border-emerald-400/65 circle-action-ping pointer-events-none" />
                <span className="absolute w-10 h-10 rounded-full border border-emerald-500/30 circle-action-breath pointer-events-none" />
                <span className="relative z-10 flex flex-col items-center justify-center leading-none">
                  <span className="text-[17px] font-black text-emerald-600 tabular-nums">
                    {stats.newCount}
                  </span>
                  <span className="text-[8.5px] font-extrabold text-slate-400 uppercase mt-0.5">
                    YENİ
                  </span>
                </span>
              </button>
              <div className="text-center pl-3 border-l border-slate-200">
                <div className="text-lg font-extrabold text-slate-800 leading-tight tabular-nums">
                  {stats.prepCount}
                </div>
                <div className="text-[10px] font-bold text-slate-400 tracking-wider uppercase mt-0.5">
                  HAZIRLANAN
                </div>
              </div>
            </div>
          </div>

          <div className="w-full h-5 rounded bg-[#1d6ef2] text-white text-[10.5px] font-extrabold flex items-center justify-center">
            %100
          </div>

          <div className="divide-y divide-slate-100 text-xs">
            {[
              {
                name: "MODASKOP Mağaza",
                badge: "M",
                bg: "bg-slate-900 text-white",
                n: stats.newCount,
                p: stats.prepCount,
              },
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
                {period === "today" ? "Bugünkü Ciro" : `${periodLabel} Ciro`}
              </div>
            </div>
            <div className="col-span-5 p-3 rounded-lg bg-emerald-50/70 border border-emerald-200/80">
              <div className="text-sm font-black text-emerald-700 tabular-nums">
                {stats.periodOrdersCount}
              </div>
              <div className="text-[10.5px] text-emerald-700/80 font-semibold mt-0.5">
                {period === "today" ? "Bugünkü Sipariş" : `${periodLabel} Sipariş`}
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
            <div className="flex items-center gap-1.5">
              <h2 className="text-[15px] font-bold text-slate-900">Sepet Özeti</h2>
              <HelpCircle className="w-3.5 h-3.5 text-slate-300" />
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
            Tüm ortalamalar gerçekleşen gerçek siparişlerden hesaplanır.
          </div>
        </div>

        {/* Card 4: Aktif Ziyaretçiler (Son 30 Dakika - Canlı Heartbeat) */}
        <div className="admin-card p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <h2 className="text-[15px] font-bold text-slate-900">Aktif Ziyaretçiler</h2>
              <HelpCircle className="w-3.5 h-3.5 text-slate-300" />
            </div>
            <span className="admin-period-badge">Son {stats.activeWindowMin} Dakika</span>
          </div>
          <div className="my-4 flex items-center justify-center">
            <button
              type="button"
              onClick={handleManualRefresh}
              title="Gerçek ziyaretçi sayısını yenile"
              className="relative flex items-center justify-center w-28 h-28 rounded-full bg-zinc-50 border border-zinc-200 shadow-inner cursor-pointer hover:scale-[1.03] transition"
            >
              <span className="absolute w-24 h-24 rounded-full border-2 border-indigo-400/60 circle-action-ping pointer-events-none" />
              <span className="absolute w-20 h-20 rounded-full border border-indigo-500/35 circle-action-breath pointer-events-none" />
              <span className="relative z-10 flex flex-col items-center justify-center leading-none">
                <span className="text-3xl font-black text-zinc-900 tabular-nums">
                  {stats.activeVisitorsCount}
                </span>
                <span className="text-[11px] font-bold text-zinc-400 mt-1">Kullanıcı</span>
              </span>
            </button>
          </div>
          <div className="flex items-center justify-around border-t border-zinc-100 pt-3.5 text-xs font-bold text-zinc-600">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" />
              Masaüstü <strong className="text-zinc-800">%{stats.desktopPct}</strong>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-pink-500" />
              Mobil <strong className="text-zinc-800">%{stats.mobilePct}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Row 2: Satış Grafiği (6) + Satış Kanalları (3) + Dönüşüm Oranları (3) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Satış Grafiği */}
        <div className="lg:col-span-6 admin-card p-5 space-y-3">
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

          <div className="relative w-full overflow-x-auto">
            <div className="flex items-center justify-between text-[10.5px] font-semibold text-slate-500 px-1 mb-0.5">
              <span>{formatMoneyCompact(maxRev)}</span>
              <span>{maxCount}</span>
            </div>
            <svg viewBox={`0 0 ${chartW} ${chartH + 22}`} className="w-full h-44">
              <defs>
                <linearGradient id="mskArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#1d6ef2" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="#1d6ef2" stopOpacity="0.03" />
                </linearGradient>
              </defs>
              <line
                x1={padL}
                y1={chartH - padB}
                x2={chartW - padR}
                y2={chartH - padB}
                stroke="#e2e8f0"
                strokeWidth="1"
              />
              <path d={areaPath} fill="url(#mskArea)" />
              <polyline
                fill="none"
                stroke="#1565c0"
                strokeWidth="2.2"
                points={polylinePoints}
              />
              {points.map((p, i) => (
                <g
                  key={p.label}
                  onMouseEnter={() => setHoveredIdx(i)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="cursor-pointer"
                >
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={hoveredIdx === i ? 5 : 3.5}
                    fill="#1565c0"
                    stroke="#ffffff"
                    strokeWidth="2"
                  />
                  <text
                    x={p.x}
                    y={chartH + 10}
                    textAnchor="middle"
                    fontSize="8.5"
                    fill="#64748b"
                  >
                    {p.label}
                  </text>
                </g>
              ))}
            </svg>
            <div className="flex items-center justify-between text-[10px] font-semibold text-slate-400 px-1 -mt-5 pointer-events-none">
              <span>0</span>
              <span>0</span>
            </div>
            {hoveredIdx !== null && points[hoveredIdx] && (
              <div className="mt-2 inline-flex items-center gap-3 px-2.5 py-1 rounded-md bg-slate-900 text-white text-[11px] font-semibold">
                <span>{points[hoveredIdx].label}</span>
                <span className="text-emerald-300">{points[hoveredIdx].count} Sipariş</span>
                <span className="text-sky-300">
                  {formatMoneyFull(points[hoveredIdx].revenueKurus)}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Satış Kanalları */}
        <div className="lg:col-span-3 admin-card p-5 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <h2 className="text-[15px] font-bold text-slate-900">Satış Kanalları</h2>
              <span className="admin-period-badge">{periodLabel}</span>
            </div>
            <div className="flex items-center justify-center gap-4 text-[11px] font-bold text-slate-600 pt-1">
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-600" />
                Sipariş ({stats.periodOrdersCount})
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#1d6ef2]" />
                Ciro
              </span>
            </div>
          </div>
          <div className="flex items-end justify-center gap-8 h-40 pt-4 border-b border-slate-100 pb-2">
            <div className="flex flex-col items-center gap-2">
              <div
                className="w-14 rounded-t bg-[#1d6ef2] transition-all"
                style={{
                  height: `${
                    stats.periodOrdersCount > 0
                      ? Math.max(24, Math.min(110, stats.periodOrdersCount * 22))
                      : 6
                  }px`,
                }}
              />
              <span className="text-[11px] font-semibold text-slate-600">
                Web Mağaza ({stats.periodOrdersCount})
              </span>
            </div>
            <div className="flex flex-col items-center gap-2">
              <div className="w-14 rounded-t bg-slate-200 h-1.5" />
              <span className="text-[11px] font-semibold text-slate-600">Pazaryeri (0)</span>
            </div>
          </div>
        </div>

        {/* Dönüşüm Oranları (5-Step Live Funnel) */}
        <div className="lg:col-span-3 admin-card p-5 space-y-3">
          <div className="flex items-center gap-1.5">
            <h2 className="text-[15px] font-bold text-slate-900">Dönüşüm Oranları</h2>
            <HelpCircle className="w-3.5 h-3.5 text-slate-300" />
            <span className="admin-period-badge">{periodLabel}</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-black text-slate-900 tabular-nums">
              %{stats.convRate}
            </span>
            <span className="text-[11px] font-semibold text-slate-400">Canlı Huni</span>
          </div>
          <div className="space-y-2.5 text-xs">
            {funnelSteps.map((step) => (
              <div key={step.label} className="space-y-1">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                  <span>{step.label}</span>
                  {step.showPct && (
                    <span className="text-slate-500 font-bold tabular-nums">
                      {formatPct(step.pct)}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-2.5 bg-slate-100 rounded overflow-hidden">
                    <div
                      className="h-full bg-[#1d6ef2] rounded transition-all"
                      style={{
                        width: `${step.count > 0 ? Math.max(4, step.pct) : 0}%`,
                      }}
                    />
                  </div>
                  <span className="text-[11px] font-extrabold text-slate-800 w-7 text-right tabular-nums">
                    {step.count}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Row 3: Ödeme Yöntemleri + Şeffaf Kargo Dağılımı + Trafik Kaynakları (giyimfirsatlari 1:1) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Ödeme Yöntemleri */}
        <div className="admin-card p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="text-[15px] font-bold text-slate-900">Ödeme Yöntemleri</h2>
              <span className="admin-period-badge">{periodLabel}</span>
            </div>
            <span className="text-[11px] font-semibold text-slate-400">
              {stats.periodOrdersCount} Sipariş
            </span>
          </div>

          <div className="flex items-center justify-around gap-4 py-2">
            <SvgDonut
              slices={stats.paymentSlices}
              centerValue={stats.periodOrdersCount}
              centerLabel="Sipariş"
              size={116}
              strokeWidth={14}
            />
            <div className="space-y-2 text-xs min-w-[145px]">
              {stats.paymentSlices.map((s) => (
                <div key={s.label} className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 font-semibold text-slate-700">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: s.color }}
                    />
                    {s.label}
                  </span>
                  <span className="font-bold text-slate-900 tabular-nums">
                    %{s.pct} <span className="text-slate-400 font-normal">({s.count})</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Şeffaf Kargo Dağılımı */}
        <div className="admin-card p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="text-[15px] font-bold text-slate-900">Şeffaf Kargo Dağılımı</h2>
              <span className="admin-period-badge">{periodLabel}</span>
            </div>
            <span className="text-[11px] font-semibold text-slate-400">Kargo Tercihi</span>
          </div>

          <div className="flex items-center justify-around gap-4 py-2">
            <SvgDonut
              slices={stats.shippingSlices}
              centerValue={
                stats.periodOrdersCount > 0
                  ? `%${stats.shippingSlices[0].pct}`
                  : "%0"
              }
              centerLabel="Şeffaf Kargo"
              size={116}
              strokeWidth={14}
            />
            <div className="space-y-2.5 text-xs min-w-[155px]">
              {stats.shippingSlices.map((s) => (
                <div key={s.label} className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 font-semibold text-slate-700">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: s.color }}
                    />
                    {s.label}
                  </span>
                  <span className="font-bold text-slate-900 tabular-nums">
                    %{s.pct} <span className="text-slate-400 font-normal">({s.count})</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Trafik Kaynakları */}
        <div className="admin-card p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="text-[15px] font-bold text-slate-900">Trafik Kaynakları</h2>
              <span className="admin-period-badge">{periodLabel}</span>
            </div>
            <span className="text-[11px] font-semibold text-slate-400">Canlı Kaynak</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[10.5px] font-bold text-slate-400 uppercase">
                  <th className="py-1.5 text-left">Kaynak</th>
                  <th className="py-1.5 text-right">Oturumlar</th>
                  <th className="py-1.5 text-right">Satış</th>
                  <th className="py-1.5 text-right">Dön. Oranı</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stats.trafficSources.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-slate-400">
                      Bu dönemde henüz trafik verisi yok.
                    </td>
                  </tr>
                ) : (
                  stats.trafficSources.map((src) => (
                    <tr key={src.name} className="hover:bg-slate-50/70">
                      <td className="py-2 font-semibold text-slate-800">{src.name}</td>
                      <td className="py-2 text-right font-bold text-slate-700 tabular-nums">
                        {src.sessions}
                      </td>
                      <td className="py-2 text-right font-bold text-emerald-700 tabular-nums">
                        {src.sales}
                      </td>
                      <td className="py-2 text-right font-bold text-blue-700 tabular-nums">
                        {formatPct(src.rate)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Row 4: Çok Satan Ürünler (giyimfirsatlari 1:1) */}
      <div className="admin-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-[15px] font-bold text-slate-900">Çok Satan Ürünler</h2>
            <span className="admin-period-badge">
              {stats.topOrdersAreFallback ? "Tüm Zamanlar" : periodLabel}
            </span>
          </div>
          {onGoProducts && (
            <button
              type="button"
              onClick={onGoProducts}
              className="text-xs font-bold text-[#1565c0] hover:underline cursor-pointer"
            >
              Tüm Ürünleri Yönet →
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase bg-slate-50/80">
                <th className="py-2.5 px-3 text-left">Ürün</th>
                <th className="py-2.5 px-3 text-left">Kategori</th>
                <th className="py-2.5 px-3 text-right">Satılan Adet</th>
                <th className="py-2.5 px-3 text-right">Birim Fiyat</th>
                <th className="py-2.5 px-3 text-right">Toplam Ciro Katkısı</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {stats.topProducts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400">
                    Henüz satışı gerçekleşmiş ürün bulunmuyor.
                  </td>
                </tr>
              ) : (
                stats.topProducts.map((item) => (
                  <tr key={item.productId} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-3">
                        {item.image ? (
                          <img
                            src={item.image}
                            alt={item.title}
                            className="w-9 h-11 rounded object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="w-9 h-11 rounded bg-slate-100 border border-slate-200 shrink-0" />
                        )}
                        <span className="font-bold text-slate-900 line-clamp-1">
                          {item.title}
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 font-medium">{item.category}</td>
                    <td className="py-2.5 px-3 text-right font-black text-slate-900 tabular-nums">
                      {item.qty} Adet
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold text-slate-700 tabular-nums">
                      {formatMoneyFull(item.unitPriceKurus)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-black text-emerald-700 tabular-nums">
                      {formatMoneyFull(item.revenueKurus)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
