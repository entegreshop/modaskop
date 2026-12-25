"use client"

import React, { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import {
  AlertTriangle,
  BarChart3,
  Bell,
  Calculator,
  CheckCircle2,
  CreditCard,
  Eye,
  EyeOff,
  Flame,
  Home,
  KeyRound,
  LogOut,
  Package,
  Palette,
  Percent,
  Search,
  Settings,
  ShoppingBag,
  Store,
  Tag,
  User,
  Users,
  Wrench,
} from "lucide-react"
import { formatTRY } from "@/lib/format"
import { AdminDashboardTab } from "./AdminDashboardTab"
import { AdminOrdersTab } from "./AdminOrdersTab"
import { AdminProductsTab } from "./AdminProductsTab"
import { AdminReportsTab } from "./AdminReportsTab"
import { AdminToolsTab } from "./AdminToolsTab"
import { AdminSettingsTab } from "./AdminSettingsTab"
import type {
  AdminProduct,
  CategoryRecord,
  ModaskopDbState,
  StoreSettings,
  XmlExportFeedRecord,
} from "@/lib/server-db"

type AdminTab =
  | "dashboard"
  | "orders"
  | "products"
  | "marketplace"
  | "campaigns"
  | "customers"
  | "design"
  | "reports"
  | "tools"
  | "settings"

interface BulkPreviewRow {
  productId: string
  title: string
  regularPriceKurus: number
  costPriceKurus: number
  beforeFinalPriceKurus: number
  afterFinalPriceKurus: number
  afterAppliedDiscountPct: number
  floorProtected: boolean
  invalidMinPrice: boolean
}

export function ModaskopAdminApp() {
  const [authChecked, setAuthChecked] = useState(false)
  const [authenticated, setAuthenticated] = useState(false)
  const [adminName, setAdminName] = useState("MODASKOP Yönetici")
  const [adminEmail, setAdminEmail] = useState("modaskop@gmail.com")
  const [loginEmail, setLoginEmail] = useState("modaskop@gmail.com")
  const [loginPassword, setLoginPassword] = useState("")
  const [loginShowPass, setLoginShowPass] = useState(false)
  const [loginError, setLoginError] = useState<string | null>(null)
  const [loginBusy, setLoginBusy] = useState(false)

  const [showPassModal, setShowPassModal] = useState(false)
  const [passForm, setPassForm] = useState({
    newName: "",
    newEmail: "",
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  })
  const [passError, setPassError] = useState<string | null>(null)
  const [passBusy, setPassBusy] = useState(false)

  const [tab, setTab] = useState<AdminTab>("dashboard")
  const [state, setState] = useState<ModaskopDbState | null>(null)
  const [loading, setLoading] = useState(true)
  const [savingAll, setSavingAll] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [topSearch, setTopSearch] = useState("")
  const [notifOpen, setNotifOpen] = useState(false)
  const [userOpen, setUserOpen] = useState(false)

  // Bulk preview modal
  const [bulkTargetIds, setBulkTargetIds] = useState<string[]>([])
  const [bulkPreview, setBulkPreview] = useState<{
    discountPct: number
    rows: BulkPreviewRow[]
  } | null>(null)

  // Clearance filter inside Kampanyalar
  const [clearanceFilter, setClearanceFilter] = useState<
    "all" | "qty1" | "qty2" | "qty3" | "single_size" | "unsold30"
  >("all")

  const [calcInputs, setCalcInputs] = useState({
    productCost: 350,
    shipping: 95,
    packaging: 20,
    commissionPct: 3.5,
    adShare: 80,
    returnShare: 35,
    vatPct: 10,
    targetContribution: 120,
  })

  const notify = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast((c) => (c === msg ? null : c)), 3200)
  }

  const loadState = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const res = await fetch("/api/admin/state", { cache: "no-store" })
      if (res.status === 401) {
        setAuthenticated(false)
        return
      }
      const data = (await res.json()) as ModaskopDbState
      setState(data)
    } catch {
      notify("Admin verileri yüklenemedi.")
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const res = await fetch("/api/admin/auth", { cache: "no-store" })
        const data = await res.json()
        if (!active) return
        if (data.authenticated) {
          setAuthenticated(true)
          if (data.name) setAdminName(data.name)
          if (data.email) {
            setAdminEmail(data.email)
            setLoginEmail(data.email)
          }
          await loadState()
        } else {
          setAuthenticated(false)
          setLoading(false)
        }
      } catch {
        if (active) {
          setAuthenticated(false)
          setLoading(false)
        }
      } finally {
        if (active) setAuthChecked(true)
      }
    })()
    return () => {
      active = false
    }
  }, [loadState])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (loginBusy) return
    setLoginError(null)
    setLoginBusy(true)
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "login",
          email: loginEmail.trim(),
          password: loginPassword,
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.ok) {
        setLoginError(data.error || "E-posta veya şifre hatalı.")
        return
      }
      setAuthenticated(true)
      if (data.name) setAdminName(data.name)
      setAdminEmail(data.email || loginEmail.trim())
      setLoginPassword("")
      await loadState()
    } catch {
      setLoginError("Bağlantı hatası. Lütfen tekrar deneyin.")
    } finally {
      setLoginBusy(false)
    }
  }

  const handleLogout = async () => {
    await fetch("/api/admin/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout" }),
    })
    setAuthenticated(false)
    setState(null)
    setUserOpen(false)
  }

  const openPasswordModal = () => {
    setUserOpen(false)
    setPassError(null)
    setPassForm({
      newName: adminName,
      newEmail: adminEmail,
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    })
    setShowPassModal(true)
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (passBusy) return
    setPassError(null)
    if (!passForm.currentPassword) {
      setPassError("Mevcut şifrenizi girin.")
      return
    }
    if (passForm.newPassword.trim().length < 4) {
      setPassError("Yeni şifre en az 4 karakter olmalıdır.")
      return
    }
    if (passForm.newPassword !== passForm.confirmPassword) {
      setPassError("Yeni şifre ve tekrar şifre eşleşmiyor.")
      return
    }
    setPassBusy(true)
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "change_password",
          currentPassword: passForm.currentPassword,
          newPassword: passForm.newPassword,
          newEmail: passForm.newEmail.trim(),
          newName: passForm.newName.trim(),
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.ok) {
        setPassError(data.error || "Şifre güncellenemedi.")
        return
      }
      if (data.name) setAdminName(data.name)
      if (data.email) {
        setAdminEmail(data.email)
        setLoginEmail(data.email)
      }
      setShowPassModal(false)
      notify("Yönetici giriş bilgileri ve şifre güncellendi.")
    } catch {
      setPassError("Bağlantı hatası oluştu.")
    } finally {
      setPassBusy(false)
    }
  }

  const saveAllSettingsAndCampaign = async () => {
    if (!state || savingAll) return
    setSavingAll(true)
    try {
      await fetch("/api/admin/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "campaign", payload: state.campaign }),
      })
      await fetch("/api/admin/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "settings", payload: state.settings }),
      })
      notify("Değişiklikler kaydedildi ve vitrine yansıtıldı.")
      await loadState()
    } catch {
      notify("Kayıt sırasında hata oluştu.")
    } finally {
      setSavingAll(false)
    }
  }

  const saveProduct = async (product: AdminProduct, customMsg?: string) => {
    const res = await fetch("/api/admin/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "product", payload: product }),
    })
    const data = await res.json()
    if (!res.ok) {
      notify(data.error || "Kayıt engellendi.")
      return
    }
    notify(customMsg || `${product.title} kaydedildi.`)
    await loadState(true)
  }

  const createProduct = async (product: AdminProduct) => {
    const res = await fetch("/api/admin/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "create_product", payload: product }),
    })
    const data = await res.json()
    if (!res.ok) {
      notify(data.error || "Ürün eklenemedi.")
      return
    }
    notify(`Yeni ürün eklendi: ${product.title}`)
    await loadState(true)
  }

  const bulkSetProductActive = async (productIds: string[], isActive: boolean) => {
    if (productIds.length === 0) return
    const res = await fetch("/api/admin/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "bulk_product_status",
        payload: { productIds, isActive },
      }),
    })
    const data = await res.json()
    if (!res.ok) {
      notify(data.error || "Durum güncellenemedi.")
      return
    }
    notify(`${data.updatedCount} ürün ${isActive ? "aktif" : "pasif"} yapıldı.`)
    await loadState(true)
  }

  const deleteProducts = async (productIds: string[]) => {
    if (productIds.length === 0) return
    const res = await fetch("/api/admin/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "delete_products",
        payload: { productIds },
      }),
    })
    const data = await res.json()
    if (!res.ok) {
      notify(data.error || "Ürünler silinemedi.")
      return
    }
    notify(`${data.deletedCount} ürün silindi.`)
    await loadState(true)
  }

  const saveXmlExport = async (feed: Partial<XmlExportFeedRecord>) => {
    const res = await fetch("/api/admin/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "save_xml_export", payload: feed }),
    })
    const data = await res.json()
    if (!res.ok) {
      notify(data.error || "XML dosyası kaydedilemedi.")
      return
    }
    notify(`XML dosyası kaydedildi: ${data.feed?.name || ""}`)
    await loadState(true)
  }

  const deleteXmlExport = async (id: string) => {
    const res = await fetch("/api/admin/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "delete_xml_export", payload: { id } }),
    })
    if (res.ok) {
      notify("XML dosyası silindi.")
      await loadState(true)
    }
  }

  const saveCategories = async (categories: CategoryRecord[]) => {
    if (!state) return
    const nextSettings: StoreSettings = { ...state.settings, categories }
    setState({ ...state, settings: nextSettings })
    await fetch("/api/admin/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "settings", payload: nextSettings }),
    })
    notify("Kategoriler güncellendi.")
  }

  const requestBulkPreview = async (ids: string[], discountPct: number) => {
    setBulkTargetIds(ids)
    const res = await fetch("/api/admin/campaigns/bulk-update", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productIds: ids, discountPercentage: discountPct, dryRun: true }),
    })
    const data = await res.json()
    if (data.ok) {
      setBulkPreview({ discountPct, rows: data.preview })
    }
  }

  const applyBulkUpdate = async () => {
    if (!bulkPreview) return
    const res = await fetch("/api/admin/campaigns/bulk-update", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productIds: bulkTargetIds,
        discountPercentage: bulkPreview.discountPct,
        dryRun: false,
      }),
    })
    const data = await res.json()
    if (!res.ok) {
      notify(data.error || "Toplu güncelleme uygulanamadı.")
      return
    }
    notify(`${data.updatedCount} ürün %${bulkPreview.discountPct} indirimle güncellendi.`)
    setBulkPreview(null)
    setBulkTargetIds([])
    await loadState()
  }

  const customersList = useMemo(() => {
    if (!state) return []
    const map = new Map<
      string,
      { name: string; phone: string; city: string; district: string; count: number; total: number }
    >()
    for (const o of state.orders) {
      const prev = map.get(o.customer.phone)
      if (!prev) {
        map.set(o.customer.phone, {
          name: o.customer.fullName,
          phone: o.customer.phone,
          city: o.customer.city,
          district: o.customer.district,
          count: 1,
          total: o.pricing.grandTotalKurus,
        })
      } else {
        prev.count += 1
        prev.total += o.pricing.grandTotalKurus
      }
    }
    return Array.from(map.values())
  }, [state])

  const clearanceProducts = useMemo(() => {
    if (!state) return []
    return state.products.filter((p) => {
      const avail = p.variants.filter((v) => v.stock > 0)
      const total = avail.reduce((s, v) => s + v.stock, 0)
      if (clearanceFilter === "qty1") return total === 1
      if (clearanceFilter === "qty2") return total === 2
      if (clearanceFilter === "qty3") return total === 3
      if (clearanceFilter === "single_size") return avail.length === 1
      if (clearanceFilter === "unsold30") return !p.lastSoldAt && (p.daysInStock ?? 0) >= 30
      return true
    })
  }, [state, clearanceFilter])

  const suggestedMinPriceTL = useMemo(() => {
    const base =
      calcInputs.productCost +
      calcInputs.shipping +
      calcInputs.packaging +
      calcInputs.adShare +
      calcInputs.returnShare +
      calcInputs.targetContribution
    const divisor = Math.max(
      0.2,
      1 - calcInputs.commissionPct / 100 - calcInputs.vatPct / (100 + calcInputs.vatPct)
    )
    return Math.ceil(base / divisor)
  }, [calcInputs])

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#f4f6f9] flex items-center justify-center text-sm font-semibold text-slate-700">
        MODASKOP Yönetim Paneli kontrol ediliyor...
      </div>
    )
  }

  if (!authenticated) {
    return (
      <div
        className="min-h-screen flex items-center justify-center p-4"
        style={{
          backgroundImage:
            "repeating-linear-gradient(-45deg, #f8fafc, #f8fafc 18px, #f1f5f9 18px, #f1f5f9 36px)",
        }}
      >
        <div className="w-full max-w-[400px] bg-white rounded-2xl border border-slate-200/80 shadow-[0_20px_50px_-20px_rgba(15,23,42,0.18)] p-8">
          <div className="flex flex-col items-center text-center">
            <div className="flex items-center gap-2.5 mb-3">
              <div className="w-10 h-10 rounded-xl bg-[#0f172a] text-white font-black text-lg flex items-center justify-center shadow-sm">
                M
              </div>
              <span className="text-2xl font-black tracking-tight text-slate-900">
                MODASKOP
              </span>
            </div>

            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 border border-slate-200/80 text-[11px] font-bold text-slate-600 mb-6">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              MODASKOP v5.2.1 Yönetim Paneli
            </div>

            <h1 className="text-lg font-extrabold text-slate-900">
              MODASKOP&apos;a Hoş Geldiniz
            </h1>
            <p className="text-xs text-slate-500 mt-1 mb-6">
              MODASKOP yönetim paneline erişmek için oturum açın
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-3.5">
            <div>
              <input
                type="email"
                required
                autoComplete="username"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="modaskop@gmail.com"
                className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
              />
            </div>

            <div className="relative">
              <input
                type={loginShowPass ? "text" : "password"}
                required
                autoComplete="current-password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Şifre"
                className="w-full h-11 pl-3.5 pr-10 rounded-lg border border-slate-300 bg-slate-50/70 focus:bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
              />
              <button
                type="button"
                onClick={() => setLoginShowPass((v) => !v)}
                aria-label="Şifreyi göster"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                {loginShowPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {loginError && (
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold text-center">
                {loginError}
              </div>
            )}

            <button
              type="submit"
              disabled={loginBusy}
              className="w-full h-11 rounded-lg bg-[#0f172a] hover:bg-[#1e293b] disabled:opacity-60 text-white text-sm font-bold transition shadow-sm cursor-pointer"
            >
              {loginBusy ? "Giriş yapılıyor..." : "E-posta ile Devam Et"}
            </button>
          </form>

          <div className="mt-5 text-center text-[11px] text-slate-400">
            Şifrenizi panel içindeki <strong>Hesap Bilgilerim → Şifre Değiştir</strong> alanından güncelleyebilirsiniz.
          </div>
        </div>
      </div>
    )
  }

  if (loading || !state) {
    return (
      <div className="min-h-screen bg-[#f1f3f6] flex items-center justify-center text-sm font-semibold text-slate-700">
        MODASKOP Yönetim Paneli yükleniyor...
      </div>
    )
  }

  const newOrdersCount = state.orders.filter((o) => o.status === "new").length
  const criticalStockCount = state.products.filter((p) => {
    const t = p.variants.reduce((s, v) => s + v.stock, 0)
    return t > 0 && t <= 3
  }).length

  // Exact 10-icon top navigation bar from Image 1/2/5
  const navItems: Array<{
    id: AdminTab
    label: string
    icon: React.ComponentType<{ className?: string }>
    dot?: boolean
  }> = [
    { id: "dashboard", label: "ANA SAYFA", icon: Home },
    { id: "orders", label: "SİPARİŞLER", icon: ShoppingBag, dot: newOrdersCount > 0 },
    { id: "products", label: "ÜRÜNLER", icon: Tag },
    { id: "marketplace", label: "PAZARYERİ", icon: Store },
    { id: "campaigns", label: "KAMPANYALAR", icon: Percent },
    { id: "customers", label: "MÜŞTERİLER", icon: Users },
    { id: "design", label: "TASARIM", icon: Palette },
    { id: "reports", label: "RAPORLAR", icon: BarChart3 },
    { id: "tools", label: "ARAÇLAR", icon: Wrench },
    { id: "settings", label: "AYARLAR", icon: Settings },
  ]

  return (
    <div
      className="min-h-screen flex flex-col justify-between bg-[#f1f3f6] text-slate-800"
      onClick={() => {
        setNotifOpen(false)
        setUserOpen(false)
      }}
    >
      {/* 2-TIER SILVER GREY HEADER */}
      <header className="admin-silver-header text-slate-900 shadow-xs sticky top-0 z-40">
        <div className="admin-silver-topbar">
          <div className="max-w-[1640px] mx-auto px-5 h-9 flex items-center justify-between text-xs gap-3">
            <div className="flex items-center gap-3">
              <span className="font-bold tracking-wide text-slate-700">Versiyon 5.2.1</span>
              <span className="hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-white/85 text-[10px] font-semibold text-emerald-700 border border-slate-300/80">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                GA4 &amp; Pazaryeri Senkronizasyonu Aktif
              </span>
              <span className="hidden md:inline-flex items-center px-2 py-0.5 rounded bg-white/70 text-[10px] font-mono font-bold text-slate-700 border border-slate-300/70">
                {state.settings.storeProfile.domain || "modaskop.com"}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative w-44 sm:w-64 hidden sm:block">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={topSearch}
                  onChange={(e) => setTopSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") setTab("orders")
                  }}
                  placeholder="Yönetim panelinde ara.."
                  className="w-full h-6 pl-8 pr-3 rounded bg-white/95 hover:bg-white text-slate-800 placeholder-slate-500 text-[11px] font-medium border border-slate-300 focus:outline-none focus:border-[#1565c0]"
                />
              </div>
              <Link
                href="/"
                target="_blank"
                className="h-6 px-3 rounded bg-white/90 hover:bg-white border border-slate-300 text-slate-700 text-[11px] font-semibold inline-flex items-center whitespace-nowrap"
              >
                Siteyi Görüntüle
              </Link>
              <button
                type="button"
                onClick={() => setTab("tools")}
                className="h-6 px-3 rounded bg-white/90 hover:bg-white border border-slate-300 text-slate-700 text-[11px] font-semibold inline-flex items-center whitespace-nowrap cursor-pointer"
              >
                Destek Sistemi
              </button>
            </div>
          </div>
        </div>

        <div className="max-w-[1640px] mx-auto px-5 py-2.5 flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setTab("dashboard")}
            className="flex items-center gap-2.5 py-1 shrink-0 cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center font-black text-lg">
              M
            </div>
            <div className="text-left leading-tight">
              <div className="text-lg font-black tracking-[0.14em] text-slate-900">
                MODASKOP
              </div>
              <div className="text-[10px] font-bold text-slate-500">Yönetim Paneli</div>
            </div>
          </button>

          <nav className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto py-1">
            {navItems.map((item) => {
              const Icon = item.icon
              const active = tab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`relative rounded-xl px-3 py-2 flex flex-col items-center justify-center gap-1.5 min-w-[76px] font-extrabold text-[11px] tracking-tight transition cursor-pointer ${
                    active
                      ? "bg-white text-[#1565c0] border border-slate-200 shadow-xs"
                      : "text-slate-700 hover:bg-white/75 hover:text-[#1565c0] border border-transparent"
                  }`}
                >
                  {item.dot && (
                    <span className="absolute top-1.5 right-3 w-2.5 h-2.5 rounded-full bg-red-500 ring-2 ring-white" />
                  )}
                  <Icon className="w-5 h-5" />
                  <span className="whitespace-nowrap">{item.label}</span>
                </button>
              )
            })}
          </nav>

          <div
            className="flex items-center gap-2.5 shrink-0 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v)
                  setUserOpen(false)
                }}
                className="relative w-10 h-10 rounded-xl bg-white hover:bg-blue-50/60 border-[1.5px] border-slate-300 text-slate-800 flex items-center justify-center cursor-pointer"
              >
                <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-[20px] px-1 rounded-full bg-red-500 text-white text-[11px] font-extrabold flex items-center justify-center ring-2 ring-[#e9ecf1]">
                  {newOrdersCount + criticalStockCount}
                </span>
                <Bell className="w-5 h-5" />
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-xl bg-white border border-slate-200 shadow-xl overflow-hidden z-50 text-xs">
                  <div className="bg-[#f1f5f9] px-4 py-3 border-b border-slate-200 flex justify-between">
                    <span className="font-extrabold text-[#1565c0]">Bildirimler</span>
                    <span className="text-emerald-600 font-semibold">● Canlı</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setNotifOpen(false)
                      setTab("orders")
                    }}
                    className="w-full flex justify-between px-4 py-3 hover:bg-slate-50 cursor-pointer"
                  >
                    <span className="font-semibold">Yeni Siparişler</span>
                    <span className="font-extrabold text-emerald-700">{newOrdersCount}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNotifOpen(false)
                      setTab("campaigns")
                    }}
                    className="w-full flex justify-between px-4 py-3 hover:bg-slate-50 border-t border-slate-100 cursor-pointer"
                  >
                    <span className="font-semibold">Son 1-3 Adet Kalan Ürün</span>
                    <span className="font-extrabold text-rose-600">{criticalStockCount}</span>
                  </button>
                </div>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setUserOpen((v) => !v)
                  setNotifOpen(false)
                }}
                className="w-10 h-10 rounded-xl bg-white hover:bg-blue-50/60 border-[1.5px] border-slate-300 text-slate-800 flex items-center justify-center cursor-pointer"
              >
                <User className="w-5 h-5" />
              </button>
              {userOpen && (
                <div className="absolute right-0 mt-2 w-64 rounded-xl bg-white border border-slate-200 shadow-xl overflow-hidden z-50 text-xs">
                  <div className="bg-[#f1f5f9] px-4 py-3 border-b border-slate-200">
                    <div className="font-extrabold text-[#1565c0]">Hesap Bilgilerim</div>
                    <div className="font-extrabold text-slate-900 mt-0.5 truncate">{adminName}</div>
                    <div className="text-[11px] text-slate-500 truncate">{adminEmail}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setUserOpen(false)
                      setTab("settings")
                    }}
                    className="w-full px-4 py-3 text-left font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                  >
                    <Settings className="w-4 h-4 text-slate-500" />
                    Ayarlar
                  </button>
                  <button
                    type="button"
                    onClick={openPasswordModal}
                    className="w-full px-4 py-3 text-left font-semibold text-slate-700 hover:bg-slate-50 border-t border-slate-100 flex items-center gap-2.5 cursor-pointer"
                  >
                    <KeyRound className="w-4 h-4 text-slate-500" />
                    Şifre Değiştir
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setUserOpen(false)
                      notify("Lisans: MODASKOP v5.2.1 · Aktif (modaskop.com)")
                    }}
                    className="w-full px-4 py-3 text-left font-semibold text-slate-700 hover:bg-slate-50 border-t border-slate-100 flex items-center gap-2.5 cursor-pointer"
                  >
                    <CreditCard className="w-4 h-4 text-slate-500" />
                    Lisans Bilgileri
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full px-4 py-3 text-left font-bold text-rose-600 hover:bg-rose-50 border-t border-slate-100 flex items-center gap-2.5 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    Çıkış Yap
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <main className="flex-1 max-w-[1640px] w-full mx-auto px-5 py-5 space-y-5">
        {tab !== "dashboard" && (
          <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-base font-extrabold text-slate-900">
                {tab === "orders" && "Sipariş Yönetimi"}
                {tab === "products" && "Ürün, Varyant ve Kategori Yönetimi"}
                {tab === "marketplace" && "Pazaryeri Entegrasyonları"}
                {tab === "campaigns" && "Dinamik Kampanya & Stok Tüketme Merkezi"}
                {tab === "customers" && "Müşteri Yönetimi"}
                {tab === "design" && "Ana Sayfa Tasarım ve Kampanya Animasyonu"}
                {tab === "reports" && "Finansal ve Kampanya Raporları"}
                {tab === "tools" && "Ödeme, KargoNOVA, E-Fatura ve XML Araçları"}
                {tab === "settings" && "Mağaza ve Pazarlama Ayarları"}
              </h1>
              <p className="text-[11.5px] text-slate-500">
                MODASKOP dinamik indirimli e-ticaret yönetim paneli
              </p>
            </div>
            <button
              type="button"
              onClick={saveAllSettingsAndCampaign}
              disabled={savingAll}
              className="h-9 px-4 rounded-lg bg-[#10b981] hover:bg-[#059669] disabled:opacity-60 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              {savingAll ? "Kaydediliyor..." : "Değişiklikleri Kaydet & Vitrine Yansıt"}
            </button>
          </div>
        )}

        {tab === "dashboard" && (
          <AdminDashboardTab
            state={state}
            onRefresh={() => loadState(true)}
            onGoOrders={() => setTab("orders")}
            onGoProducts={() => setTab("products")}
          />
        )}

        {tab === "orders" && (
          <AdminOrdersTab
            orders={state.orders}
            initialSearch={topSearch}
            onRefresh={loadState}
            onNotify={notify}
          />
        )}

        {tab === "products" && (
          <AdminProductsTab
            products={state.products}
            categories={state.settings.categories}
            campaign={state.campaign}
            xmlExports={state.xmlExports || []}
            storeDomain={state.settings.storeProfile.domain || "modaskop.com"}
            onSaveProduct={saveProduct}
            onCreateProduct={createProduct}
            onBulkSetProductActive={bulkSetProductActive}
            onDeleteProducts={deleteProducts}
            onSaveCategories={saveCategories}
            onSaveXmlExport={saveXmlExport}
            onDeleteXmlExport={deleteXmlExport}
            onRequestBulkPreview={requestBulkPreview}
            onNotify={notify}
          />
        )}

        {tab === "tools" && (
          <AdminToolsTab
            settings={state.settings}
            products={state.products}
            onChangeSettings={(next) => setState({ ...state, settings: next })}
            onSaveAll={saveAllSettingsAndCampaign}
            onNotify={notify}
          />
        )}

        {tab === "settings" && (
          <AdminSettingsTab
            settings={state.settings}
            adminEmail={adminEmail}
            onChangeSettings={(next) => setState({ ...state, settings: next })}
            onSaveAll={saveAllSettingsAndCampaign}
            onOpenPasswordModal={openPasswordModal}
            onNotify={notify}
          />
        )}

        {tab === "campaigns" && (
          <div className="space-y-5 text-xs">
            <div className="admin-card p-5 space-y-4">
              <h2 className="text-sm font-extrabold text-slate-900">
                Dinamik Kampanya Motoru (1 Ürün Al, Diğerlerinde %70&apos;e Varan İndirim)
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block font-bold mb-1">Kampanya Adı</label>
                  <input
                    type="text"
                    value={state.campaign.name}
                    onChange={(e) =>
                      setState({
                        ...state,
                        campaign: { ...state.campaign, name: e.target.value },
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Minimum Başlangıç Fiyatı (TL)</label>
                  <input
                    type="number"
                    value={Math.round(state.campaign.minUnlockPriceKurus / 100)}
                    onChange={(e) =>
                      setState({
                        ...state,
                        campaign: {
                          ...state.campaign,
                          minUnlockPriceKurus: Math.max(0, Number(e.target.value) * 100),
                        },
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 font-mono font-bold"
                  />
                </div>
                <div className="flex items-end">
                  <label className="flex items-center gap-2 h-9 px-3 rounded-lg border border-slate-300 w-full font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={state.campaign.enabled}
                      onChange={(e) =>
                        setState({
                          ...state,
                          campaign: { ...state.campaign, enabled: e.target.checked },
                        })
                      }
                    />
                    Kampanya Aktif
                  </label>
                </div>
              </div>
            </div>

            {/* Stok Tüketme Merkezi */}
            <div className="admin-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                  <Flame className="w-4 h-4 text-rose-500" /> Stok Tüketme Merkezi
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ["all", "Tümü"],
                      ["qty1", "Son 1 Adet"],
                      ["qty2", "Son 2 Adet"],
                      ["qty3", "Son 3 Adet"],
                      ["single_size", "Tek Beden"],
                      ["unsold30", "30+ Gün"],
                    ] as const
                  ).map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setClearanceFilter(k)}
                      className={`h-7 px-2.5 rounded-lg font-bold cursor-pointer ${
                        clearanceFilter === k
                          ? "bg-[#1565c0] text-white"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {clearanceProducts.slice(0, 10).map((p) => {
                  const avail = p.variants.filter((v) => v.stock > 0)
                  const total = avail.reduce((s, v) => s + v.stock, 0)
                  const maxSafe =
                    p.minimumSellingPriceKurus !== null && p.regularPriceKurus > 0
                      ? Math.min(
                          70,
                          Math.floor(
                            ((p.regularPriceKurus - p.minimumSellingPriceKurus) /
                              p.regularPriceKurus) *
                              100
                          )
                        )
                      : 0
                  const suggested = Math.min(maxSafe, total <= 2 ? 60 : 50)
                  return (
                    <div
                      key={p.id}
                      className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 truncate">{p.title}</div>
                        <div className="text-[11px] text-slate-500">
                          Stok: <strong>{total}</strong> ·{" "}
                          {avail.map((v) => `${v.size}(${v.stock})`).join(", ")}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          saveProduct({
                            ...p,
                            campaignEnabled: true,
                            canReceiveDiscount: true,
                            campaignDiscountPercentage: suggested,
                          })
                        }
                        className="h-8 px-3 rounded-lg bg-[#10b981] text-white font-bold shrink-0 cursor-pointer"
                      >
                        %{suggested} Uygula
                      </button>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Minimum Price Helper */}
            <div className="admin-card p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
                <Calculator className="w-4 h-4 text-[#1565c0]" /> Minimum Satış Fiyatı Yardımcısı
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { key: "productCost", label: "Ürün Maliyeti (TL)" },
                  { key: "shipping", label: "Kargo (TL)" },
                  { key: "packaging", label: "Paketleme (TL)" },
                  { key: "commissionPct", label: "Komisyon (%)" },
                  { key: "adShare", label: "Reklam Payı (TL)" },
                  { key: "returnShare", label: "İade Payı (TL)" },
                  { key: "vatPct", label: "KDV (%)" },
                  { key: "targetContribution", label: "Hedef Katkı (TL)" },
                ].map((f) => (
                  <div key={f.key}>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      {f.label}
                    </label>
                    <input
                      type="number"
                      value={calcInputs[f.key as keyof typeof calcInputs]}
                      onChange={(e) =>
                        setCalcInputs({ ...calcInputs, [f.key]: Number(e.target.value) })
                      }
                      className="w-full h-9 px-3 rounded-lg border border-slate-300"
                    />
                  </div>
                ))}
              </div>
              <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 flex justify-between items-center">
                <span>Tahmini Minimum Satış Tabanı:</span>
                <strong className="text-base text-[#1565c0]">
                  {suggestedMinPriceTL.toLocaleString("tr-TR")} TL
                </strong>
              </div>
            </div>
          </div>
        )}

        {tab === "customers" && (
          <div className="admin-card overflow-hidden text-xs">
            {customersList.length === 0 ? (
              <div className="p-12 text-center text-slate-500">
                Henüz müşteri kaydı bulunmuyor.
              </div>
            ) : (
              <table className="w-full text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="p-3">Müşteri</th>
                    <th className="p-3">Telefon</th>
                    <th className="p-3">İl / İlçe</th>
                    <th className="p-3">Sipariş</th>
                    <th className="p-3">Toplam</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {customersList.map((c) => (
                    <tr key={c.phone}>
                      <td className="p-3 font-bold">{c.name}</td>
                      <td className="p-3 font-mono">{c.phone}</td>
                      <td className="p-3">
                        {c.district} / {c.city}
                      </td>
                      <td className="p-3 font-bold">{c.count}</td>
                      <td className="p-3 font-extrabold text-emerald-700">
                        {formatTRY(c.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {tab === "design" && (
          <div className="space-y-4 text-xs">
            <div className="admin-card p-6 space-y-4">
              <h2 className="text-sm font-extrabold text-slate-900 border-b border-slate-100 pb-2.5">
                Üst Sinematik Banner &amp; İnteraktif Kampanya Ayarları
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold mb-1">Üst Duyuru Bandı</label>
                  <input
                    type="text"
                    value={state.settings.topAnnouncement}
                    onChange={(e) =>
                      setState({
                        ...state,
                        settings: { ...state.settings, topAnnouncement: e.target.value },
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Banner Üst Rozeti</label>
                  <input
                    type="text"
                    value={state.settings.heroBadge}
                    onChange={(e) =>
                      setState({
                        ...state,
                        settings: { ...state.settings, heroBadge: e.target.value },
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Hero Başlık 1</label>
                  <input
                    type="text"
                    value={state.settings.heroTitleLine1}
                    onChange={(e) =>
                      setState({
                        ...state,
                        settings: { ...state.settings, heroTitleLine1: e.target.value },
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Hero Başlık 2</label>
                  <input
                    type="text"
                    value={state.settings.heroTitleLine2}
                    onChange={(e) =>
                      setState({
                        ...state,
                        settings: { ...state.settings, heroTitleLine2: e.target.value },
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Alt Açıklama</label>
                  <input
                    type="text"
                    value={state.settings.heroSubtitle}
                    onChange={(e) =>
                      setState({
                        ...state,
                        settings: { ...state.settings, heroSubtitle: e.target.value },
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Ana CTA Butonu</label>
                  <input
                    type="text"
                    value={state.settings.heroCtaText}
                    onChange={(e) =>
                      setState({
                        ...state,
                        settings: { ...state.settings, heroCtaText: e.target.value },
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-300"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <label className="flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={state.settings.animationEnabled}
                    onChange={(e) =>
                      setState({
                        ...state,
                        settings: { ...state.settings, animationEnabled: e.target.checked },
                      })
                    }
                  />
                  Sağ İnteraktif İndirim Açılma Animasyonu Aktif
                </label>
                <label className="flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={state.settings.unlockEffectEnabled}
                    onChange={(e) =>
                      setState({
                        ...state,
                        settings: { ...state.settings, unlockEffectEnabled: e.target.checked },
                      })
                    }
                  />
                  Sepete İlk Ürün Eklenince Kilit Açılma Efekti
                </label>
              </div>
            </div>
          </div>
        )}

        {tab === "reports" && <AdminReportsTab state={state} onNotify={notify} />}

        {tab === "marketplace" && (
          <div className="admin-card p-8 text-center text-xs text-slate-600 space-y-2">
            <div className="text-sm font-extrabold text-slate-900">
              Trendyol · Hepsiburada · N11 · Çiçeksepeti Katalog Senkronizasyonu
            </div>
            <p>
              Ürünler ve Kategoriler sekmelerinden tüm pazaryeri fiyat ve kategori eşleştirmelerini
              yönetebilirsiniz.
            </p>
          </div>
        )}
      </main>

      {/* FOOTER */}
      <footer className="bg-white border-t border-slate-200 py-3 px-5 text-xs text-slate-500">
        <div className="max-w-[1640px] mx-auto flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong>MODASKOP v5.2.1</strong> —{" "}
            <span className="font-mono font-semibold text-slate-700">modaskop.com</span> Dinamik
            İndirimli E-Ticaret Yönetim Sistemi
          </span>
          <span className="text-emerald-600 font-semibold">● Tüm Servisler Aktif</span>
        </div>
      </footer>

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-xs font-bold px-4 py-3 rounded-xl shadow-xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          {toast}
        </div>
      )}

      {showPassModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          onClick={() => setShowPassModal(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full border border-slate-200 shadow-2xl overflow-hidden text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2 font-extrabold text-sm text-slate-900">
                <KeyRound className="w-4 h-4 text-[#1565c0]" />
                Yönetici Şifre Değiştir
              </div>
              <button
                type="button"
                onClick={() => setShowPassModal(false)}
                className="text-slate-500 hover:text-slate-800 font-bold cursor-pointer"
              >
                Kapat
              </button>
            </div>
            <form onSubmit={handleChangePassword} className="p-5 space-y-3.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Yönetici Ad Soyad
                </label>
                <input
                  type="text"
                  required
                  value={passForm.newName}
                  onChange={(e) => setPassForm({ ...passForm, newName: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#1565c0] font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Yönetici E-posta
                </label>
                <input
                  type="email"
                  required
                  value={passForm.newEmail}
                  onChange={(e) => setPassForm({ ...passForm, newEmail: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#1565c0] font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Mevcut Şifre *
                </label>
                <input
                  type="password"
                  required
                  value={passForm.currentPassword}
                  onChange={(e) =>
                    setPassForm({ ...passForm, currentPassword: e.target.value })
                  }
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#1565c0]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Yeni Şifre *
                </label>
                <input
                  type="password"
                  required
                  minLength={4}
                  value={passForm.newPassword}
                  onChange={(e) => setPassForm({ ...passForm, newPassword: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#1565c0]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Yeni Şifre (Tekrar) *
                </label>
                <input
                  type="password"
                  required
                  minLength={4}
                  value={passForm.confirmPassword}
                  onChange={(e) =>
                    setPassForm({ ...passForm, confirmPassword: e.target.value })
                  }
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#1565c0]"
                />
              </div>

              {passError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-bold">
                  {passError}
                </div>
              )}

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowPassModal(false)}
                  className="h-9 px-4 rounded-lg border border-slate-300 font-bold text-slate-700 cursor-pointer"
                >
                  Vazgeç
                </button>
                <button
                  type="submit"
                  disabled={passBusy}
                  className="h-9 px-5 rounded-lg bg-[#0f172a] hover:bg-[#1e293b] disabled:opacity-60 text-white font-extrabold cursor-pointer"
                >
                  {passBusy ? "Kaydediliyor..." : "Şifreyi Güncelle"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {bulkPreview && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-2xl w-full max-h-[80vh] flex flex-col overflow-hidden border border-slate-200 shadow-2xl text-xs">
            <div className="p-4 border-b border-slate-200 bg-slate-50 flex justify-between">
              <div className="font-extrabold text-sm">
                Toplu %{bulkPreview.discountPct} İndirim Önizlemesi ({bulkPreview.rows.length}{" "}
                Ürün)
              </div>
              <button
                type="button"
                onClick={() => setBulkPreview(null)}
                className="font-bold text-slate-500 cursor-pointer"
              >
                Kapat
              </button>
            </div>
            <div className="p-4 overflow-y-auto space-y-2">
              {bulkPreview.rows.map((r) => (
                <div
                  key={r.productId}
                  className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex justify-between items-center"
                >
                  <div>
                    <div className="font-bold">{r.title}</div>
                    <div className="text-[11px] text-slate-500">
                      {formatTRY(r.beforeFinalPriceKurus)} →{" "}
                      <strong className="text-emerald-700">
                        {formatTRY(r.afterFinalPriceKurus)}
                      </strong>{" "}
                      (Gerçek %{r.afterAppliedDiscountPct})
                    </div>
                  </div>
                  {r.invalidMinPrice && (
                    <span className="text-rose-600 font-bold flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5" /> Hatalı Taban
                    </span>
                  )}
                </div>
              ))}
            </div>
            <div className="p-4 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBulkPreview(null)}
                className="h-9 px-4 rounded-lg border border-slate-300 font-bold cursor-pointer"
              >
                Vazgeç
              </button>
              <button
                type="button"
                onClick={applyBulkUpdate}
                className="h-9 px-4 rounded-lg bg-[#10b981] text-white font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Package className="w-3.5 h-3.5" /> Onayla ve Uygula
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
