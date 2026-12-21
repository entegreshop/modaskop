"use client"

import React, { useMemo, useState } from "react"
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  Copy,
  Eye,
  FileSpreadsheet,
  FolderTree,
  ImagePlus,
  Link2,
  Plus,
  RefreshCw,
  Search,
  Star,
  Trash2,
  Upload,
  Video,
  X,
  XCircle,
} from "lucide-react"
import { ORDERED_SIZES } from "@/data/products"
import { formatTRY } from "@/lib/format"
import { computeProtectedUnitDiscount, type CampaignConfig } from "@/lib/campaign-engine"
import type { AdminProduct, CategoryRecord, XmlExportFeedRecord } from "@/lib/server-db"
import { AdminXmlExportView } from "./AdminXmlExportView"

type SubTab = "urunler" | "kategoriler" | "koleksiyonlar" | "markalar" | "etiketler" | "stok"

const MARKETPLACE_BADGES = [
  { key: "n11", label: "n11", bg: "bg-purple-700 text-white" },
  { key: "hb", label: "hb", bg: "bg-orange-500 text-white" },
  { key: "ty", label: "ty", bg: "bg-amber-600 text-white" },
  { key: "cs", label: "cs", bg: "bg-emerald-500 text-white" },
]

function formatPriceInput(kurus: number): string {
  const rounded = Math.max(0, Math.round(kurus))
  return rounded % 100 === 0 ? String(rounded / 100) : (rounded / 100).toFixed(2)
}

function parsePriceTL(raw: string): number {
  const n = Number(String(raw || "").replace(",", ".").trim())
  return Number.isFinite(n) ? n : NaN
}

export function AdminProductsTab({
  products,
  categories,
  campaign,
  xmlExports,
  storeDomain,
  onSaveProduct,
  onCreateProduct,
  onBulkSetProductActive,
  onDeleteProducts,
  onSaveCategories,
  onSaveXmlExport,
  onDeleteXmlExport,
  onRequestBulkPreview,
  onNotify,
}: {
  products: AdminProduct[]
  categories: CategoryRecord[]
  campaign: CampaignConfig
  xmlExports: XmlExportFeedRecord[]
  storeDomain: string
  onSaveProduct: (p: AdminProduct, customMsg?: string) => Promise<void>
  onCreateProduct: (p: AdminProduct) => Promise<void>
  onBulkSetProductActive: (ids: string[], isActive: boolean) => Promise<void>
  onDeleteProducts: (ids: string[]) => Promise<void>
  onSaveCategories: (cats: CategoryRecord[]) => Promise<void>
  onSaveXmlExport: (feed: Partial<XmlExportFeedRecord>) => Promise<void>
  onDeleteXmlExport: (id: string) => Promise<void>
  onRequestBulkPreview: (ids: string[], pct: number) => void
  onNotify: (msg: string) => void
}) {
  const [subTab, setSubTab] = useState<SubTab>("urunler")
  const [showXmlExport, setShowXmlExport] = useState(false)
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "passive">("all")
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [editing, setEditing] = useState<AdminProduct | null>(null)
  const [newColorInput, setNewColorInput] = useState("")
  const [newSizeInput, setNewSizeInput] = useState("")
  const [newCatName, setNewCatName] = useState("")
  const [newCatParent, setNewCatParent] = useState("")
  const [showNewCatModal, setShowNewCatModal] = useState(false)
  const [priceDrafts, setPriceDrafts] = useState<
    Record<string, { cost: string; regular: string; campaign: string }>
  >({})
  const [savingPriceId, setSavingPriceId] = useState<string | null>(null)
  const [sizeDrafts, setSizeDrafts] = useState<
    Record<string, { size: string; stock: string }>
  >({})
  const [stockDrafts, setStockDrafts] = useState<Record<string, string>>({})
  const [busyProductId, setBusyProductId] = useState<string | null>(null)
  const [hoverPreview, setHoverPreview] = useState<{
    src: string
    title: string
    x: number
    y: number
  } | null>(null)
  const [uploadingMedia, setUploadingMedia] = useState(false)
  const [imageUrlInput, setImageUrlInput] = useState("")
  const [videoUrlInput, setVideoUrlInput] = useState("")

  const uploadMediaFiles = async (
    fileList: FileList | null,
    target: "images" | "videos",
    replaceIndex?: number
  ) => {
    if (!editing || !fileList || fileList.length === 0) return
    const formData = new FormData()
    Array.from(fileList).forEach((f) => formData.append("files", f))

    setUploadingMedia(true)
    try {
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: formData,
      })
      const data = await res.json()
      if (!res.ok || !data.ok) {
        onNotify(data.error || "Dosya yüklenemedi.")
        return
      }
      const uploaded = (data.files || []) as Array<{ url: string; kind: "image" | "video" }>
      if (target === "images") {
        const imageUrls = uploaded.filter((f) => f.kind === "image").map((f) => f.url)
        if (imageUrls.length === 0) {
          onNotify("Lütfen geçerli resim dosyası seçin.")
          return
        }
        setEditing((cur) => {
          if (!cur) return cur
          if (replaceIndex !== undefined && replaceIndex >= 0 && replaceIndex < cur.images.length) {
            const next = [...cur.images]
            next[replaceIndex] = imageUrls[0]
            return { ...cur, images: next }
          }
          return { ...cur, images: [...cur.images, ...imageUrls] }
        })
        onNotify(
          replaceIndex !== undefined
            ? "Ürün görseli değiştirildi. Kaydet butonuna basarak kalıcı yapabilirsiniz."
            : `${imageUrls.length} ürün görseli eklendi.`
        )
      } else {
        const videoUrls = uploaded.filter((f) => f.kind === "video").map((f) => f.url)
        if (videoUrls.length === 0) {
          onNotify("Lütfen geçerli video dosyası seçin (MP4, WEBM, MOV).")
          return
        }
        setEditing((cur) =>
          cur ? { ...cur, videos: [...(cur.videos || []), ...videoUrls] } : cur
        )
        onNotify(`${videoUrls.length} ürün videosu eklendi.`)
      }
    } catch {
      onNotify("Dosya yüklenirken bağlantı hatası oluştu.")
    } finally {
      setUploadingMedia(false)
    }
  }

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLocaleLowerCase("tr-TR")
    return products.filter((p) => {
      const isActive = p.isActive !== false
      if (statusFilter === "active" && !isActive) return false
      if (statusFilter === "passive" && isActive) return false
      if (!q) return true
      const hay = `${p.title} ${p.categoryLabel} ${p.barcode || ""} ${p.id} ${p.variants
        .map((v) => `${v.sku} ${v.size} ${v.color}`)
        .join(" ")}`.toLocaleLowerCase("tr-TR")
      return hay.includes(q)
    })
  }, [products, search, statusFilter])

  const getPriceDraft = (
    p: AdminProduct,
    discountedKurus: number
  ): { cost: string; regular: string; campaign: string } => {
    return (
      priceDrafts[p.id] || {
        cost: formatPriceInput(p.costPriceKurus),
        regular: formatPriceInput(p.regularPriceKurus),
        campaign: formatPriceInput(discountedKurus),
      }
    )
  }

  const updatePriceDraft = (
    p: AdminProduct,
    discountedKurus: number,
    field: "cost" | "regular" | "campaign",
    value: string
  ) => {
    setPriceDrafts((cur) => {
      const base = cur[p.id] || {
        cost: formatPriceInput(p.costPriceKurus),
        regular: formatPriceInput(p.regularPriceKurus),
        campaign: formatPriceInput(discountedKurus),
      }
      return {
        ...cur,
        [p.id]: { ...base, [field]: value },
      }
    })
  }

  const cancelPriceDraft = (productId: string) => {
    setPriceDrafts((cur) => {
      const next = { ...cur }
      delete next[productId]
      return next
    })
  }

  const saveQuickPrice = async (p: AdminProduct, currentDiscountedKurus: number) => {
    const draft = priceDrafts[p.id]
    if (!draft) return

    const costTL = parsePriceTL(draft.cost)
    const regularTL = parsePriceTL(draft.regular)
    const campaignTL = parsePriceTL(draft.campaign)

    if (
      !Number.isFinite(costTL) ||
      costTL < 0 ||
      !Number.isFinite(regularTL) ||
      regularTL <= 0 ||
      !Number.isFinite(campaignTL) ||
      campaignTL < 0
    ) {
      onNotify("Lütfen geçerli fiyat değerleri girin.")
      return
    }

    const costPriceKurus = Math.round(costTL * 100)
    const regularPriceKurus = Math.round(regularTL * 100)
    const targetCampaignKurus = Math.round(campaignTL * 100)

    if (targetCampaignKurus > regularPriceKurus) {
      onNotify("Kampanya fiyatı satış fiyatından yüksek olamaz.")
      return
    }

    let nextDiscountPct = p.campaignDiscountPercentage
    let nextMinSellKurus = p.minimumSellingPriceKurus
    let nextCampaignEnabled = p.campaignEnabled
    let nextCanReceiveDiscount = p.canReceiveDiscount

    const campaignChanged =
      targetCampaignKurus !== currentDiscountedKurus ||
      regularPriceKurus !== p.regularPriceKurus

    if (campaignChanged) {
      if (targetCampaignKurus === 0 || targetCampaignKurus >= regularPriceKurus) {
        nextDiscountPct = 0
        nextMinSellKurus =
          p.minimumSellingPriceKurus !== null
            ? Math.min(p.minimumSellingPriceKurus, regularPriceKurus)
            : regularPriceKurus
      } else {
        nextDiscountPct = Math.min(
          90,
          Math.max(
            1,
            Math.ceil(((regularPriceKurus - targetCampaignKurus) / regularPriceKurus) * 100)
          )
        )
        nextMinSellKurus = targetCampaignKurus
        nextCampaignEnabled = true
        nextCanReceiveDiscount = true
      }
    } else if (nextMinSellKurus !== null && nextMinSellKurus > regularPriceKurus) {
      nextMinSellKurus = regularPriceKurus
    }

    setSavingPriceId(p.id)
    try {
      await onSaveProduct(
        {
          ...p,
          costPriceKurus,
          regularPriceKurus,
          minimumSellingPriceKurus: nextMinSellKurus,
          campaignDiscountPercentage: nextDiscountPct,
          campaignEnabled: nextCampaignEnabled,
          canReceiveDiscount: nextCanReceiveDiscount,
        },
        `${p.title} fiyatları güncellendi.`
      )
      cancelPriceDraft(p.id)
    } finally {
      setSavingPriceId(null)
    }
  }

  const handleQuickAddSize = async (p: AdminProduct) => {
    const draft = sizeDrafts[p.id] || { size: "", stock: "5" }
    const size = draft.size.trim().toUpperCase()
    if (!size) {
      onNotify("Eklemek için bir beden yazın veya seçin.")
      return
    }
    const existing = p.variants.find((v) => v.size.toUpperCase() === size)
    if (existing) {
      onNotify(`${size} bedeni bu üründe zaten mevcut.`)
      return
    }
    const stockVal = Math.max(0, Math.floor(Number(draft.stock) || 0))
    const baseColor = p.variants[0]?.color || p.colorName || "STANDART"
    const baseColorHex = p.variants[0]?.colorHex || "#111111"
    const nextVariant = {
      id: `var-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      size,
      color: baseColor,
      colorHex: baseColorHex,
      sku: `${p.barcode || p.id}-${size}`,
      stock: stockVal,
    }
    setBusyProductId(p.id)
    try {
      await onSaveProduct(
        { ...p, variants: [...p.variants, nextVariant] },
        `${p.title}: ${size} bedeni (${stockVal} stok) eklendi.`
      )
      setSizeDrafts((cur) => ({ ...cur, [p.id]: { size: "", stock: "5" } }))
    } finally {
      setBusyProductId(null)
    }
  }

  const handleQuickRemoveSize = async (p: AdminProduct, variantId: string, sizeLabel: string) => {
    setBusyProductId(p.id)
    try {
      await onSaveProduct(
        { ...p, variants: p.variants.filter((v) => v.id !== variantId) },
        `${p.title}: ${sizeLabel} bedeni çıkarıldı.`
      )
    } finally {
      setBusyProductId(null)
    }
  }

  const handleQuickUpdateVariantStock = async (
    p: AdminProduct,
    variantId: string,
    rawStock: string
  ) => {
    const target = p.variants.find((v) => v.id === variantId)
    if (!target) return
    const nextStock = Math.max(0, Math.floor(Number(rawStock)))
    if (!Number.isFinite(nextStock) || nextStock === target.stock) {
      setStockDrafts((cur) => {
        const next = { ...cur }
        delete next[variantId]
        return next
      })
      return
    }
    setBusyProductId(p.id)
    try {
      await onSaveProduct(
        {
          ...p,
          variants: p.variants.map((v) =>
            v.id === variantId ? { ...v, stock: nextStock } : v
          ),
        },
        `${p.title} (${target.size}) stoğu ${nextStock} olarak güncellendi.`
      )
      setStockDrafts((cur) => {
        const next = { ...cur }
        delete next[variantId]
        return next
      })
    } finally {
      setBusyProductId(null)
    }
  }

  const handleToggleProductActive = async (p: AdminProduct) => {
    const nextActive = p.isActive === false
    await onBulkSetProductActive([p.id], nextActive)
  }

  const handleBulkActivate = async (isActive: boolean) => {
    if (selectedIds.length === 0) return
    await onBulkSetProductActive(selectedIds, isActive)
    setSelectedIds([])
  }

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return
    const ok = window.confirm(
      `Seçili ${selectedIds.length} ürünü kalıcı olarak silmek istediğinize emin misiniz?`
    )
    if (!ok) return
    await onDeleteProducts(selectedIds)
    setSelectedIds([])
  }

  const filteredCategories = useMemo(() => {
    const q = search.trim().toLocaleLowerCase("tr-TR")
    if (!q) return categories
    return categories.filter((c) =>
      `${c.name} ${c.parentName}`.toLocaleLowerCase("tr-TR").includes(q)
    )
  }, [categories, search])

  const startNewProduct = () => {
    const num = 5560 + products.length
    setEditing({
      id: `prod-custom-${Date.now()}`,
      slug: `yeni-urun-${num}`,
      title: "Yeni Ürün",
      category: "takim",
      categoryLabel: "Takımlar",
      images: [],
      videos: [],
      fabric: "%100 Modal",
      fitInfo: "Oversize",
      description: "",
      regularPriceKurus: 140000,
      minimumSellingPriceKurus: 70000,
      costPriceKurus: 48000,
      campaignDiscountPercentage: 50,
      campaignEnabled: true,
      canUnlockCampaign: true,
      canReceiveDiscount: true,
      desi: 1,
      brand: "MODASKOP",
      barcode: `MSK-${num}`,
      variants: [
        { id: `var-${Date.now()}-s`, size: "S", color: "SİYAH", colorHex: "#111111", sku: `MSK-${num}-S`, stock: 5 },
        { id: `var-${Date.now()}-m`, size: "M", color: "SİYAH", colorHex: "#111111", sku: `MSK-${num}-M`, stock: 5 },
        { id: `var-${Date.now()}-l`, size: "L", color: "SİYAH", colorHex: "#111111", sku: `MSK-${num}-L`, stock: 5 },
      ],
    })
  }

  const handleSaveEditing = async () => {
    if (!editing) return
    const exists = products.some((p) => p.id === editing.id)
    if (exists) {
      await onSaveProduct(editing)
    } else {
      await onCreateProduct(editing)
    }
    setEditing(null)
  }

  const exportProductsCsv = () => {
    const header = ["No", "UrunAdi", "Kategori", "Barkod", "NormalTL", "MinSatisTL", "MaliyetTL", "IndirimPct", "ToplamStok"]
    const rows = products.map((p, i) => [
      5556 - i,
      `"${p.title.replace(/"/g, "'")}"`,
      p.categoryLabel,
      p.barcode || p.id,
      (p.regularPriceKurus / 100).toFixed(2),
      p.minimumSellingPriceKurus ? (p.minimumSellingPriceKurus / 100).toFixed(2) : "",
      (p.costPriceKurus / 100).toFixed(2),
      p.campaignDiscountPercentage,
      p.variants.reduce((s, v) => s + v.stock, 0),
    ])
    const csv = [header, ...rows].map((r) => r.join(";")).join("\n")
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `modaskop-urunler-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  if (showXmlExport) {
    return (
      <AdminXmlExportView
        feeds={xmlExports}
        categories={categories}
        domain={storeDomain}
        onBack={() => setShowXmlExport(false)}
        onSaveFeed={onSaveXmlExport}
        onDeleteFeed={onDeleteXmlExport}
        onExportCsv={exportProductsCsv}
        onNotify={onNotify}
      />
    )
  }

  // ==================== 3. GÖRSEL: ÜRÜNÜ DÜZENLE EKRANI ====================
  if (editing) {
    const uniqueColors = Array.from(new Set(editing.variants.map((v) => v.color)))
    const uniqueSizes = Array.from(new Set(editing.variants.map((v) => v.size)))
    const calc = computeProtectedUnitDiscount(editing, campaign)

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h2 className="text-lg font-extrabold text-slate-900">
              {products.some((p) => p.id === editing.id) ? "Ürünü Düzenle" : "Yeni Ürün Ekle"}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="h-9 px-4 rounded-lg bg-white border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
            >
              Vazgeç
            </button>
            <button
              type="button"
              onClick={handleSaveEditing}
              className="h-9 px-5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
            >
              Kaydet
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
          {/* Sol: Temel Bilgiler + Varyant Yönetimi (3. Görsel birebir) */}
          <div className="lg:col-span-8 space-y-5">
            <div className="admin-card p-5 space-y-4">
              <h3 className="text-sm font-extrabold text-slate-900">Temel Bilgiler</h3>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                  Ürün Adı *
                </label>
                <input
                  type="text"
                  value={editing.title}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-indigo-500 font-semibold"
                />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[10.5px] font-bold text-slate-500 uppercase mb-1">
                    Satış Fiyatı (TRY) *
                  </label>
                  <input
                    type="number"
                    value={Math.round(editing.regularPriceKurus / 100)}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        regularPriceKurus: Math.max(0, Number(e.target.value) * 100),
                      })
                    }
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] font-bold text-slate-500 uppercase mb-1">
                    Kampanya İndirim (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={70}
                    value={editing.campaignDiscountPercentage}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        campaignDiscountPercentage: Math.min(70, Math.max(0, Number(e.target.value))),
                      })
                    }
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] font-bold text-slate-500 uppercase mb-1">
                    Min Satış Tabanı (TRY)
                  </label>
                  <input
                    type="number"
                    value={
                      editing.minimumSellingPriceKurus !== null
                        ? Math.round(editing.minimumSellingPriceKurus / 100)
                        : ""
                    }
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        minimumSellingPriceKurus:
                          e.target.value === "" ? null : Math.max(0, Number(e.target.value) * 100),
                      })
                    }
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] font-bold text-slate-500 uppercase mb-1">
                    Alış / Maliyet (TRY)
                  </label>
                  <input
                    type="number"
                    value={Math.round(editing.costPriceKurus / 100)}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        costPriceKurus: Math.max(0, Number(e.target.value) * 100),
                      })
                    }
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 font-mono font-bold"
                  />
                </div>
              </div>
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-emerald-800">
                  Kampanya Açıldığında Uygulanan Korumalı Fiyat:{" "}
                  <strong>{formatTRY(calc.discountedUnitPriceKurus)}</strong> (Gerçek %
                  {calc.effectiveDiscountPct})
                </span>
                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-1.5 font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editing.canUnlockCampaign}
                      onChange={(e) =>
                        setEditing({ ...editing, canUnlockCampaign: e.target.checked })
                      }
                    />
                    İndirimleri Açar
                  </label>
                  <label className="flex items-center gap-1.5 font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editing.canReceiveDiscount}
                      onChange={(e) =>
                        setEditing({ ...editing, canReceiveDiscount: e.target.checked })
                      }
                    />
                    İndirim Alır
                  </label>
                </div>
              </div>
            </div>

            {/* Ürün Görselleri ve Videoları */}
            <div className="admin-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    Ürün Görselleri ve Videoları
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Görsel ekleyebilir, mevcut görseli değiştirebilir, kapak seçebilir veya ürün videosu yükleyebilirsiniz.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="h-8 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer">
                    <ImagePlus className="w-3.5 h-3.5" />
                    {uploadingMedia ? "Yükleniyor..." : "Resim Yükle"}
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={uploadingMedia}
                      className="hidden"
                      onChange={(e) => {
                        uploadMediaFiles(e.target.files, "images")
                        e.currentTarget.value = ""
                      }}
                    />
                  </label>
                  <label className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer">
                    <Video className="w-3.5 h-3.5" />
                    {uploadingMedia ? "Yükleniyor..." : "Video Yükle"}
                    <input
                      type="file"
                      accept="video/mp4,video/webm,video/quicktime,video/ogg"
                      multiple
                      disabled={uploadingMedia}
                      className="hidden"
                      onChange={(e) => {
                        uploadMediaFiles(e.target.files, "videos")
                        e.currentTarget.value = ""
                      }}
                    />
                  </label>
                </div>
              </div>

              {/* Görseller Grid */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10.5px] font-bold text-slate-500 uppercase">
                    Görseller ({editing.images.length})
                  </span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={imageUrlInput}
                      onChange={(e) => setImageUrlInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault()
                          const url = imageUrlInput.trim()
                          if (!url) return
                          setEditing({ ...editing, images: [...editing.images, url] })
                          setImageUrlInput("")
                        }
                      }}
                      placeholder="Veya görsel URL yapıştır..."
                      className="h-7 px-2.5 rounded border border-slate-200 text-xs w-52"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const url = imageUrlInput.trim()
                        if (!url) return
                        setEditing({ ...editing, images: [...editing.images, url] })
                        setImageUrlInput("")
                      }}
                      className="h-7 px-2.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
                    >
                      Ekle
                    </button>
                  </div>
                </div>

                {editing.images.length === 0 ? (
                  <label className="flex flex-col items-center justify-center gap-2 p-6 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/70 hover:border-indigo-400 hover:bg-indigo-50/30 transition cursor-pointer">
                    <Upload className="w-6 h-6 text-slate-400" />
                    <span className="text-xs font-bold text-slate-600">
                      Henüz ürün görseli yok — bilgisayardan seçmek için tıklayın
                    </span>
                    <span className="text-[10.5px] text-slate-400">
                      JPG, PNG, WEBP, AVIF (En fazla 15 MB)
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={uploadingMedia}
                      className="hidden"
                      onChange={(e) => {
                        uploadMediaFiles(e.target.files, "images")
                        e.currentTarget.value = ""
                      }}
                    />
                  </label>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
                    {editing.images.map((imgUrl, idx) => (
                      <div
                        key={`${imgUrl}-${idx}`}
                        className="group relative rounded-xl border border-slate-200 bg-slate-50 overflow-hidden flex flex-col"
                      >
                        <div className="relative aspect-[3/4] w-full bg-white overflow-hidden">
                          <img
                            src={imgUrl}
                            alt={`${editing.title} - ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                          {idx === 0 && (
                            <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9.5px] font-extrabold shadow">
                              Kapak
                            </span>
                          )}
                        </div>
                        <div className="p-1.5 bg-white border-t border-slate-100 flex items-center justify-between gap-1">
                          {idx > 0 ? (
                            <button
                              type="button"
                              title="Kapak resmi yap"
                              onClick={() => {
                                const next = [...editing.images]
                                const [picked] = next.splice(idx, 1)
                                next.unshift(picked)
                                setEditing({ ...editing, images: next })
                              }}
                              className="h-6 px-1.5 rounded bg-amber-50 hover:bg-amber-100 text-amber-700 text-[10px] font-bold inline-flex items-center gap-0.5 cursor-pointer"
                            >
                              <Star className="w-3 h-3" /> Kapak
                            </button>
                          ) : (
                            <span className="text-[10px] font-bold text-emerald-700 px-1">
                              Ana Görsel
                            </span>
                          )}
                          <div className="flex items-center gap-1">
                            <label
                              title="Bu görseli değiştir"
                              className="w-6 h-6 rounded bg-indigo-50 hover:bg-indigo-100 text-indigo-700 flex items-center justify-center cursor-pointer"
                            >
                              <RefreshCw className="w-3 h-3" />
                              <input
                                type="file"
                                accept="image/*"
                                disabled={uploadingMedia}
                                className="hidden"
                                onChange={(e) => {
                                  uploadMediaFiles(e.target.files, "images", idx)
                                  e.currentTarget.value = ""
                                }}
                              />
                            </label>
                            <button
                              type="button"
                              title="Görseli sil"
                              onClick={() =>
                                setEditing({
                                  ...editing,
                                  images: editing.images.filter((_, i) => i !== idx),
                                })
                              }
                              className="w-6 h-6 rounded bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Videolar */}
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10.5px] font-bold text-slate-500 uppercase">
                    Ürün Videoları ({(editing.videos || []).length})
                  </span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={videoUrlInput}
                      onChange={(e) => setVideoUrlInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault()
                          const url = videoUrlInput.trim()
                          if (!url) return
                          setEditing({
                            ...editing,
                            videos: [...(editing.videos || []), url],
                          })
                          setVideoUrlInput("")
                        }
                      }}
                      placeholder="Veya video URL yapıştır (MP4/WEBM)..."
                      className="h-7 px-2.5 rounded border border-slate-200 text-xs w-56"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const url = videoUrlInput.trim()
                        if (!url) return
                        setEditing({
                          ...editing,
                          videos: [...(editing.videos || []), url],
                        })
                        setVideoUrlInput("")
                      }}
                      className="h-7 px-2.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
                    >
                      Ekle
                    </button>
                  </div>
                </div>

                {(editing.videos || []).length === 0 ? (
                  <div className="text-[11px] text-slate-400 py-2">
                    Henüz ürün videosu eklenmedi. Yukarıdaki <strong>Video Yükle</strong> butonuyla MP4/WEBM/MOV yükleyebilirsiniz.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {(editing.videos || []).map((vidUrl, vIdx) => (
                      <div
                        key={`${vidUrl}-${vIdx}`}
                        className="rounded-xl border border-slate-200 bg-slate-900 overflow-hidden flex flex-col"
                      >
                        <video
                          src={vidUrl}
                          controls
                          muted
                          playsInline
                          className="w-full h-44 object-cover bg-black"
                        />
                        <div className="p-2 bg-white border-t border-slate-100 flex items-center justify-between gap-2">
                          <span className="text-[10.5px] font-bold text-slate-600 truncate">
                            Video {vIdx + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setEditing({
                                ...editing,
                                videos: (editing.videos || []).filter((_, i) => i !== vIdx),
                              })
                            }
                            className="h-6 px-2 rounded bg-rose-50 hover:bg-rose-100 text-rose-600 text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" /> Sil
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Varyant ve Seçenek Yönetimi */}
            <div className="admin-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-slate-900">
                  Varyant ve Seçenek Yönetimi
                </h3>
                <span className="text-[11px] font-bold text-indigo-600">
                  Varyantlı Ürün ({editing.variants.length})
                </span>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-bold text-slate-500 uppercase">
                    Renk Seçenekleri
                  </span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={newColorInput}
                      onChange={(e) => setNewColorInput(e.target.value)}
                      placeholder="Yeni renk ekle..."
                      className="h-7 px-2.5 rounded border border-slate-200 text-xs w-36"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const col = newColorInput.trim().toLocaleUpperCase("tr-TR")
                        if (!col) return
                        setEditing({
                          ...editing,
                          variants: [
                            ...editing.variants,
                            {
                              id: `var-${Date.now()}`,
                              color: col,
                              colorHex: "#111111",
                              size: uniqueSizes[0] || "M",
                              sku: `${editing.barcode || editing.id}-${col.slice(0, 3)}`,
                              stock: 3,
                            },
                          ],
                        })
                        setNewColorInput("")
                      }}
                      className="w-7 h-7 rounded bg-indigo-600 text-white font-bold flex items-center justify-center cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {uniqueColors.map((c) => (
                    <span
                      key={c}
                      className="px-2.5 py-1 rounded-md bg-indigo-50 border border-indigo-200 text-indigo-700 font-bold text-[11px]"
                    >
                      {c}
                    </span>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-bold text-slate-500 uppercase">
                    Beden Seçenekleri
                  </span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={newSizeInput}
                      onChange={(e) => setNewSizeInput(e.target.value)}
                      placeholder="Yeni beden ekle..."
                      className="h-7 px-2.5 rounded border border-slate-200 text-xs w-36"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const sz = newSizeInput.trim().toUpperCase()
                        if (!sz) return
                        setEditing({
                          ...editing,
                          variants: [
                            ...editing.variants,
                            {
                              id: `var-${Date.now()}`,
                              color: uniqueColors[0] || "SİYAH",
                              colorHex: "#111111",
                              size: sz,
                              sku: `${editing.barcode || editing.id}-${sz}`,
                              stock: 3,
                            },
                          ],
                        })
                        setNewSizeInput("")
                      }}
                      className="w-7 h-7 rounded bg-indigo-600 text-white font-bold flex items-center justify-center cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {uniqueSizes.map((s) => (
                    <span
                      key={s}
                      className="px-2.5 py-1 rounded-md bg-indigo-50 border border-indigo-200 text-indigo-700 font-bold text-[11px]"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              </div>

              {/* Variant Rows Table */}
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[10.5px] text-slate-500 uppercase">
                    <tr>
                      <th className="p-2.5">Görsel</th>
                      <th className="p-2.5">Varyant</th>
                      <th className="p-2.5">SKU</th>
                      <th className="p-2.5">Stok</th>
                      <th className="p-2.5">Sil</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {editing.variants.map((v, vIdx) => (
                      <tr key={v.id}>
                        <td className="p-2">
                          <img
                            src={editing.images[0] || "/products/prod-01.jpg"}
                            alt=""
                            className="w-8 h-10 rounded object-cover border border-slate-200"
                          />
                        </td>
                        <td className="p-2 font-extrabold text-slate-900">
                          {v.color} / {v.size}
                        </td>
                        <td className="p-2">
                          <input
                            type="text"
                            value={v.sku}
                            onChange={(e) => {
                              const next = [...editing.variants]
                              next[vIdx] = { ...v, sku: e.target.value }
                              setEditing({ ...editing, variants: next })
                            }}
                            className="h-8 px-2 rounded border border-slate-200 font-mono w-36"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="number"
                            min={0}
                            value={v.stock}
                            onChange={(e) => {
                              const next = [...editing.variants]
                              next[vIdx] = { ...v, stock: Math.max(0, Number(e.target.value)) }
                              setEditing({ ...editing, variants: next })
                            }}
                            className="h-8 px-2 rounded border border-slate-200 font-mono font-bold w-20"
                          />
                        </td>
                        <td className="p-2">
                          <button
                            type="button"
                            onClick={() =>
                              setEditing({
                                ...editing,
                                variants: editing.variants.filter((x) => x.id !== v.id),
                              })
                            }
                            className="w-7 h-7 rounded bg-rose-50 text-rose-600 flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Sağ: Ürün Detayı + Açıklama (3. Görsel birebir) */}
          <div className="lg:col-span-4 space-y-5">
            <div className="admin-card p-5 space-y-3">
              <h3 className="text-sm font-extrabold text-slate-900">Ürün Detayı</h3>
              <div>
                <label className="block text-[10.5px] font-bold text-slate-500 uppercase mb-1">
                  Kategori
                </label>
                <select
                  value={editing.category}
                  onChange={(e) => {
                    const cat = categories.find((c) => c.slug === e.target.value)
                    setEditing({
                      ...editing,
                      category: e.target.value as AdminProduct["category"],
                      categoryLabel: cat?.name || e.target.value,
                    })
                  }}
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 font-semibold"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10.5px] font-bold text-slate-500 uppercase mb-1">
                  Marka / Koleksiyon
                </label>
                <input
                  type="text"
                  value={editing.brand || "MODASKOP"}
                  onChange={(e) => setEditing({ ...editing, brand: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-slate-50"
                />
              </div>
              <div>
                <label className="block text-[10.5px] font-bold text-slate-500 uppercase mb-1">
                  Kumaş / Kalıp
                </label>
                <input
                  type="text"
                  value={editing.fabric}
                  onChange={(e) => setEditing({ ...editing, fabric: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-slate-50"
                />
              </div>
            </div>

            <div className="admin-card p-5 space-y-2">
              <h3 className="text-sm font-extrabold text-slate-900">Açıklama</h3>
              <textarea
                rows={7}
                value={editing.description}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                className="w-full p-3 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white text-xs leading-relaxed"
              />
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Sub-Navigation Bar (2. ve 4. Görsel birebir) */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-6 overflow-x-auto">
          <span className="text-sm font-extrabold text-slate-900 py-3 whitespace-nowrap">
            Ürün Yönetimi
          </span>
          {(
            [
              ["urunler", "Ürünler"],
              ["kategoriler", "Kategoriler"],
              ["koleksiyonlar", "Koleksiyonlar"],
              ["markalar", "Markalar"],
              ["etiketler", "Etiketler"],
              ["stok", "Stok Birimleri"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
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
        <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-700">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          Katalog &amp; Pazaryeri Fiyat Eşitleme Aktif
        </span>
      </div>

      {/* ==================== 2. GÖRSEL: ÜRÜNLER LİSTESİ ==================== */}
      {subTab === "urunler" && (
        <div className="space-y-3">
          <datalist id="modaskop-size-presets">
            {ORDERED_SIZES.map((sz) => (
              <option key={sz} value={sz} />
            ))}
          </datalist>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center rounded-lg bg-white border border-slate-200 p-0.5 text-xs font-bold">
                {(
                  [
                    ["all", "Tümü"],
                    ["active", "Aktif"],
                    ["passive", "Pasif"],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setStatusFilter(key)}
                    className={`h-8 px-2.5 rounded-md transition cursor-pointer ${
                      statusFilter === key
                        ? "bg-[#1565c0] text-white"
                        : "text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Hızlı ara.."
                  className="h-9 pl-8 pr-3 rounded-lg bg-white border border-slate-200 text-xs w-52 focus:outline-none focus:border-[#1565c0]"
                />
              </div>
              {selectedIds.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleBulkActivate(true)}
                    className="h-9 px-2.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Aktif Yap ({selectedIds.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBulkActivate(false)}
                    className="h-9 px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-700 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Pasif Yap ({selectedIds.length})
                  </button>
                  <button
                    type="button"
                    onClick={handleBulkDelete}
                    className="h-9 px-2.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Sil ({selectedIds.length})
                  </button>
                  <span className="w-px h-5 bg-slate-200 mx-0.5" />
                  {[30, 50, 70].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => onRequestBulkPreview(selectedIds, pct)}
                      className="h-9 px-2.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-xs font-extrabold cursor-pointer"
                    >
                      Seçili ({selectedIds.length}) %{pct}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={startNewProduct}
                className="h-9 px-3.5 rounded-lg bg-[#10b981] hover:bg-[#059669] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Yeni Ürün
              </button>
              <button
                type="button"
                onClick={() => setShowXmlExport(true)}
                className="h-9 px-3.5 rounded-lg bg-[#1d6ef2] hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                XML İşlemleri
              </button>
              <button
                type="button"
                onClick={exportProductsCsv}
                className="h-9 px-3.5 rounded-lg bg-[#1d6ef2] hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" /> Excel İşlemleri
              </button>
            </div>
          </div>

          <div className="admin-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600">
                  <tr>
                    <th className="p-3 w-8">
                      <input
                        type="checkbox"
                        checked={
                          filteredProducts.length > 0 &&
                          selectedIds.length === filteredProducts.length
                        }
                        onChange={(e) =>
                          setSelectedIds(
                            e.target.checked ? filteredProducts.map((p) => p.id) : []
                          )
                        }
                      />
                    </th>
                    <th className="p-3">No</th>
                    <th className="p-3">Resim</th>
                    <th className="p-3">Ürün Bilgileri</th>
                    <th className="p-3 text-center">Hızlı Fiyat (Alış / Satış / Kampanya)</th>
                    <th className="p-3 text-left">Hızlı Beden &amp; Stok (Ekle / Çıkar)</th>
                    <th className="p-3 text-center">Desi</th>
                    <th className="p-3 text-center">Stok</th>
                    <th className="p-3 text-center">İşlemler</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredProducts.map((p, idx) => {
                    const totalStock = p.variants.reduce((s, v) => s + v.stock, 0)
                    const calc = computeProtectedUnitDiscount(p, campaign)
                    const no = 5556 - idx
                    const isActive = p.isActive !== false
                    const draft = getPriceDraft(p, calc.discountedUnitPriceKurus)
                    const hasPriceDraft = Boolean(priceDrafts[p.id])
                    const sizeDraft = sizeDrafts[p.id] || { size: "", stock: "5" }
                    const isBusy = busyProductId === p.id
                    return (
                      <tr
                        key={p.id}
                        className={`hover:bg-slate-50/80 transition ${
                          !isActive ? "bg-slate-50/70 opacity-75" : ""
                        }`}
                      >
                        <td className="p-3">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(p.id)}
                            onChange={(e) =>
                              setSelectedIds((cur) =>
                                e.target.checked
                                  ? [...cur, p.id]
                                  : cur.filter((id) => id !== p.id)
                              )
                            }
                          />
                        </td>
                        <td className="p-3 font-mono font-bold text-[#1565c0]">{no}</td>
                        <td className="p-3">
                          <img
                            src={p.images[0] || "/products/prod-01.jpg"}
                            alt={p.title}
                            onMouseEnter={(e) => {
                              const rect = e.currentTarget.getBoundingClientRect()
                              setHoverPreview({
                                src: p.images[0] || "/products/prod-01.jpg",
                                title: p.title,
                                x: rect.right + 14,
                                y: rect.top + rect.height / 2,
                              })
                            }}
                            onMouseLeave={() => setHoverPreview(null)}
                            className="w-10 h-14 rounded object-cover border border-slate-200 transition-transform duration-150 hover:scale-110 hover:ring-2 hover:ring-[#1565c0] cursor-zoom-in"
                          />
                        </td>
                        <td className="p-3 space-y-0.5 min-w-[200px]">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <button
                              type="button"
                              onClick={() => setEditing(JSON.parse(JSON.stringify(p)))}
                              className="font-bold text-slate-900 hover:text-[#1565c0] text-left cursor-pointer"
                            >
                              {p.title}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleProductActive(p)}
                              title={isActive ? "Pasif yap" : "Aktif yap"}
                              className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold inline-flex items-center gap-0.5 cursor-pointer ${
                                isActive
                                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
                                  : "bg-slate-200 text-slate-600 border border-slate-300 hover:bg-slate-300"
                              }`}
                            >
                              {isActive ? (
                                <>
                                  <CheckCircle2 className="w-3 h-3" /> Aktif
                                </>
                              ) : (
                                <>
                                  <XCircle className="w-3 h-3" /> Pasif
                                </>
                              )}
                            </button>
                          </div>
                          <div className="text-[10.5px] text-slate-500">
                            Kategori: <strong className="text-slate-700">{p.categoryLabel}</strong>
                          </div>
                          <div className="text-[10.5px] text-slate-400 font-mono">
                            Kodu: {p.variants[0]?.sku || p.id} · Barkod: {p.barcode || p.id}
                          </div>
                          <div className="text-[10px] font-bold text-slate-500">
                            {p.brand || "MODASKOP"}
                          </div>
                        </td>
                        <td className="p-2.5 tabular-nums">
                          <div className="w-[188px] mx-auto space-y-1">
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="text-[10px] font-bold text-slate-500 w-14 text-right">
                                Alış
                              </span>
                              <div className="relative flex-1">
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  value={draft.cost}
                                  onChange={(e) =>
                                    updatePriceDraft(
                                      p,
                                      calc.discountedUnitPriceKurus,
                                      "cost",
                                      e.target.value
                                    )
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                      saveQuickPrice(p, calc.discountedUnitPriceKurus)
                                    } else if (e.key === "Escape") {
                                      cancelPriceDraft(p.id)
                                    }
                                  }}
                                  className="w-full h-6 pl-2 pr-5 rounded border border-slate-200 bg-white focus:border-[#1565c0] focus:outline-none text-[11px] font-mono text-slate-700"
                                />
                                <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[9px] text-slate-400">
                                  ₺
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="text-[10px] font-bold text-slate-600 w-14 text-right">
                                Satış
                              </span>
                              <div className="relative flex-1">
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  value={draft.regular}
                                  onChange={(e) =>
                                    updatePriceDraft(
                                      p,
                                      calc.discountedUnitPriceKurus,
                                      "regular",
                                      e.target.value
                                    )
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                      saveQuickPrice(p, calc.discountedUnitPriceKurus)
                                    } else if (e.key === "Escape") {
                                      cancelPriceDraft(p.id)
                                    }
                                  }}
                                  className="w-full h-6 pl-2 pr-5 rounded border border-slate-200 bg-white focus:border-[#1565c0] focus:outline-none text-[11px] font-mono font-bold text-slate-800"
                                />
                                <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[9px] text-slate-400">
                                  ₺
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="text-[10px] font-extrabold text-emerald-700 w-14 text-right">
                                Kampanya
                              </span>
                              <div className="relative flex-1">
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  value={draft.campaign}
                                  onChange={(e) =>
                                    updatePriceDraft(
                                      p,
                                      calc.discountedUnitPriceKurus,
                                      "campaign",
                                      e.target.value
                                    )
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                      saveQuickPrice(p, calc.discountedUnitPriceKurus)
                                    } else if (e.key === "Escape") {
                                      cancelPriceDraft(p.id)
                                    }
                                  }}
                                  className="w-full h-6 pl-2 pr-5 rounded border border-emerald-300 bg-emerald-50/40 focus:bg-white focus:border-emerald-600 focus:outline-none text-[11px] font-mono font-extrabold text-emerald-900"
                                />
                                <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[9px] text-emerald-600">
                                  ₺
                                </span>
                              </div>
                            </div>
                            {hasPriceDraft && (
                              <div className="flex items-center justify-end gap-1 pt-0.5">
                                <button
                                  type="button"
                                  disabled={savingPriceId === p.id}
                                  onClick={() =>
                                    saveQuickPrice(p, calc.discountedUnitPriceKurus)
                                  }
                                  className="h-6 px-2 rounded bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-[10px] font-bold inline-flex items-center gap-0.5 cursor-pointer"
                                >
                                  <Check className="w-3 h-3" /> Kaydet
                                </button>
                                <button
                                  type="button"
                                  onClick={() => cancelPriceDraft(p.id)}
                                  className="h-6 px-1.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 text-[10px] font-bold inline-flex items-center cursor-pointer"
                                  title="İptal"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="p-2.5 min-w-[270px]">
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap gap-1">
                              {p.variants.length === 0 ? (
                                <span className="text-[10.5px] text-slate-400 italic">
                                  Beden tanımlı değil
                                </span>
                              ) : (
                                p.variants.map((v) => {
                                  const stockVal =
                                    stockDrafts[v.id] !== undefined
                                      ? stockDrafts[v.id]
                                      : String(v.stock)
                                  return (
                                    <div
                                      key={v.id}
                                      className={`inline-flex items-center rounded-md border text-[10.5px] overflow-hidden ${
                                        v.stock > 0
                                          ? "bg-indigo-50/70 border-indigo-200 text-indigo-900"
                                          : "bg-rose-50/70 border-rose-200 text-rose-700"
                                      }`}
                                    >
                                      <span className="px-1.5 py-0.5 font-extrabold">
                                        {v.size}
                                      </span>
                                      <input
                                        type="number"
                                        min={0}
                                        value={stockVal}
                                        disabled={isBusy}
                                        title={`${v.size} stok adedi (Enter veya dışarı tıklayınca kaydeder)`}
                                        onChange={(e) =>
                                          setStockDrafts((cur) => ({
                                            ...cur,
                                            [v.id]: e.target.value,
                                          }))
                                        }
                                        onBlur={(e) =>
                                          handleQuickUpdateVariantStock(
                                            p,
                                            v.id,
                                            e.target.value
                                          )
                                        }
                                        onKeyDown={(e) => {
                                          if (e.key === "Enter") {
                                            handleQuickUpdateVariantStock(
                                              p,
                                              v.id,
                                              (e.target as HTMLInputElement).value
                                            )
                                          }
                                        }}
                                        className="w-10 h-5 px-1 text-center font-mono font-bold bg-white/90 border-x border-indigo-200/70 focus:outline-none focus:bg-white text-[10.5px]"
                                      />
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() =>
                                          handleQuickRemoveSize(p, v.id, v.size)
                                        }
                                        title={`${v.size} bedenini çıkar`}
                                        className="px-1 h-5 hover:bg-rose-100 hover:text-rose-700 text-slate-400 flex items-center justify-center cursor-pointer"
                                      >
                                        <X className="w-3 h-3" />
                                      </button>
                                    </div>
                                  )
                                })
                              )}
                            </div>

                            <div className="flex items-center gap-1">
                              <input
                                type="text"
                                list="modaskop-size-presets"
                                value={sizeDraft.size}
                                disabled={isBusy}
                                onChange={(e) =>
                                  setSizeDrafts((cur) => ({
                                    ...cur,
                                    [p.id]: {
                                      size: e.target.value,
                                      stock: cur[p.id]?.stock ?? "5",
                                    },
                                  }))
                                }
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault()
                                    handleQuickAddSize(p)
                                  }
                                }}
                                placeholder="+ Beden (S, 38..)"
                                className="h-6 px-2 rounded border border-slate-200 bg-white focus:border-[#1565c0] focus:outline-none text-[10.5px] w-28"
                              />
                              <input
                                type="number"
                                min={0}
                                value={sizeDraft.stock}
                                disabled={isBusy}
                                onChange={(e) =>
                                  setSizeDrafts((cur) => ({
                                    ...cur,
                                    [p.id]: {
                                      size: cur[p.id]?.size ?? "",
                                      stock: e.target.value,
                                    },
                                  }))
                                }
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault()
                                    handleQuickAddSize(p)
                                  }
                                }}
                                title="Eklenecek beden stoğu"
                                className="h-6 px-1.5 rounded border border-slate-200 bg-white focus:border-[#1565c0] focus:outline-none text-[10.5px] font-mono w-12 text-center"
                              />
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleQuickAddSize(p)}
                                title="Beden Ekle"
                                className="h-6 px-2 rounded bg-[#10b981] hover:bg-[#059669] disabled:opacity-50 text-white text-[10px] font-extrabold inline-flex items-center gap-0.5 cursor-pointer"
                              >
                                <Plus className="w-3 h-3" /> Ekle
                              </button>
                            </div>
                          </div>
                        </td>
                        <td className="p-3 text-center font-mono text-slate-600">
                          {p.desi ?? 1}
                        </td>
                        <td className="p-3 text-center font-extrabold tabular-nums">
                          {totalStock}
                        </td>
                        <td className="p-3">
                          <div className="grid grid-cols-2 gap-1 w-16 mx-auto">
                            <button
                              type="button"
                              onClick={() => setEditing(JSON.parse(JSON.stringify(p)))}
                              title="Düzenle"
                              className="w-7 h-7 rounded bg-violet-600 hover:bg-violet-700 text-white flex items-center justify-center cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(p.title)
                                onNotify("Ürün adı kopyalandı.")
                              }}
                              title="Kopyala"
                              className="w-7 h-7 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <a
                              href={`/urun/${p.slug}`}
                              target="_blank"
                              rel="noreferrer"
                              title="Ürün Sayfası"
                              className="w-7 h-7 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center"
                            >
                              <Link2 className="w-3.5 h-3.5" />
                            </a>
                            <button
                              type="button"
                              onClick={() => setEditing(JSON.parse(JSON.stringify(p)))}
                              title="Kampanya / Stok"
                              className="w-7 h-7 rounded bg-emerald-500 hover:bg-emerald-600 text-white text-[10px] font-black flex items-center justify-center cursor-pointer"
                            >
                              %{calc.effectiveDiscountPct}
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
          {hoverPreview && (
            <div
              className="fixed z-50 pointer-events-none rounded-2xl bg-white border border-slate-200 shadow-2xl p-2 w-[270px]"
              style={{
                left: Math.min(
                  hoverPreview.x,
                  typeof window !== "undefined" ? window.innerWidth - 290 : hoverPreview.x
                ),
                top: Math.max(
                  16,
                  Math.min(
                    hoverPreview.y - 190,
                    typeof window !== "undefined" ? window.innerHeight - 410 : hoverPreview.y
                  )
                ),
              }}
            >
              <img
                src={hoverPreview.src}
                alt={hoverPreview.title}
                className="w-full h-[340px] object-cover rounded-xl bg-slate-50"
              />
              <div className="mt-1.5 px-1 text-[11px] font-bold text-slate-800 line-clamp-1 text-center">
                {hoverPreview.title}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== 4. GÖRSEL: KATEGORİLER ==================== */}
      {subTab === "kategoriler" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Hızlı ara.."
                className="h-9 pl-8 pr-3 rounded-lg bg-white border border-slate-200 text-xs w-56"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowNewCatModal(true)}
                className="h-9 px-3.5 rounded-lg bg-[#10b981] hover:bg-[#059669] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Yeni Kategori
              </button>
              <button
                type="button"
                onClick={() => onNotify("Kategori ağacı hiyerarşisi güncel.")}
                className="h-9 px-3.5 rounded-lg bg-amber-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FolderTree className="w-3.5 h-3.5" /> Kategori Ağacı
              </button>
              <button
                type="button"
                onClick={() => onNotify("Pazaryeri eşleştirmeleri aktif.")}
                className="h-9 px-3.5 rounded-lg bg-[#1d6ef2] text-white text-xs font-bold cursor-pointer"
              >
                Pazaryeri Eşleştirmeleri
              </button>
            </div>
          </div>

          <div className="admin-card overflow-hidden">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600">
                <tr>
                  <th className="p-3">No</th>
                  <th className="p-3">Kategori Adı</th>
                  <th className="p-3">Üst Kategori</th>
                  <th className="p-3 text-center">Durum</th>
                  <th className="p-3">Pazaryeri Eşleştirmeleri</th>
                  <th className="p-3 text-center">Sıra</th>
                  <th className="p-3 text-center">İşlemler</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCategories.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="p-3 font-mono font-bold text-[#1565c0]">{c.no}</td>
                    <td className="p-3 font-bold text-slate-900">{c.name}</td>
                    <td className="p-3 text-slate-500">{c.parentName}</td>
                    <td className="p-3 text-center">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 mx-auto" />
                    </td>
                    <td className="p-3">
                      <div className="flex items-center gap-1.5">
                        {MARKETPLACE_BADGES.map((m) => (
                          <span
                            key={m.key}
                            className={`w-6 h-6 rounded-full text-[9px] font-black inline-flex items-center justify-center ${m.bg}`}
                          >
                            {m.label}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="p-3 text-center font-mono">{c.sortOrder}</td>
                    <td className="p-3">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => onNotify(`${c.name} kategorisi aktif.`)}
                          className="w-7 h-7 rounded bg-violet-600 text-white flex items-center justify-center cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await onSaveCategories(categories.filter((x) => x.id !== c.id))
                          }}
                          className="w-7 h-7 rounded bg-rose-500 text-white flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Diğer Alt Sekmeler (Koleksiyonlar, Markalar, Etiketler, Stok Birimleri) */}
      {subTab !== "urunler" && subTab !== "kategoriler" && (
        <div className="admin-card p-8 text-center text-xs text-slate-500 space-y-2">
          <div className="text-sm font-extrabold text-slate-900 uppercase">{subTab}</div>
          <p>
            MODASKOP ürün kataloğundaki tüm {products.length} ürün ve varyantlar bu bölümle
            otomatik senkronizedir.
          </p>
        </div>
      )}

      {/* Yeni Kategori Modalı */}
      {showNewCatModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          onClick={() => setShowNewCatModal(false)}
        >
          <div
            className="bg-white rounded-xl max-w-md w-full p-5 space-y-4 text-xs shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-extrabold text-slate-900">Yeni Kategori Ekle</h3>
            <div>
              <label className="block font-bold mb-1">Kategori Adı *</label>
              <input
                type="text"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="Örn: Triko"
                className="w-full h-9 px-3 rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">Üst Kategori (Opsiyonel)</label>
              <input
                type="text"
                value={newCatParent}
                onChange={(e) => setNewCatParent(e.target.value)}
                placeholder="Örn: ÜST GİYİM"
                className="w-full h-9 px-3 rounded-lg border border-slate-300"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewCatModal(false)}
                className="h-9 px-4 rounded-lg border border-slate-300 font-bold cursor-pointer"
              >
                Vazgeç
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!newCatName.trim()) return
                  const slug = newCatName
                    .trim()
                    .toLocaleLowerCase("tr-TR")
                    .replace(/\s+/g, "-")
                  await onSaveCategories([
                    {
                      id: `cat-${Date.now()}`,
                      no: 281 + categories.length,
                      name: newCatName.trim(),
                      parentName: newCatParent.trim(),
                      slug,
                      active: true,
                      sortOrder: categories.length,
                    },
                    ...categories,
                  ])
                  setNewCatName("")
                  setNewCatParent("")
                  setShowNewCatModal(false)
                }}
                className="h-9 px-4 rounded-lg bg-[#10b981] text-white font-bold cursor-pointer"
              >
                Ekle
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
