"use client"

import React, { useMemo, useState } from "react"
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Eye,
  FileText,
  Filter,
  GitMerge,
  MessageCircle,
  Package,
  Printer,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Truck,
  X,
} from "lucide-react"
import { formatTRY } from "@/lib/format"
import type { ModaskopOrder, OrderStatus } from "@/lib/server-db"

type OrderTabKey =
  | "pending"
  | "preparing"
  | "shipped"
  | "delivered"
  | "returned"
  | "cancelled"
  | "all"
  | "payment_failed"

type CargoPillKey = "all" | "in_transit" | "problem" | "delivered" | "returned"

const STATUS_LABELS: Record<OrderStatus, string> = {
  new: "Onay Bekliyor",
  pending_approval: "Onay Bekliyor",
  approved: "Hazırlanıyor",
  preparing: "Hazırlanıyor",
  shipped: "Kargolandı",
  delivered: "Teslim Edildi",
  cancelled: "İptal Edildi",
  return_requested: "İade Talebi",
  returned: "İade Edildi",
}

const STATUS_BADGE_STYLE: Record<OrderStatus, string> = {
  new: "border-blue-300 bg-blue-50 text-blue-700",
  pending_approval: "border-blue-300 bg-blue-50 text-blue-700",
  approved: "border-indigo-300 bg-indigo-50 text-indigo-700",
  preparing: "border-indigo-300 bg-indigo-50 text-indigo-700",
  shipped: "border-amber-300 bg-amber-50 text-amber-700",
  delivered: "border-emerald-300 bg-emerald-50 text-emerald-700",
  cancelled: "border-rose-300 bg-rose-50 text-rose-700",
  return_requested: "border-rose-300 bg-rose-50 text-rose-700",
  returned: "border-rose-300 bg-rose-50 text-rose-700",
}

const PAYMENT_LABELS: Record<string, string> = {
  cod_cash: "Kapıda Nakit Ödeme",
  cod_card: "Kapıda Kredi Kartı ile Ödeme",
  paytr_online: "Online Kredi Kartı (PayTR)",
  bank_transfer: "Havale / EFT",
}

function normalizePhoneKey(phone: string): string {
  const digits = String(phone || "").replace(/\D/g, "")
  return digits.length >= 10 ? digits.slice(-10) : digits
}

function orderItemsSignature(order: ModaskopOrder): string {
  return order.items
    .map((it) => `${it.productId}|${it.size}|${it.color}|${it.quantity}`)
    .sort()
    .join(";;")
}

function formatDateTR(iso: string): string {
  try {
    const d = new Date(iso)
    const dd = String(d.getDate()).padStart(2, "0")
    const mm = String(d.getMonth() + 1).padStart(2, "0")
    const yyyy = d.getFullYear()
    const hh = String(d.getHours()).padStart(2, "0")
    const min = String(d.getMinutes()).padStart(2, "0")
    return `${dd}.${mm}.${yyyy} ${hh}:${min}`
  } catch {
    return iso
  }
}

export function AdminOrdersTab({
  orders,
  initialSearch,
  onRefresh,
  onNotify,
}: {
  orders: ModaskopOrder[]
  initialSearch: string
  onRefresh: () => Promise<void>
  onNotify: (msg: string) => void
}) {
  const [activeTab, setActiveTab] = useState<OrderTabKey>("all")
  const [cargoPill, setCargoPill] = useState<CargoPillKey>("all")
  const [search, setSearch] = useState(initialSearch)
  const [paymentFilter, setPaymentFilter] = useState<string>("all")
  const [filterOpen, setFilterOpen] = useState(false)
  const [bulkMenuOpen, setBulkMenuOpen] = useState(false)
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([])
  const [busyAction, setBusyAction] = useState<string | null>(null)
  const [detailOrder, setDetailOrder] = useState<ModaskopOrder | null>(null)
  const [printOrders, setPrintOrders] = useState<ModaskopOrder[] | null>(null)

  const orderAlerts = useMemo(() => {
    const openOrders = orders.filter(
      (o) => o.status !== "cancelled" && o.status !== "delivered" && o.status !== "returned"
    )
    const byPhone = new Map<string, ModaskopOrder[]>()
    for (const o of openOrders) {
      const key = normalizePhoneKey(o.customer.phone)
      if (!key) continue
      const list = byPhone.get(key) || []
      list.push(o)
      byPhone.set(key, list)
    }
    const alerts = new Map<
      string,
      { type: "duplicate" | "multi"; groupIds: string[]; otherNumbers: string[] }
    >()
    for (const group of byPhone.values()) {
      if (group.length < 2) continue
      const groupIds = group.map((x) => x.id)
      for (const o of group) {
        const sig = orderItemsSignature(o)
        const oTime = new Date(o.createdAt).getTime()
        const isDup = group.some((other) => {
          if (other.id === o.id) return false
          const diffMs = Math.abs(oTime - new Date(other.createdAt).getTime())
          return orderItemsSignature(other) === sig && diffMs <= 24 * 60 * 60 * 1000
        })
        alerts.set(o.id, {
          type: isDup ? "duplicate" : "multi",
          groupIds,
          otherNumbers: group.filter((x) => x.id !== o.id).map((x) => `#${x.orderNumber}`),
        })
      }
    }
    return alerts
  }, [orders])

  const counts = useMemo(() => {
    const preparing = orders.filter(
      (o) => o.status === "approved" || o.status === "preparing"
    ).length
    const inTransit = orders.filter((o) => o.status === "shipped").length
    const problem = orders.filter((o) => o.status === "return_requested").length
    const delivered = orders.filter((o) => o.status === "delivered").length
    const returned = orders.filter((o) => o.status === "returned").length
    return {
      total: orders.length,
      preparing,
      inTransit,
      problem,
      delivered,
      returned,
    }
  }, [orders])

  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase("tr-TR")
    return orders.filter((o) => {
      if (activeTab === "pending" && o.status !== "new" && o.status !== "pending_approval")
        return false
      if (activeTab === "preparing" && o.status !== "approved" && o.status !== "preparing")
        return false
      if (activeTab === "shipped" && o.status !== "shipped") return false
      if (activeTab === "delivered" && o.status !== "delivered") return false
      if (activeTab === "returned" && o.status !== "returned" && o.status !== "return_requested")
        return false
      if (activeTab === "cancelled" && o.status !== "cancelled") return false
      if (activeTab === "payment_failed" && o.paymentStatus !== "failed") return false

      if (cargoPill === "in_transit" && o.status !== "shipped") return false
      if (cargoPill === "problem" && o.status !== "return_requested") return false
      if (cargoPill === "delivered" && o.status !== "delivered") return false
      if (cargoPill === "returned" && o.status !== "returned") return false

      if (paymentFilter !== "all" && o.paymentMethod !== paymentFilter) return false

      if (q) {
        const hay = `${o.orderNumber} ${o.customer.fullName} ${o.customer.phone} ${o.customer.city} ${o.customer.district} ${o.shipping.trackingNumber || ""}`.toLocaleLowerCase(
          "tr-TR"
        )
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [orders, activeTab, cargoPill, paymentFilter, search])

  const toggleSelectAll = (checked: boolean) => {
    setSelectedOrderIds(checked ? filtered.map((o) => o.id) : [])
  }

  const updateSingleStatus = async (orderId: string, status: OrderStatus) => {
    setBusyAction(orderId)
    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      })
      if (res.ok) {
        onNotify(`Sipariş "${STATUS_LABELS[status]}" olarak güncellendi.`)
        await onRefresh()
        if (detailOrder?.id === orderId) {
          setDetailOrder((cur) => (cur ? { ...cur, status } : null))
        }
      }
    } finally {
      setBusyAction(null)
    }
  }

  const bulkStatus = async (status: OrderStatus) => {
    setBulkMenuOpen(false)
    if (selectedOrderIds.length === 0) {
      onNotify("Önce sipariş seçin.")
      return
    }
    setBusyAction(status)
    try {
      const res = await fetch("/api/admin/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "bulk_order_status",
          payload: { orderIds: selectedOrderIds, status },
        }),
      })
      if (res.ok) {
        onNotify(`${selectedOrderIds.length} sipariş "${STATUS_LABELS[status]}" olarak güncellendi.`)
        setSelectedOrderIds([])
        await onRefresh()
      }
    } finally {
      setBusyAction(null)
    }
  }

  const mergeOrders = async (ids: string[]) => {
    setBulkMenuOpen(false)
    if (ids.length < 2) {
      onNotify("Birleştirmek için en az 2 sipariş seçin.")
      return
    }
    const targets = ids
      .map((id) => orders.find((o) => o.id === id))
      .filter((o): o is ModaskopOrder => Boolean(o))
    const withTrack = targets.filter((o) => o.shipping.trackingNumber)
    const msg =
      withTrack.length > 0
        ? `${targets.length} sipariş tek kargoda birleştirilecek.\n\nDİKKAT: Şu siparişlerde mevcut kargo barkodu var:\n${withTrack
            .map((o) => `#${o.orderNumber} (${o.shipping.trackingNumber})`)
            .join(", ")}\n\nEski barkodları kargo panelinden iptal etmeyi unutmayın. Devam edilsin mi?`
        : `${targets.length} sipariş tek kargoda birleştirilsin mi? Eski siparişler iptal/birleştirildi olarak işaretlenecektir.`

    if (!window.confirm(msg)) return

    setBusyAction("merge")
    try {
      const res = await fetch("/api/admin/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "merge_orders",
          payload: { orderIds: ids },
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.ok) {
        onNotify(data.error || "Siparişler birleştirilemedi.")
        return
      }
      setSelectedOrderIds([])
      if (data.barcodeWarnings && data.barcodeWarnings.length > 0) {
        window.alert(
          `Siparişler #${data.order.orderNumber} olarak birleştirildi!\n\nUyarılar:\n- ${data.barcodeWarnings.join("\n- ")}`
        )
      }
      onNotify(`Siparişler #${data.order.orderNumber} olarak tek kargoda birleştirildi.`)
      await onRefresh()
    } finally {
      setBusyAction(null)
    }
  }

  const sendToKargoNova = async (ids: string[]) => {
    setBulkMenuOpen(false)
    if (ids.length === 0) {
      onNotify("Önce KargoNOVA'ya gönderilecek siparişi seçin.")
      return
    }
    setBusyAction("kargonova")
    try {
      const res = await fetch("/api/admin/kargonova", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "send", orderIds: ids }),
      })
      const data = await res.json()
      const errs = (data.results || [])
        .filter((r: { ok: boolean }) => !r.ok)
        .map((r: { orderNumber: string; error?: string }) => `#${r.orderNumber}: ${r.error}`)
      if (data.sentCount > 0) {
        onNotify(`${data.sentCount} sipariş KargoNOVA'ya gönderildi!`)
      } else {
        onNotify(errs[0] || "KargoNOVA gönderimi başarısız.")
      }
      await onRefresh()
    } finally {
      setBusyAction(null)
    }
  }

  const syncKargoNova = async () => {
    setBusyAction("sync")
    try {
      const res = await fetch("/api/admin/kargonova", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "sync" }),
      })
      const data = await res.json()
      onNotify(
        data.ok
          ? `Kargo durumları güncellendi (${data.updated || 0} güncelleme).`
          : data.error || "Kargo durum güncelleme başarısız."
      )
      await onRefresh()
    } finally {
      setBusyAction(null)
    }
  }

  const topTabs: Array<{ id: OrderTabKey; label: string; badge?: number }> = [
    { id: "pending", label: "Onay Bekleyenler" },
    { id: "preparing", label: "Hazırlananlar", badge: counts.preparing },
    { id: "shipped", label: "Kargolananlar" },
    { id: "delivered", label: "Teslim Edilenler" },
    { id: "returned", label: "İade Edilenler" },
    { id: "cancelled", label: "İptal Edilenler" },
    { id: "all", label: "Tüm Siparişler" },
    { id: "payment_failed", label: "Ödeme Hatası Alınanlar" },
  ]

  const getNextAction = (order: ModaskopOrder): { label: string; nextStatus: OrderStatus } => {
    if (order.status === "new" || order.status === "pending_approval") {
      return { label: "Onayla", nextStatus: "approved" }
    }
    if (order.status === "approved" || order.status === "preparing") {
      return { label: "Kargola", nextStatus: "shipped" }
    }
    return { label: "Teslim Et", nextStatus: "delivered" }
  }

  return (
    <div className="space-y-4">
      {/* 1. Üst Beyaz Sipariş Yönetimi Alt Menüsü (cizgibutik birebir) */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 flex items-center gap-6 overflow-x-auto">
        <span className="text-sm font-extrabold text-slate-900 py-3 whitespace-nowrap">
          Sipariş Yönetimi
        </span>
        {topTabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`py-3 text-xs font-bold border-b-2 transition whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer ${
              activeTab === t.id
                ? "border-[#1565c0] text-[#1565c0]"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            <span>{t.label}</span>
            {t.badge !== undefined && t.badge > 0 && (
              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-extrabold inline-flex items-center justify-center">
                {t.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* 2. Filtreler, Hızlı Ara ve Toplu İşlemler Satırı */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <button
              type="button"
              onClick={() => setFilterOpen((v) => !v)}
              className="h-9 px-3.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-2 cursor-pointer"
            >
              <Filter className="w-3.5 h-3.5" />
              Filtreler
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>
            {filterOpen && (
              <div className="absolute left-0 mt-1.5 w-56 rounded-xl bg-white border border-slate-200 shadow-xl p-3 z-40 text-xs space-y-2">
                <div className="font-extrabold text-slate-800">Ödeme Yöntemi</div>
                {[
                  { id: "all", label: "Tümü" },
                  { id: "cod_cash", label: "Kapıda Nakit" },
                  { id: "cod_card", label: "Kapıda Kredi Kartı" },
                  { id: "paytr_online", label: "PayTR Online" },
                  { id: "bank_transfer", label: "Havale / EFT" },
                ].map((pf) => (
                  <button
                    key={pf.id}
                    type="button"
                    onClick={() => {
                      setPaymentFilter(pf.id)
                      setFilterOpen(false)
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer ${
                      paymentFilter === pf.id
                        ? "bg-blue-50 text-[#1565c0] font-bold"
                        : "text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {pf.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Hızlı ara.."
              className="h-9 pl-8 pr-3 rounded-lg bg-white border border-slate-200 text-xs w-64 focus:outline-none focus:border-[#1565c0]"
            />
          </div>

          {selectedOrderIds.length > 0 && (
            <span className="px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-[#1565c0] text-xs font-extrabold">
              {selectedOrderIds.length} sipariş seçili
            </span>
          )}
        </div>

        {/* Sağ: Toplu İşlemler Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setBulkMenuOpen((v) => !v)}
            className="h-9 px-3.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-2 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Toplu İşlemler
            {selectedOrderIds.length > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-[#1565c0] text-white text-[10px]">
                {selectedOrderIds.length}
              </span>
            )}
          </button>
          {bulkMenuOpen && (
            <div className="absolute right-0 mt-1.5 w-60 rounded-xl bg-white border border-slate-200 shadow-xl overflow-hidden z-40 text-xs">
              <button
                type="button"
                disabled={selectedOrderIds.length < 2}
                onClick={() => mergeOrders(selectedOrderIds)}
                className="w-full px-4 py-2.5 text-left font-extrabold text-violet-700 hover:bg-violet-50 disabled:opacity-40 flex items-center gap-2 cursor-pointer"
              >
                <GitMerge className="w-3.5 h-3.5" /> Tek Kargoda Birleştir (
                {selectedOrderIds.length})
              </button>
              <button
                type="button"
                onClick={() => bulkStatus("approved")}
                className="w-full px-4 py-2.5 text-left font-bold text-slate-700 hover:bg-slate-50 border-t border-slate-100 flex items-center gap-2 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5 text-blue-600" /> Seçilenleri Onayla / Hazırla
              </button>
              <button
                type="button"
                onClick={() => sendToKargoNova(selectedOrderIds)}
                className="w-full px-4 py-2.5 text-left font-bold text-slate-700 hover:bg-slate-50 border-t border-slate-100 flex items-center gap-2 cursor-pointer"
              >
                <Truck className="w-3.5 h-3.5 text-amber-600" /> KargoNOVA&apos;ya Gönder
              </button>
              <button
                type="button"
                onClick={() => bulkStatus("delivered")}
                className="w-full px-4 py-2.5 text-left font-bold text-slate-700 hover:bg-slate-50 border-t border-slate-100 flex items-center gap-2 cursor-pointer"
              >
                <Package className="w-3.5 h-3.5 text-emerald-600" /> Seçilenleri Teslim Et
              </button>
              <button
                type="button"
                onClick={() => {
                  setBulkMenuOpen(false)
                  const list =
                    selectedOrderIds.length > 0
                      ? filtered.filter((o) => selectedOrderIds.includes(o.id))
                      : filtered.slice(0, 10)
                  if (list.length === 0) {
                    onNotify("Yazdırılacak sipariş yok.")
                    return
                  }
                  setPrintOrders(list)
                }}
                className="w-full px-4 py-2.5 text-left font-bold text-slate-700 hover:bg-slate-50 border-t border-slate-100 flex items-center gap-2 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 text-slate-600" /> Seçilenleri Yazdır (Fiş)
              </button>
              <button
                type="button"
                onClick={() => bulkStatus("cancelled")}
                className="w-full px-4 py-2.5 text-left font-bold text-rose-600 hover:bg-rose-50 border-t border-slate-100 flex items-center gap-2 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" /> Seçilenleri İptal Et
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 3. Canlı Kargo Takip Çubuğu (cizgibutik birebir) */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold text-slate-600 mr-1">Canlı Kargo Takip:</span>
          {[
            {
              key: "all" as const,
              label: `Tümü (${counts.total})`,
              activeCls: "bg-slate-900 text-white border-slate-900",
              idleCls: "bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200",
            },
            {
              key: "in_transit" as const,
              label: `Dağıtımda (${counts.inTransit})`,
              activeCls: "bg-blue-600 text-white border-blue-600",
              idleCls: "bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100",
            },
            {
              key: "problem" as const,
              label: `Sorunlu (${counts.problem})`,
              activeCls: "bg-amber-500 text-white border-amber-500",
              idleCls: "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100",
            },
            {
              key: "delivered" as const,
              label: `Teslim Edildi (${counts.delivered})`,
              activeCls: "bg-emerald-600 text-white border-emerald-600",
              idleCls: "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100",
            },
            {
              key: "returned" as const,
              label: `İade (${counts.returned})`,
              activeCls: "bg-rose-600 text-white border-rose-600",
              idleCls: "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100",
            },
          ].map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => setCargoPill(p.key)}
              className={`h-7 px-3 rounded-full border text-[11px] font-bold transition cursor-pointer ${
                cargoPill === p.key ? p.activeCls : p.idleCls
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={busyAction === "sync"}
          onClick={syncKargoNova}
          className="h-8 px-3.5 rounded-lg bg-[#6099ea] hover:bg-[#3b82f6] disabled:opacity-70 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${busyAction === "sync" ? "animate-spin" : ""}`} />
          {busyAction === "sync" ? "Kargolar Güncelleniyor..." : "Kargoları Güncelle"}
        </button>
      </div>

      {/* 4. Sipariş Tablosu (cizgibutik 8 Sütun Birebir) */}
      <div className="admin-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50/90 border-b border-slate-200 text-[11.5px] font-bold text-slate-600">
              <tr>
                <th className="p-3.5 w-10">
                  <input
                    type="checkbox"
                    checked={filtered.length > 0 && selectedOrderIds.length === filtered.length}
                    onChange={(e) => toggleSelectAll(e.target.checked)}
                    className="w-4 h-4 accent-[#1565c0] rounded cursor-pointer"
                  />
                </th>
                <th className="p-3.5">Sipariş Bilgileri</th>
                <th className="p-3.5">Müşteri Bilgileri</th>
                <th className="p-3.5">Tutar</th>
                <th className="p-3.5 text-center">Durum</th>
                <th className="p-3.5">Kargo</th>
                <th className="p-3.5">Tarih</th>
                <th className="p-3.5 text-center">Yazdır</th>
                <th className="p-3.5 text-center">İşlemler</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-12 text-center text-sm text-slate-500">
                    Bu filtrede sipariş bulunmuyor.
                  </td>
                </tr>
              ) : (
                filtered.map((order) => {
                  const alertInfo = orderAlerts.get(order.id)
                  const nextAct = getNextAction(order)
                  const isSelected = selectedOrderIds.includes(order.id)
                  return (
                    <tr
                      key={order.id}
                      className={`hover:bg-slate-50/80 transition ${
                        isSelected
                          ? "bg-blue-50/30"
                          : alertInfo
                          ? alertInfo.type === "duplicate"
                            ? "bg-rose-50/40"
                            : "bg-amber-50/40"
                          : ""
                      }`}
                    >
                      <td className="p-3.5">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={(e) =>
                            setSelectedOrderIds((cur) =>
                              e.target.checked
                                ? [...cur, order.id]
                                : cur.filter((id) => id !== order.id)
                            )
                          }
                          className="w-4 h-4 accent-[#1565c0] rounded cursor-pointer"
                        />
                      </td>
                      <td className="p-3.5">
                        <button
                          type="button"
                          onClick={() => setDetailOrder(order)}
                          className="font-mono font-bold text-[#1565c0] hover:underline cursor-pointer"
                        >
                          {order.orderNumber}
                        </button>
                        <div className="text-[11px] text-slate-500 mt-0.5">MODASKOP</div>
                        {alertInfo && (
                          <div className="mt-1 flex flex-wrap items-center gap-1">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold inline-flex items-center gap-1 ${
                                alertInfo.type === "duplicate"
                                  ? "bg-rose-100 text-rose-700"
                                  : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              <AlertTriangle className="w-3 h-3" />
                              {alertInfo.type === "duplicate"
                                ? "Mükerrer Sipariş"
                                : `${alertInfo.groupIds.length} Açık Sipariş`}
                            </span>
                            <button
                              type="button"
                              onClick={() => mergeOrders(alertInfo.groupIds)}
                              className="px-1.5 py-0.5 rounded bg-violet-600 hover:bg-violet-700 text-white text-[10px] font-bold cursor-pointer"
                            >
                              Birleştir
                            </button>
                          </div>
                        )}
                        {order.mergedFrom && order.mergedFrom.length > 0 && (
                          <div className="mt-1 text-[10px] font-bold text-violet-700">
                            🔗 Birleştirildi ({order.mergedFrom.join(", ")})
                          </div>
                        )}
                        {order.mergedInto && (
                          <div className="mt-1 text-[10px] font-bold text-slate-400">
                            ↪ #{order.mergedInto} içine birleştirildi
                          </div>
                        )}
                      </td>
                      <td className="p-3.5">
                        <div className="font-bold text-slate-900">{order.customer.fullName}</div>
                        <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                          {order.customer.phone}
                        </div>
                      </td>
                      <td className="p-3.5 tabular-nums">
                        <div className="font-extrabold text-slate-900">
                          {formatTRY(order.pricing.grandTotalKurus)}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {PAYMENT_LABELS[order.paymentMethod] || order.paymentMethod}
                        </div>
                      </td>
                      <td className="p-3.5 text-center">
                        <span
                          className={`inline-flex items-center justify-center px-3 py-1 rounded-md border text-[11px] font-bold whitespace-nowrap ${
                            STATUS_BADGE_STYLE[order.status]
                          }`}
                        >
                          {STATUS_LABELS[order.status]}
                        </span>
                      </td>
                      <td className="p-3.5">
                        <div className="font-semibold text-slate-800">
                          {order.shipping.carrier || "Kargo"}
                        </div>
                        {order.shipping.trackingNumber && (
                          <div className="text-[10.5px] font-mono text-emerald-700 font-bold mt-0.5">
                            {order.shipping.trackingNumber}
                          </div>
                        )}
                      </td>
                      <td className="p-3.5 text-slate-600 font-mono whitespace-nowrap">
                        {formatDateTR(order.createdAt)}
                      </td>
                      <td className="p-3.5">
                        <div className="flex items-center justify-center gap-2 text-slate-700">
                          <button
                            type="button"
                            title="E-Fatura / E-Arşiv"
                            onClick={() => onNotify(`#${order.orderNumber} E-Arşiv özeti hazır.`)}
                            className="w-6 h-6 rounded hover:bg-slate-100 font-black text-xs flex items-center justify-center cursor-pointer"
                          >
                            e
                          </button>
                          <button
                            type="button"
                            title="Kargo Fişi Yazdır"
                            onClick={() => setPrintOrders([order])}
                            className="w-6 h-6 rounded hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="KargoNOVA Gönder / Barkod"
                            onClick={() => sendToKargoNova([order.id])}
                            className="w-6 h-6 rounded hover:bg-slate-100 relative flex items-center justify-center cursor-pointer"
                          >
                            <Truck className="w-3.5 h-3.5" />
                            {order.shipping.trackingNumber && (
                              <span className="absolute -top-0.5 -right-0.5 text-[9px] text-emerald-600 font-black">
                                ✓
                              </span>
                            )}
                          </button>
                          <button
                            type="button"
                            title="Toplu Fiş"
                            onClick={() => setPrintOrders([order])}
                            className="w-6 h-6 rounded hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                      <td className="p-3.5">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDetailOrder(order)}
                            title="Sipariş Detayı"
                            className="w-7 h-7 rounded-md bg-violet-600 hover:bg-violet-700 text-white flex items-center justify-center cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={
                              busyAction !== null ||
                              order.status === "delivered" ||
                              order.status === "cancelled"
                            }
                            onClick={() => updateSingleStatus(order.id, nextAct.nextStatus)}
                            className="h-7 px-3 rounded-md bg-[#10b981] hover:bg-[#059669] disabled:opacity-45 text-white text-[11px] font-extrabold whitespace-nowrap cursor-pointer"
                          >
                            {nextAct.label}
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Sipariş Detay Modalı */}
      {detailOrder && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          onClick={() => setDetailOrder(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-2xl w-full max-h-[88vh] overflow-y-auto p-6 space-y-4 shadow-2xl text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <div className="text-base font-extrabold text-slate-900 font-mono">
                  #{detailOrder.orderNumber}
                </div>
                <div className="text-[11px] text-slate-500">
                  {formatDateTR(detailOrder.createdAt)} ·{" "}
                  {PAYMENT_LABELS[detailOrder.paymentMethod] || detailOrder.paymentMethod}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={detailOrder.status}
                  onChange={(e) =>
                    updateSingleStatus(detailOrder.id, e.target.value as OrderStatus)
                  }
                  className="h-8 px-2.5 rounded-lg border border-slate-300 font-bold"
                >
                  {Object.entries(STATUS_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setDetailOrder(null)}
                  className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="space-y-1">
                <div>
                  <span className="text-slate-500">Alıcı:</span>{" "}
                  <strong className="text-slate-900">{detailOrder.customer.fullName}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Telefon:</span>{" "}
                  <strong className="font-mono text-slate-900">{detailOrder.customer.phone}</strong>
                </div>
                <div>
                  <span className="text-slate-500">İl / İlçe:</span>{" "}
                  <strong>
                    {detailOrder.customer.district} / {detailOrder.customer.city}
                  </strong>
                </div>
              </div>
              <div className="space-y-1">
                <div>
                  <span className="text-slate-500">Adres:</span>{" "}
                  <span className="text-slate-800">
                    {detailOrder.customer.neighborhood} {detailOrder.customer.address}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Genel Toplam:</span>{" "}
                  <strong className="text-emerald-700 text-sm">
                    {formatTRY(detailOrder.pricing.grandTotalKurus)}
                  </strong>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="font-extrabold text-slate-700 uppercase text-[11px]">
                Sipariş Ürünleri ({detailOrder.items.length} Satır)
              </div>
              {detailOrder.items.map((it, idx) => (
                <div
                  key={`${it.variantId}-${idx}`}
                  className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={it.image || "/products/prod-01.jpg"}
                      alt={it.title}
                      className="w-10 h-12 rounded object-cover border border-slate-200 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 truncate">{it.title}</div>
                      <div className="text-[11px] text-slate-500">
                        Renk: {it.color} · Beden:{" "}
                        <strong className="text-[#1565c0]">{it.size}</strong> · Adet: {it.quantity}
                      </div>
                    </div>
                  </div>
                  <div className="font-extrabold text-slate-900 tabular-nums shrink-0">
                    {formatTRY(it.lineFinalTotalKurus)}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
              <a
                href={`https://wa.me/${detailOrder.customer.phone.replace(/\D/g, "")}?text=${encodeURIComponent(
                  `Merhaba ${detailOrder.customer.fullName}, #${detailOrder.orderNumber} numaralı MODASKOP siparişiniz (${formatTRY(
                    detailOrder.pricing.grandTotalKurus
                  )}) hazırlanmaktadır.`
                )}`}
                target="_blank"
                rel="noreferrer"
                className="h-9 px-3.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 font-bold inline-flex items-center gap-1.5"
              >
                <MessageCircle className="w-4 h-4" /> WhatsApp Teyit
              </a>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => sendToKargoNova([detailOrder.id])}
                  className="h-9 px-3.5 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[#1565c0] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Truck className="w-4 h-4" /> KargoNOVA&apos;ya Gönder
                </button>
                <button
                  type="button"
                  onClick={() => setPrintOrders([detailOrder])}
                  className="h-9 px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-4 h-4" /> Kargo Fişi Yazdır
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* A5 Print Packing Slip Modal */}
      {printOrders && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={() => setPrintOrders(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {printOrders.map((ord) => (
              <div
                key={ord.id}
                className="border-2 border-slate-900 rounded-xl p-5 space-y-3 text-xs"
              >
                <div className="flex items-center justify-between border-b-2 border-slate-900 pb-3">
                  <div>
                    <div className="text-lg font-black tracking-[0.16em]">MODASKOP</div>
                    <div className="text-[11px] text-slate-500">
                      Kargo: {ord.shipping.carrier} · Şeffaf Paket
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono font-extrabold text-sm">#{ord.orderNumber}</div>
                    <div className="text-[11px] text-slate-500">
                      {formatDateTR(ord.createdAt)}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="font-bold text-slate-500">ALICI</div>
                    <div className="font-extrabold text-sm">{ord.customer.fullName}</div>
                    <div className="font-mono">{ord.customer.phone}</div>
                    <div>
                      {ord.customer.neighborhood} {ord.customer.address}
                    </div>
                    <div className="font-bold">
                      {ord.customer.district} / {ord.customer.city}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-slate-500">ÖDEME</div>
                    <div className="font-bold">
                      {PAYMENT_LABELS[ord.paymentMethod] || ord.paymentMethod}
                    </div>
                    <div className="text-xl font-black text-emerald-700 mt-2">
                      {formatTRY(ord.pricing.grandTotalKurus)}
                    </div>
                  </div>
                </div>
                <div className="border-t border-slate-300 pt-2 space-y-1">
                  {ord.items.map((it, idx) => (
                    <div key={`${it.variantId}-${idx}`} className="flex justify-between">
                      <span>
                        {idx + 1}. {it.title} ({it.color} / <strong>{it.size}</strong>) ×{" "}
                        {it.quantity}
                      </span>
                      <span className="font-mono font-bold">
                        {formatTRY(it.lineFinalTotalKurus)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPrintOrders(null)}
                className="h-9 px-4 rounded-lg border border-slate-300 text-xs font-bold cursor-pointer"
              >
                Kapat
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="h-9 px-4 rounded-lg bg-slate-900 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4" /> Yazdır
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
