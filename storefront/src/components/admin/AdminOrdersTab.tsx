"use client"

import React, { useMemo, useState } from "react"
import {
  AlertTriangle,
  Check,
  GitMerge,
  MessageCircle,
  Package,
  Printer,
  RefreshCw,
  Rocket,
  Truck,
} from "lucide-react"
import { formatTRY } from "@/lib/format"
import type { ModaskopOrder, OrderStatus } from "@/lib/server-db"

const STATUS_LABELS: Record<OrderStatus, string> = {
  new: "Yeni Sipariş",
  pending_approval: "Onay Bekliyor",
  approved: "Onaylandı",
  preparing: "Hazırlanıyor",
  shipped: "Şeffaf Kargoda",
  delivered: "Teslim Edildi",
  cancelled: "İptal",
  return_requested: "İade Talebi",
  returned: "İade Edildi",
}

const PAYMENT_LABELS: Record<string, string> = {
  cod_cash: "Kapıda Nakit",
  cod_card: "Kapıda Kredi Kartı",
  paytr_online: "PayTR Online Kart",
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
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [search, setSearch] = useState(initialSearch)
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([])
  const [busyAction, setBusyAction] = useState<string | null>(null)
  const [printOrders, setPrintOrders] = useState<ModaskopOrder[] | null>(null)

  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase("tr-TR")
    return orders.filter((o) => {
      if (statusFilter !== "all" && o.status !== statusFilter) return false
      if (q) {
        const hay = `${o.orderNumber} ${o.customer.fullName} ${o.customer.phone} ${o.customer.city} ${o.customer.district}`.toLocaleLowerCase(
          "tr-TR"
        )
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [orders, statusFilter, search])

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

  const mergeOrders = async (ids: string[]) => {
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

  const toggleSelectAll = (checked: boolean) => {
    setSelectedOrderIds(checked ? filtered.map((o) => o.id) : [])
  }

  const updateSingleStatus = async (orderId: string, status: OrderStatus) => {
    const res = await fetch(`/api/admin/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    })
    if (res.ok) {
      onNotify("Sipariş durumu güncellendi.")
      await onRefresh()
    }
  }

  const bulkStatus = async (status: OrderStatus) => {
    if (selectedOrderIds.length === 0) {
      onNotify("Önce sipariş seçin.")
      return
    }
    setBusyAction(status)
    const res = await fetch("/api/admin/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "bulk_order_status",
        payload: { orderIds: selectedOrderIds, status },
      }),
    })
    setBusyAction(null)
    if (res.ok) {
      onNotify(`${selectedOrderIds.length} sipariş güncellendi.`)
      setSelectedOrderIds([])
      await onRefresh()
    }
  }

  const sendToKargoNova = async (ids: string[]) => {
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
          ? `Kargo durumları senkronize edildi (${data.updated || 0} güncelleme).`
          : data.error || "Kargo durum güncelleme başarısız."
      )
      await onRefresh()
    } finally {
      setBusyAction(null)
    }
  }

  return (
    <div className="space-y-4">
      {/* Filter Pills + Search (5. Görsel birebir) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "all", label: "Tümü" },
            { id: "new", label: "Yeni Bekleyen" },
            { id: "approved", label: "Onaylandı" },
            { id: "shipped", label: "Şeffaf Kargoda" },
            { id: "delivered", label: "Teslim Edildi" },
            { id: "cancelled", label: "İptal" },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                statusFilter === f.id
                  ? "bg-[#1565c0] text-white shadow-xs"
                  : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Sipariş No, Müşteri veya Telefon ara..."
          className="h-9 px-3.5 rounded-lg bg-white border border-slate-200 text-xs w-64 focus:outline-none focus:border-[#1565c0]"
        />
      </div>

      {/* Bulk Action Bar (5. Görsel birebir — SİL BUTONU YOK!) */}
      <div className="admin-card px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
          <input
            type="checkbox"
            checked={filtered.length > 0 && selectedOrderIds.length === filtered.length}
            onChange={(e) => toggleSelectAll(e.target.checked)}
            className="w-4 h-4 accent-[#1565c0]"
          />
          <span>Tümünü Seç ({filtered.length} Sipariş)</span>
        </label>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            disabled={busyAction !== null || selectedOrderIds.length < 2}
            onClick={() => mergeOrders(selectedOrderIds)}
            className={`h-8 px-3 rounded-lg font-extrabold inline-flex items-center gap-1 transition ${
              selectedOrderIds.length >= 2
                ? "bg-violet-600 hover:bg-violet-700 text-white cursor-pointer"
                : "bg-slate-100 text-slate-400 cursor-not-allowed"
            }`}
          >
            <GitMerge className="w-3.5 h-3.5" /> Tek Kargoda Birleştir
            {selectedOrderIds.length >= 2 ? ` (${selectedOrderIds.length})` : ""}
          </button>
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => bulkStatus("approved")}
            className="h-8 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" /> Onayla
          </button>
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => bulkStatus("shipped")}
            className="h-8 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Truck className="w-3.5 h-3.5" /> Seçilenleri Kargola
          </button>
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => sendToKargoNova(selectedOrderIds)}
            className="h-8 px-3 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-[#1565c0] font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Rocket className="w-3.5 h-3.5 text-rose-500" /> KargoNOVA&apos;ya Gönder
          </button>
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={syncKargoNova}
            className="h-8 px-3 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Kargo Durumlarını Güncelle
          </button>
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => bulkStatus("delivered")}
            className="h-8 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Package className="w-3.5 h-3.5" /> Teslim Edildi
          </button>
          <button
            type="button"
            onClick={() => {
              const list =
                selectedOrderIds.length > 0
                  ? filtered.filter((o) => selectedOrderIds.includes(o.id))
                  : filtered.slice(0, 5)
              if (list.length === 0) {
                onNotify("Yazdırılacak sipariş yok.")
                return
              }
              setPrintOrders(list)
            }}
            className="h-8 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" /> Seçilenleri Yazdır
          </button>
        </div>
      </div>

      {/* Order Cards (5. Görsel birebir) */}
      {filtered.length === 0 ? (
        <div className="admin-card p-12 text-center text-sm text-slate-500">
          Henüz sipariş bulunmuyor. Mağazadan verilen siparişler burada KargoNOVA, WhatsApp Teyit ve
          Kargo Fişi butonlarıyla birlikte anında listelenir.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((order) => {
            const alertInfo = orderAlerts.get(order.id)
            return (
            <div
              key={order.id}
              className={`admin-card p-5 space-y-4 ${
                alertInfo
                  ? alertInfo.type === "duplicate"
                    ? "border-rose-300"
                    : "border-amber-300"
                  : ""
              }`}
            >
              {alertInfo && (
                <div
                  className={`rounded-xl px-3.5 py-2.5 border flex flex-wrap items-center justify-between gap-2 text-xs ${
                    alertInfo.type === "duplicate"
                      ? "bg-rose-50 border-rose-200 text-rose-800"
                      : "bg-amber-50 border-amber-200 text-amber-900"
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-bold">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    {alertInfo.type === "duplicate" ? (
                      <span>
                        <strong>Mükerrer Sipariş Şüphesi:</strong> Aynı müşteri son 24 saatte aynı
                        ürünlerle {alertInfo.groupIds.length} açık sipariş vermiş (
                        {alertInfo.otherNumbers.join(", ")}).
                      </span>
                    ) : (
                      <span>
                        <strong>Aynı Müşterinin Başka Açık Siparişi Var:</strong> Toplam{" "}
                        {alertInfo.groupIds.length} açık sipariş (
                        {alertInfo.otherNumbers.join(", ")}). Tek kargoda birleştirebilirsiniz.
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => mergeOrders(alertInfo.groupIds)}
                      className="h-7 px-2.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <GitMerge className="w-3 h-3" /> Tek Kargoda Birleştir (
                      {alertInfo.groupIds.length})
                    </button>
                    {alertInfo.type === "duplicate" && (
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => updateSingleStatus(order.id, "cancelled")}
                        className="h-7 px-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer"
                      >
                        Bu Siparişi İptal Et
                      </button>
                    )}
                  </div>
                </div>
              )}
              {/* Top Row */}
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="checkbox"
                      checked={selectedOrderIds.includes(order.id)}
                      onChange={(e) =>
                        setSelectedOrderIds((cur) =>
                          e.target.checked
                            ? [...cur, order.id]
                            : cur.filter((id) => id !== order.id)
                        )
                      }
                      className="w-4 h-4 accent-[#1565c0]"
                    />
                    <span className="font-mono font-extrabold text-sm text-slate-900">
                      #{order.orderNumber}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[11px] font-bold">
                      {STATUS_LABELS[order.status]}
                    </span>
                    {order.mergedFrom && order.mergedFrom.length > 0 && (
                      <span className="px-2 py-0.5 rounded bg-violet-50 border border-violet-200 text-violet-700 text-[11px] font-extrabold">
                        Birleştirildi: {order.mergedFrom.map((n) => `#${n}`).join(", ")}
                      </span>
                    )}
                    {order.mergedInto && (
                      <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-300 text-slate-600 text-[11px] font-bold">
                        ↪ #{order.mergedInto} içine birleştirildi
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 text-[11px] font-bold">
                      {PAYMENT_LABELS[order.paymentMethod] || order.paymentMethod}
                    </span>
                    {order.shipping.trackingNumber && (
                      <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-mono font-bold">
                        ✓ {order.shipping.carrier}: {order.shipping.trackingNumber}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-400 pl-6">
                    {new Date(order.createdAt).toLocaleString("tr-TR")} ·{" "}
                    <strong className="text-slate-600">
                      {order.pricing.campaignActive
                        ? "MODASKOP DİNAMİK KAMPANYA AKTİF"
                        : "STANDART SİPARİŞ"}
                    </strong>
                  </div>
                </div>

                {/* Right Action Buttons (5. Görsel birebir — Sil Butonu YOK) */}
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <select
                    value={order.status}
                    onChange={(e) => updateSingleStatus(order.id, e.target.value as OrderStatus)}
                    className="h-8 px-2.5 rounded-lg border border-slate-300 bg-white font-bold text-slate-800"
                  >
                    {Object.entries(STATUS_LABELS).map(([k, lbl]) => (
                      <option key={k} value={k}>
                        Durum: {lbl}
                      </option>
                    ))}
                  </select>
                  <a
                    href={`https://wa.me/${order.customer.phone.replace(/\D/g, "")}?text=${encodeURIComponent(
                      `Merhaba ${order.customer.fullName}, MODASKOP #${order.orderNumber} siparişiniz alınmıştır.`
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="h-8 px-3 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 font-bold inline-flex items-center gap-1"
                  >
                    <MessageCircle className="w-3.5 h-3.5" /> WhatsApp Teyit
                  </a>
                  <button
                    type="button"
                    onClick={() => sendToKargoNova([order.id])}
                    className="h-8 px-3 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[#1565c0] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Rocket className="w-3.5 h-3.5 text-rose-500" /> KargoNOVA
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrintOrders([order])}
                    className="h-8 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" /> Kargo Fişi
                  </button>
                </div>
              </div>

              {/* Bottom 2-Column Content (5. Görsel birebir) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-7 space-y-2">
                  <div className="text-[10.5px] font-extrabold text-slate-400 uppercase tracking-wide">
                    SİPARİŞ İÇERİĞİ ({order.items.reduce((s, i) => s + i.quantity, 0)} ADET)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {order.items.map((it, idx) => (
                      <div
                        key={it.variantId + idx}
                        className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-3"
                      >
                        <img
                          src={it.image || "/products/prod-01.jpg"}
                          alt={it.title}
                          className="w-11 h-14 rounded-lg object-cover border border-slate-200 shrink-0"
                        />
                        <div className="min-w-0 text-xs">
                          <div className="font-bold text-slate-900 truncate">
                            {idx + 1}. {it.title}
                          </div>
                          <div className="flex items-center gap-1.5 mt-1 text-[11px] text-slate-500">
                            <span>Renk: {it.color}</span>
                            <span className="px-1.5 py-0.5 rounded bg-[#1565c0] text-white font-extrabold text-[10px]">
                              {it.size}
                            </span>
                            <span>× {it.quantity}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-5 p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between gap-2 text-xs">
                  <div className="space-y-1 text-slate-600">
                    <div>
                      Alıcı: <strong className="text-slate-900">{order.customer.fullName}</strong>
                    </div>
                    <div>
                      Telefon: <strong className="text-slate-900">{order.customer.phone}</strong>
                    </div>
                    <div>
                      İl / İlçe:{" "}
                      <strong className="text-slate-900">
                        {order.customer.district} / {order.customer.city}
                      </strong>
                    </div>
                    <div>
                      Açık Adres:{" "}
                      <strong className="text-slate-900">
                        {order.customer.neighborhood} {order.customer.address}
                      </strong>
                    </div>
                  </div>
                  <div className="pt-2.5 border-t border-slate-200 flex items-center justify-between">
                    <span className="font-semibold text-slate-500">Genel Toplam:</span>
                    <span className="text-base font-black text-emerald-700 tabular-nums">
                      {formatTRY(order.pricing.grandTotalKurus)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
            )
          })}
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
                    <div className="font-mono font-black text-base">#{ord.orderNumber}</div>
                    <div className="text-[11px] text-slate-500">
                      {new Date(ord.createdAt).toLocaleDateString("tr-TR")}
                    </div>
                  </div>
                </div>
                <div className="space-y-1">
                  <div className="font-extrabold text-sm">{ord.customer.fullName}</div>
                  <div>{ord.customer.phone}</div>
                  <div>
                    {ord.customer.neighborhood} {ord.customer.address} — {ord.customer.district} /{" "}
                    {ord.customer.city}
                  </div>
                </div>
                <div className="border-t border-slate-200 pt-2 space-y-1.5">
                  {ord.items.map((it) => (
                    <div key={it.variantId} className="flex justify-between">
                      <span>
                        {it.title} ({it.color} / {it.size}) × {it.quantity}
                      </span>
                      <span className="font-bold">{formatTRY(it.lineFinalTotalKurus)}</span>
                    </div>
                  ))}
                </div>
                <div className="border-t-2 border-slate-900 pt-2 flex justify-between font-black text-sm">
                  <span>TAHSİLAT ({PAYMENT_LABELS[ord.paymentMethod]})</span>
                  <span>{formatTRY(ord.pricing.grandTotalKurus)}</span>
                </div>
              </div>
            ))}
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setPrintOrders(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-bold cursor-pointer"
              >
                Kapat
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold cursor-pointer"
              >
                Yazdır (A5)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
