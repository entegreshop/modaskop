"use client"

import React, { useState } from "react"
import {
  BarChart3,
  Bot,
  Check,
  Code2,
  FileCode2,
  FileText,
  KeyRound,
  Megaphone,
  Pencil,
  Printer,
  Search,
  Sparkles,
  Tag,
  Trash2,
  Upload,
} from "lucide-react"
import type { StoreSettings } from "@/lib/server-db"

type SettingsTopTab =
  | "store"
  | "contracts"
  | "marketing"
  | "labels"
  | "currencies"
  | "taxes"
  | "languages"
  | "webservice"
  | "staff"
  | "license"

const SETTINGS_TOP_TABS: Array<{ id: SettingsTopTab; label: string }> = [
  { id: "store", label: "Mağaza Ayarları" },
  { id: "contracts", label: "Sözleşmeler ve Metinler" },
  { id: "marketing", label: "Pazarlama ve Doğrulama" },
  { id: "labels", label: "Yazdırma Etiketleri" },
  { id: "currencies", label: "Para Birimleri" },
  { id: "taxes", label: "Vergiler" },
  { id: "languages", label: "Diller" },
  { id: "webservice", label: "Web Servis" },
  { id: "staff", label: "Personeller" },
  { id: "license", label: "Lisans" },
]

const CONTRACT_ITEMS = [
  { id: "mesafeli", label: "Mesafeli Satış Sözleşmesi" },
  { id: "onbilgi", label: "Ön Bilgilendirme Formu" },
  { id: "kvkk", label: "KVKK Aydınlatma Metni" },
  { id: "iade", label: "İptal ve İade Şartları" },
  { id: "gizlilik", label: "Gizlilik ve Çerez Politikası" },
] as const

const LABEL_TEMPLATES = [
  {
    id: "kargo",
    title: "Kargo Fişi Şablonu",
    badge: "A5 • Dikey • 1 Kopya",
    desc: "Siparişleriniz için barkodlu ve şeffaf kargo kutu içerikli kargo fişi tasarım şablonu.",
  },
  {
    id: "fatura",
    title: "Fatura / E-Arşiv Şablonu",
    badge: "A4 • Dikey",
    desc: "Resmi E-Fatura ve E-Arşiv çıktı düzeni ve kağıt ebat ayarları.",
  },
  {
    id: "irsaliye",
    title: "Sevk İrsaliyesi Şablonu",
    badge: "A5 • Dikey",
    desc: "Depo toplama ve sevk irsaliyesi yazdırma şablonu.",
  },
  {
    id: "barkod",
    title: "Ürün Barkod Etiketi",
    badge: "Termal (100×150 mm)",
    desc: "Termal barkod yazıcılar için ürün ve beden barkod etiketi.",
  },
] as const

type MarketingKey =
  | "searchEngines"
  | "facebookPixel"
  | "googleAnalytics"
  | "googleAds"
  | "gtm"
  | "openaiAds"
  | "tiktokPixel"
  | "yandexMetrika"
  | "robotsTxt"
  | "llmsTxt"
  | "scripts"
  | "files"

function ToggleSwitch({
  checked,
  onChange,
}: {
  checked: boolean
  onChange: (next: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition cursor-pointer ${
        checked ? "bg-emerald-500" : "bg-slate-300"
      }`}
    >
      <span
        className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow transition ${
          checked ? "translate-x-5.5" : "translate-x-1"
        }`}
        style={{ width: 18, height: 18, transform: checked ? "translateX(22px)" : "translateX(3px)" }}
      />
    </button>
  )
}

export function AdminSettingsTab({
  settings,
  adminEmail = "modaskop@gmail.com",
  onChangeSettings,
  onSaveAll,
  onOpenPasswordModal,
  onNotify,
}: {
  settings: StoreSettings
  adminEmail?: string
  onChangeSettings: (next: StoreSettings) => void
  onSaveAll?: () => Promise<void>
  onOpenPasswordModal?: () => void
  onNotify?: (msg: string) => void
}) {
  const [topTab, setTopTab] = useState<SettingsTopTab>("store")
  const [storeCat, setStoreCat] = useState("general")
  const [contractKey, setContractKey] = useState<string>("mesafeli")
  const [marketingKey, setMarketingKey] = useState<MarketingKey>("searchEngines")
  const [uploadingLogo, setUploadingLogo] = useState(false)
  const [newVfName, setNewVfName] = useState("")
  const [newVfContent, setNewVfContent] = useState("")

  const sp = settings.storeProfile
  const integ = settings.integrations

  const updateInteg = (patch: Partial<StoreSettings["integrations"]>) => {
    onChangeSettings({
      ...settings,
      integrations: { ...integ, ...patch },
    })
  }

  const handleLogoUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return
    const formData = new FormData()
    formData.append("file", files[0])
    setUploadingLogo(true)
    try {
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: formData,
      })
      const data = await res.json()
      if (!res.ok || !data.ok || !data.files?.[0]?.url) {
        onNotify?.(data.error || "Logo yüklenemedi.")
        return
      }
      onChangeSettings({
        ...settings,
        storeProfile: { ...sp, logoUrl: data.files[0].url },
      })
      onNotify?.("Logo yüklendi. Vitrine yansıtmak için Kaydet butonuna basın.")
    } catch {
      onNotify?.("Logo yüklenirken bağlantı hatası oluştu.")
    } finally {
      setUploadingLogo(false)
    }
  }

  const marketingItems: Array<{
    key: MarketingKey
    label: string
    active: boolean
    badge?: string
    iconBg?: string
    icon: React.ReactNode
  }> = [
    {
      key: "searchEngines",
      label: "Arama Motorları",
      active: integ.searchEnginesEnabled !== false && Boolean(
        integ.googleVerificationCode ||
          integ.facebookVerificationCode ||
          integ.yandexVerificationCode ||
          integ.bingVerificationCode ||
          integ.pinterestVerificationCode
      ),
      icon: <Search className="w-4 h-4 text-slate-800" />,
    },
    {
      key: "facebookPixel",
      label: "Facebook Pixel",
      active: integ.metaPixelEnabled !== false && Boolean(integ.metaPixelId),
      icon: (
        <span className="w-4 h-4 rounded-full bg-[#1877f2] text-white text-[10px] font-black inline-flex items-center justify-center">
          f
        </span>
      ),
    },
    {
      key: "googleAnalytics",
      label: "Google Analytics",
      active: integ.ga4Enabled !== false && Boolean(integ.ga4MeasurementId),
      icon: <BarChart3 className="w-4 h-4 text-amber-500" />,
    },
    {
      key: "googleAds",
      label: "Google Ads",
      active: integ.googleAdsEnabled !== false && Boolean(integ.googleAdsConversionId),
      icon: <Megaphone className="w-4 h-4 text-emerald-600" />,
    },
    {
      key: "gtm",
      label: "Google Tag Manager",
      active: integ.gtmEnabled !== false && Boolean(integ.gtmId),
      icon: <Tag className="w-4 h-4 text-blue-600" />,
    },
    {
      key: "openaiAds",
      label: "OpenAI Ads",
      active: Boolean(integ.openaiAdsEnabled && integ.openaiAdsPixelId),
      icon: <Sparkles className="w-4 h-4 text-slate-800" />,
    },
    {
      key: "tiktokPixel",
      label: "TikTok Pixel",
      active: Boolean(integ.tiktokPixelEnabled && integ.tiktokPixelId),
      icon: (
        <span className="w-4 h-4 rounded bg-slate-900 text-white text-[9px] font-black inline-flex items-center justify-center">
          T
        </span>
      ),
    },
    {
      key: "yandexMetrika",
      label: "Yandex Metrika",
      active: Boolean(integ.yandexMetrikaEnabled && integ.yandexMetrikaId),
      icon: <BarChart3 className="w-4 h-4 text-rose-500" />,
    },
    {
      key: "robotsTxt",
      label: "Robots.txt",
      active: integ.robotsTxtEnabled !== false && Boolean(integ.robotsTxtContent),
      icon: <Bot className="w-4 h-4 text-slate-700" />,
    },
    {
      key: "llmsTxt",
      label: "LLMs.txt",
      active: integ.llmsTxtEnabled !== false && Boolean(integ.llmsTxtContent),
      icon: <FileCode2 className="w-4 h-4 text-slate-700" />,
    },
    {
      key: "scripts",
      label: "Scriptler",
      active:
        integ.scriptsEnabled !== false &&
        Boolean(integ.customHeadScripts || integ.customBodyScripts),
      icon: <Code2 className="w-4 h-4 text-slate-700" />,
    },
    {
      key: "files",
      label: "Dosyalar",
      active: Boolean(integ.verificationFiles && integ.verificationFiles.length > 0),
      icon: <FileText className="w-4 h-4 text-slate-700" />,
    },
  ]

  const generateDefaultLlmsTxt = () => {
    const dom = sp.domain || "modaskop.com"
    const md = `# ${sp.brandName || "MODASKOP"}\n\n> ${sp.brandSlogan || "1 Ürün Al, Diğerlerinde %70'e Varan İndirimi Kap!"}\n\n## Mağaza\n- Web: https://${dom}\n- Sitemap: https://${dom}/sitemap.xml\n- Meta Feed: https://${dom}/api/feeds/meta.xml\n- Google Merchant Feed: https://${dom}/api/feeds/google-merchant.xml\n`
    updateInteg({ llmsTxtEnabled: true, llmsTxtContent: md })
    onNotify?.("LLMs.txt taslağı oluşturuldu.")
  }

  return (
    <div className="space-y-5 pb-16">
      {/* Top 10-Tab Settings Sub-Bar (giyimfirsatlari.com/admin birebir) */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 flex items-center gap-6 overflow-x-auto">
        <span className="text-sm font-extrabold text-slate-900 py-3 whitespace-nowrap">
          Ayarlar
        </span>
        {SETTINGS_TOP_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTopTab(t.id)}
            className={`py-3 text-xs font-bold border-b-2 transition whitespace-nowrap cursor-pointer ${
              topTab === t.id
                ? "border-[#1565c0] text-[#1565c0]"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ==================== MAĞAZA AYARLARI (?tab=store) ==================== */}
      {topTab === "store" && (
        <div className="flex flex-col md:flex-row items-start gap-5">
          {/* Left 6-Item Store Menu */}
          <div className="w-full md:w-60 shrink-0 bg-white rounded-xl border border-slate-200 overflow-hidden">
            {[
              { id: "general", label: "Genel & Alan Adı" },
              { id: "cardband", label: "Kart Altı Animasyonlu Bant" },
              { id: "payments", label: "Ödeme & Kapıda Ödeme" },
              { id: "announcements", label: "Üst Duyuru Bandı" },
              { id: "faqs", label: "Sıkça Sorulan Sorular" },
              { id: "security", label: "Güvenlik & Şifre" },
            ].map((c, idx, arr) => {
              const sel = storeCat === c.id
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setStoreCat(c.id)
                    const el = document.getElementById(`modaskop-store-${c.id}`)
                    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" })
                  }}
                  className={`w-full flex items-center justify-between px-4 py-3 text-xs transition cursor-pointer ${
                    idx !== arr.length - 1 ? "border-b border-slate-100" : ""
                  } ${
                    sel
                      ? "bg-[#dde9fb] text-[#1e3a8a] font-bold"
                      : "bg-white text-slate-700 hover:bg-slate-50 font-medium"
                  }`}
                >
                  <span>{c.label}</span>
                  <span>›</span>
                </button>
              )
            })}
          </div>

          {/* Right Cards */}
          <div className="flex-1 w-full space-y-5 text-xs">
            {/* Logo Card (1. Görsel Birebir) */}
            <div id="modaskop-store-general" className="admin-card p-6 space-y-4">
              <h3 className="text-[15px] font-bold text-slate-900 border-b border-slate-100 pb-2.5">
                Mağaza Logosu (Header, Footer &amp; Kargo Fişi)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                <label className="sm:col-span-4 h-24 rounded-xl border-2 border-dashed border-slate-300 hover:border-[#1565c0] bg-slate-50 flex flex-col items-center justify-center p-2 cursor-pointer transition">
                  {sp.logoUrl ? (
                    <img
                      src={sp.logoUrl}
                      alt={sp.brandName}
                      style={{ maxHeight: Math.min(64, sp.logoHeight) }}
                      className="object-contain"
                    />
                  ) : (
                    <>
                      <span className="font-black tracking-[0.2em] text-slate-900 text-base">
                        {sp.brandName}
                      </span>
                      <span className="text-[10px] text-slate-400 mt-1">
                        Logo seçmek için tıklayın
                      </span>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml,image/avif"
                    disabled={uploadingLogo}
                    className="hidden"
                    onChange={(e) => {
                      handleLogoUpload(e.target.files)
                      e.currentTarget.value = ""
                    }}
                  />
                </label>
                <div className="sm:col-span-8 space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="h-9 px-3.5 rounded-lg bg-[#1565c0] hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      {uploadingLogo ? "Yükleniyor..." : "Bilgisayardan Logo Yükle"}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/svg+xml,image/avif"
                        disabled={uploadingLogo}
                        className="hidden"
                        onChange={(e) => {
                          handleLogoUpload(e.target.files)
                          e.currentTarget.value = ""
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeSettings({
                          ...settings,
                          storeProfile: { ...sp, logoUrl: "", logoHeight: 40 },
                        })
                      }
                      className="h-9 px-3 rounded-lg bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-bold cursor-pointer"
                    >
                      Varsayılan Logo
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeSettings({
                          ...settings,
                          storeProfile: { ...sp, logoUrl: "" },
                        })
                      }
                      className="h-9 px-3 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Logoyu Kaldır
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Logo Görsel URL</label>
                      <input
                        type="text"
                        value={sp.logoUrl}
                        placeholder="/logo.png veya https://..."
                        onChange={(e) =>
                          onChangeSettings({
                            ...settings,
                            storeProfile: { ...sp, logoUrl: e.target.value },
                          })
                        }
                        className="w-full h-9 px-3 rounded-lg border border-slate-300 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Logo Yüksekliği: <span className="text-[#1565c0]">{sp.logoHeight}px</span>
                      </label>
                      <input
                        type="range"
                        min={24}
                        max={64}
                        value={sp.logoHeight}
                        onChange={(e) =>
                          onChangeSettings({
                            ...settings,
                            storeProfile: { ...sp, logoHeight: Number(e.target.value) || 40 },
                          })
                        }
                        className="w-full accent-[#1565c0]"
                      />
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Şeffaf arka planlı yatay PNG veya SVG logo önerilir. Yükledikten sonra sağ alttaki{" "}
                    <strong>Kaydet</strong> butonuna basın.
                  </p>
                </div>
              </div>
            </div>

            {/* Domain & Brand Identity */}
            <div className="admin-card p-6 space-y-4">
              <h3 className="text-[15px] font-bold text-slate-900 border-b border-slate-100 pb-2.5">
                Mağaza &amp; Alan Adı Kimliği
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Alan Adı (Domain)</label>
                  <input
                    type="text"
                    value={sp.domain}
                    onChange={(e) =>
                      onChangeSettings({
                        ...settings,
                        storeProfile: { ...sp, domain: e.target.value },
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Marka Adı</label>
                  <input
                    type="text"
                    value={sp.brandName}
                    onChange={(e) =>
                      onChangeSettings({
                        ...settings,
                        storeProfile: { ...sp, brandName: e.target.value },
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Header Rozeti</label>
                  <input
                    type="text"
                    value={sp.brandBadge}
                    onChange={(e) =>
                      onChangeSettings({
                        ...settings,
                        storeProfile: { ...sp, brandBadge: e.target.value },
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">WhatsApp Sipariş Hattı</label>
                  <input
                    type="text"
                    value={settings.whatsappNumber}
                    onChange={(e) =>
                      onChangeSettings({ ...settings, whatsappNumber: e.target.value })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 font-mono"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">Alt Slogan</label>
                  <input
                    type="text"
                    value={sp.brandSlogan}
                    onChange={(e) =>
                      onChangeSettings({
                        ...settings,
                        storeProfile: { ...sp, brandSlogan: e.target.value },
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-300"
                  />
                </div>
              </div>
            </div>

            {/* Kart Altı Animasyonlu Bant */}
            <div id="modaskop-store-cardband" className="admin-card p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                <h3 className="text-[15px] font-bold text-slate-900">
                  Ürün Kartı Animasyonlu Bant Ayarları (Resim Altı)
                </h3>
                <label className="flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sp.cardPromoBandEnabled}
                    onChange={(e) =>
                      onChangeSettings({
                        ...settings,
                        storeProfile: { ...sp, cardPromoBandEnabled: e.target.checked },
                      })
                    }
                  />
                  Bant Aktif
                </label>
              </div>
              <div className="space-y-2.5">
                {sp.cardPromoBands.map((band, bIdx) => (
                  <div
                    key={bIdx}
                    className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center p-3 rounded-xl bg-slate-50 border border-slate-200"
                  >
                    <input
                      type="text"
                      value={band.text}
                      onChange={(e) => {
                        const next = [...sp.cardPromoBands]
                        next[bIdx] = { ...band, text: e.target.value }
                        onChangeSettings({
                          ...settings,
                          storeProfile: { ...sp, cardPromoBands: next },
                        })
                      }}
                      className="md:col-span-5 h-8 px-2.5 rounded border border-slate-300 bg-white font-semibold"
                    />
                    <div className="md:col-span-2 flex items-center gap-1.5">
                      <input
                        type="color"
                        value={band.bgColor}
                        onChange={(e) => {
                          const next = [...sp.cardPromoBands]
                          next[bIdx] = { ...band, bgColor: e.target.value }
                          onChangeSettings({
                            ...settings,
                            storeProfile: { ...sp, cardPromoBands: next },
                          })
                        }}
                        className="w-8 h-8 rounded cursor-pointer"
                      />
                      <span className="font-mono text-[10px] text-slate-500">{band.bgColor}</span>
                    </div>
                    <div
                      className="md:col-span-4 py-1.5 px-2 rounded text-[11px] font-extrabold text-center truncate"
                      style={{ backgroundColor: band.bgColor, color: band.textColor }}
                    >
                      {band.text}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeSettings({
                          ...settings,
                          storeProfile: {
                            ...sp,
                            cardPromoBands: sp.cardPromoBands.filter((_, i) => i !== bIdx),
                          },
                        })
                      }
                      className="md:col-span-1 h-8 rounded bg-rose-50 text-rose-600 font-bold cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  onChangeSettings({
                    ...settings,
                    storeProfile: {
                      ...sp,
                      cardPromoBands: [
                        ...sp.cardPromoBands,
                        { text: "✨ Yeni Kampanya Mesajı", bgColor: "#1565c0", textColor: "#ffffff" },
                      ],
                    },
                  })
                }
                className="px-3.5 py-2 rounded-lg bg-[#1565c0] text-white font-bold cursor-pointer"
              >
                + Yeni Bant Açıklaması Ekle
              </button>
            </div>

            {/* Sıkça Sorulan Sorular */}
            <div id="modaskop-store-faqs" className="admin-card p-6 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <h3 className="text-[15px] font-bold text-slate-900">Sıkça Sorulan Sorular (SSS)</h3>
                <button
                  type="button"
                  onClick={() =>
                    onChangeSettings({
                      ...settings,
                      storeProfile: {
                        ...sp,
                        faqs: [...sp.faqs, { id: `fq-${Date.now()}`, q: "Yeni Soru?", a: "Cevap..." }],
                      },
                    })
                  }
                  className="px-3 py-1.5 rounded-lg bg-[#1565c0] text-white font-bold cursor-pointer"
                >
                  + Soru Ekle
                </button>
              </div>
              {sp.faqs.map((f, i) => (
                <div key={f.id} className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                  <input
                    type="text"
                    value={f.q}
                    onChange={(e) => {
                      const next = [...sp.faqs]
                      next[i] = { ...f, q: e.target.value }
                      onChangeSettings({ ...settings, storeProfile: { ...sp, faqs: next } })
                    }}
                    className="w-full h-8 px-2.5 rounded border border-slate-300 bg-white font-bold"
                  />
                  <textarea
                    rows={2}
                    value={f.a}
                    onChange={(e) => {
                      const next = [...sp.faqs]
                      next[i] = { ...f, a: e.target.value }
                      onChangeSettings({ ...settings, storeProfile: { ...sp, faqs: next } })
                    }}
                    className="w-full p-2 rounded border border-slate-300 bg-white"
                  />
                </div>
              ))}
            </div>

            {/* Üst Duyuru Bandı & Ödeme Özeti */}
            <div id="modaskop-store-announcements" className="admin-card p-6 space-y-3">
              <h3 className="text-[15px] font-bold text-slate-900 border-b border-slate-100 pb-2.5">
                Üst Duyuru Bandı
              </h3>
              <input
                type="text"
                value={settings.topAnnouncement}
                onChange={(e) =>
                  onChangeSettings({ ...settings, topAnnouncement: e.target.value })
                }
                className="w-full h-9 px-3 rounded-lg border border-slate-300 font-semibold"
              />
            </div>

            <div id="modaskop-store-payments" className="admin-card p-6 space-y-3">
              <h3 className="text-[15px] font-bold text-slate-900 border-b border-slate-100 pb-2.5">
                Ödeme &amp; Kapıda Ödeme
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  { key: "cod_cash" as const, label: "Kapıda Nakit Ödeme" },
                  { key: "cod_card" as const, label: "Kapıda Kredi Kartı" },
                  { key: "paytr_online" as const, label: "Online Kredi Kartı (PayTR)" },
                  { key: "bank_transfer" as const, label: "Havale / EFT" },
                ].map((pm) => (
                  <label
                    key={pm.key}
                    className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-200 font-bold cursor-pointer"
                  >
                    <span>{pm.label}</span>
                    <input
                      type="checkbox"
                      checked={settings.paymentMethods[pm.key]}
                      onChange={(e) =>
                        onChangeSettings({
                          ...settings,
                          paymentMethods: {
                            ...settings.paymentMethods,
                            [pm.key]: e.target.checked,
                          },
                        })
                      }
                    />
                  </label>
                ))}
              </div>
            </div>

            {/* Güvenlik & Şifre */}
            <div id="modaskop-store-security" className="admin-card p-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-[15px] font-bold text-slate-900">Güvenlik &amp; Şifre</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Aktif yönetici: <strong className="text-slate-800">{adminEmail}</strong> (scrypt + HttpOnly oturum koruması aktif)
                  </p>
                </div>
                {onOpenPasswordModal && (
                  <button
                    type="button"
                    onClick={onOpenPasswordModal}
                    className="h-9 px-4 rounded-lg bg-[#0f172a] hover:bg-[#1e293b] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    E-posta / Şifre Değiştir
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== SÖZLEŞMELER VE METİNLER (3. Görsel Birebir) ==================== */}
      {topTab === "contracts" && (
        <div className="flex flex-col md:flex-row items-start gap-5">
          <div className="w-full md:w-64 shrink-0 bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
            {CONTRACT_ITEMS.map((it, idx) => {
              const sel = contractKey === it.id
              return (
                <button
                  key={it.id}
                  type="button"
                  onClick={() => setContractKey(it.id)}
                  className={`w-full flex items-center justify-between px-4 py-3 text-xs transition cursor-pointer ${
                    idx !== CONTRACT_ITEMS.length - 1 ? "border-b border-slate-100" : ""
                  } ${
                    sel
                      ? "bg-[#ebf3fe] text-[#1e3a8a] font-extrabold"
                      : "bg-white text-slate-700 hover:bg-slate-50 font-semibold"
                  }`}
                >
                  <span>{it.label}</span>
                  <span className="text-slate-400">›</span>
                </button>
              )
            })}
          </div>
          <div className="flex-1 w-full admin-card p-6 space-y-3 text-xs">
            <h3 className="text-[15px] font-bold text-slate-900">
              Yasal Sözleşme Metni ({CONTRACT_ITEMS.find((x) => x.id === contractKey)?.label})
            </h3>
            <div className="p-3 rounded-lg bg-slate-100 text-slate-600">
              Dinamik değişkenler:{" "}
              <strong>[ALICI_AD_SOYAD]</strong>, <strong>[ALICI_ADRES]</strong>,{" "}
              <strong>[SIPARIS_TUTARI]</strong>, <strong>[URUN_LISTESI]</strong>
            </div>
            <textarea
              rows={12}
              value={
                settings.contracts?.[contractKey] ??
                `MADDE 1 - TARAFLAR\nSATICI: ${sp.brandName || "MODASKOP"} (${sp.domain || "modaskop.com"})\nALICI: [ALICI_AD_SOYAD] - [ALICI_ADRES]\n\nMADDE 2 - KONU\nİşbu sözleşmenin konusu, ALICI'nın ${sp.domain || "modaskop.com"} internet sitesinden oluşturduğu [URUN_LISTESI] siparişinin 6502 sayılı Kanun kapsamında satışı ve şeffaf kargo ile teslimidir.`
              }
              onChange={(e) =>
                onChangeSettings({
                  ...settings,
                  contracts: {
                    ...(settings.contracts || {}),
                    [contractKey]: e.target.value,
                  },
                })
              }
              className="w-full p-3.5 rounded-lg border border-slate-200 bg-white font-mono text-slate-800 leading-relaxed"
            />
          </div>
        </div>
      )}

      {/* ==================== PAZARLAMA VE DOĞRULAMA (2. Görsel Birebir) ==================== */}
      {topTab === "marketing" && (
        <div className="space-y-4">
          <div className="flex flex-col md:flex-row items-start gap-5">
            {/* Sol 12 Öğeli Menü */}
            <div className="w-full md:w-64 shrink-0 bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
              {marketingItems.map((it, idx) => {
                const sel = marketingKey === it.key
                return (
                  <button
                    key={it.key}
                    type="button"
                    onClick={() => setMarketingKey(it.key)}
                    className={`w-full flex items-center justify-between px-4 py-3 text-xs transition cursor-pointer ${
                      idx !== marketingItems.length - 1 ? "border-b border-slate-100" : ""
                    } ${
                      sel
                        ? "bg-[#ebf3fe] text-[#1e3a8a] font-extrabold"
                        : "bg-white text-slate-700 hover:bg-slate-50 font-semibold"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      {it.icon}
                      <span>{it.label}</span>
                    </span>
                    <span className="flex items-center gap-2">
                      {it.active && (
                        <span className="w-2 h-2 rounded-full bg-emerald-500" title="Aktif" />
                      )}
                      <span className="text-slate-400">›</span>
                    </span>
                  </button>
                )
              })}
            </div>

            {/* Sağ İçerik Kartı */}
            <div className="flex-1 w-full admin-card p-6 space-y-5 text-xs">
              {/* 1. Arama Motorları */}
              {marketingKey === "searchEngines" && (
                <div className="space-y-4">
                  <h3 className="text-base font-extrabold text-slate-900">Arama Motorları</h3>
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 leading-relaxed">
                    E-ticaret sitenizin Google, Facebook, Yandex, Bing ve Pinterest platformlarında
                    doğrulanmasını ve daha hızlı indekslenebilmesini sağlar.
                  </div>
                  <div className="space-y-1.5">
                    <div className="font-bold text-slate-800">Durum</div>
                    <ToggleSwitch
                      checked={integ.searchEnginesEnabled !== false}
                      onChange={(v) => updateInteg({ searchEnginesEnabled: v })}
                    />
                  </div>

                  {[
                    {
                      field: "googleVerificationCode" as const,
                      label: "Google Doğrulama Kodu",
                      placeholder: "Google Search Console doğrulama kodunu yapıştırın",
                      metaName: "google-site-verification",
                    },
                    {
                      field: "facebookVerificationCode" as const,
                      label: "Facebook Doğrulama Kodu",
                      placeholder: "Facebook Business domain doğrulama kodunu yapıştırın",
                      metaName: "facebook-domain-verification",
                    },
                    {
                      field: "yandexVerificationCode" as const,
                      label: "Yandex Doğrulama Kodu",
                      placeholder: "Yandex Webmaster doğrulama kodunu yapıştırın",
                      metaName: "yandex-verification",
                    },
                    {
                      field: "bingVerificationCode" as const,
                      label: "Bing Doğrulama Kodu",
                      placeholder: "Bing Webmaster Tools doğrulama kodunu yapıştırın",
                      metaName: "msvalidate.01",
                    },
                    {
                      field: "pinterestVerificationCode" as const,
                      label: "Pinterest Doğrulama Kodu",
                      placeholder: "Pinterest domain doğrulama kodunu yapıştırın",
                      metaName: "p:domain_verify",
                    },
                  ].map((item) => {
                    const val = (integ[item.field] as string) || ""
                    const m = /content\s*=\s*["']([^"']+)["']/i.exec(val)
                    const cleanVal = m ? m[1].trim() : val.trim()
                    return (
                      <div key={item.field} className="space-y-1">
                        <label className="block font-bold text-slate-800">{item.label}</label>
                        <input
                          type="text"
                          value={val}
                          onChange={(e) => updateInteg({ [item.field]: e.target.value })}
                          placeholder={item.placeholder}
                          className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-[#1565c0] focus:outline-none font-mono"
                        />
                        <div className="text-[11px] font-mono text-slate-400">
                          &lt;meta name=&quot;{item.metaName}&quot; content=&quot;
                          <strong className="text-slate-700">{cleanVal || "DOĞRULAMA KODU"}</strong>
                          &quot; /&gt;
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}

              {/* 2. Facebook Pixel */}
              {marketingKey === "facebookPixel" && (
                <div className="space-y-4">
                  <h3 className="text-base font-extrabold text-slate-900">Facebook Pixel</h3>
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-600">
                    Meta Pixel ve Conversions API (CAPI) ile PageView, ViewContent, AddToCart,
                    InitiateCheckout ve Purchase dönüşümlerini hem tarayıcı hem sunucu taraflı takip edin.
                  </div>
                  <div className="space-y-1.5">
                    <div className="font-bold text-slate-800">Durum</div>
                    <ToggleSwitch
                      checked={integ.metaPixelEnabled !== false}
                      onChange={(v) => updateInteg({ metaPixelEnabled: v })}
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-800 mb-1">Meta Pixel ID</label>
                    <input
                      type="text"
                      value={integ.metaPixelId}
                      onChange={(e) => updateInteg({ metaPixelId: e.target.value })}
                      placeholder="Örn: 123456789012345"
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50/70 focus:bg-white font-mono"
                    />
                  </div>
                  <label className="flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={integ.metaCapiEnabled}
                      onChange={(e) => updateInteg({ metaCapiEnabled: e.target.checked })}
                    />
                    Meta Conversions API (CAPI) Sunucu Taraflı İletim Aktif (event_id deduplication)
                  </label>
                  <div>
                    <label className="block font-bold text-slate-800 mb-1">
                      Conversions API Access Token (İsteğe Bağlı)
                    </label>
                    <input
                      type="password"
                      value={integ.metaCapiToken || ""}
                      onChange={(e) => updateInteg({ metaCapiToken: e.target.value })}
                      placeholder="EAAG..."
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50/70 focus:bg-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-800 mb-1">
                      Test Event Code (İsteğe Bağlı)
                    </label>
                    <input
                      type="text"
                      value={integ.metaTestEventCode || ""}
                      onChange={(e) => updateInteg({ metaTestEventCode: e.target.value })}
                      placeholder="TEST12345"
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50/70 focus:bg-white font-mono"
                    />
                  </div>
                </div>
              )}

              {/* 3. Google Analytics */}
              {marketingKey === "googleAnalytics" && (
                <div className="space-y-4">
                  <h3 className="text-base font-extrabold text-slate-900">Google Analytics (GA4)</h3>
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-600">
                    Google Analytics 4 ölçüm kimliğinizi girerek ziyaretçi trafiği, sepet ve satın alma
                    hunisini anlık olarak takip edin.
                  </div>
                  <div className="space-y-1.5">
                    <div className="font-bold text-slate-800">Durum</div>
                    <ToggleSwitch
                      checked={integ.ga4Enabled !== false}
                      onChange={(v) => updateInteg({ ga4Enabled: v })}
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-800 mb-1">GA4 Measurement ID</label>
                    <input
                      type="text"
                      value={integ.ga4MeasurementId}
                      onChange={(e) => updateInteg({ ga4MeasurementId: e.target.value })}
                      placeholder="G-XXXXXXXXXX"
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50/70 focus:bg-white font-mono"
                    />
                  </div>
                </div>
              )}

              {/* 4. Google Ads */}
              {marketingKey === "googleAds" && (
                <div className="space-y-4">
                  <h3 className="text-base font-extrabold text-slate-900">Google Ads</h3>
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-600">
                    Google Ads dönüşüm izleme etiketinizi tanımlayarak reklam harcamalarınızın ROAS ve
                    satış performansını ölçün.
                  </div>
                  <div className="space-y-1.5">
                    <div className="font-bold text-slate-800">Durum</div>
                    <ToggleSwitch
                      checked={integ.googleAdsEnabled !== false}
                      onChange={(v) => updateInteg({ googleAdsEnabled: v })}
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-800 mb-1">
                      Google Ads Conversion ID
                    </label>
                    <input
                      type="text"
                      value={integ.googleAdsConversionId}
                      onChange={(e) => updateInteg({ googleAdsConversionId: e.target.value })}
                      placeholder="AW-XXXXXXXXXX"
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50/70 focus:bg-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-800 mb-1">
                      Purchase Conversion Label (İsteğe Bağlı)
                    </label>
                    <input
                      type="text"
                      value={integ.googleAdsConversionLabel || ""}
                      onChange={(e) => updateInteg({ googleAdsConversionLabel: e.target.value })}
                      placeholder="AbCdEfGhIjKlMnOp"
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50/70 focus:bg-white font-mono"
                    />
                  </div>
                </div>
              )}

              {/* 5. Google Tag Manager */}
              {marketingKey === "gtm" && (
                <div className="space-y-4">
                  <h3 className="text-base font-extrabold text-slate-900">Google Tag Manager</h3>
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-600">
                    Tüm üçüncü parti pazarlama etiketlerinizi tek merkezden Google Tag Manager
                    konteyneri ile yönetin.
                  </div>
                  <div className="space-y-1.5">
                    <div className="font-bold text-slate-800">Durum</div>
                    <ToggleSwitch
                      checked={integ.gtmEnabled !== false}
                      onChange={(v) => updateInteg({ gtmEnabled: v })}
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-800 mb-1">GTM Container ID</label>
                    <input
                      type="text"
                      value={integ.gtmId}
                      onChange={(e) => updateInteg({ gtmId: e.target.value })}
                      placeholder="GTM-XXXXXXX"
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50/70 focus:bg-white font-mono"
                    />
                  </div>
                </div>
              )}

              {/* 6. OpenAI Ads */}
              {marketingKey === "openaiAds" && (
                <div className="space-y-4">
                  <h3 className="text-base font-extrabold text-slate-900">
                    OpenAI Ads &amp; ChatGPT Shopping
                  </h3>
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-600">
                    ChatGPT Search ve OpenAI Shopping kampanyalarından gelen ziyaret ve dönüşümleri
                    izlemek için kimlik bilgilerinizi tanımlayın.
                  </div>
                  <div className="space-y-1.5">
                    <div className="font-bold text-slate-800">Durum</div>
                    <ToggleSwitch
                      checked={Boolean(integ.openaiAdsEnabled)}
                      onChange={(v) => updateInteg({ openaiAdsEnabled: v })}
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-800 mb-1">
                      OpenAI Ads Pixel / Tracking ID
                    </label>
                    <input
                      type="text"
                      value={integ.openaiAdsPixelId || ""}
                      onChange={(e) => updateInteg({ openaiAdsPixelId: e.target.value })}
                      placeholder="oai_px_..."
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50/70 focus:bg-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-800 mb-1">
                      OpenAI Conversion API Key (İsteğe Bağlı)
                    </label>
                    <input
                      type="password"
                      value={integ.openaiAdsApiKey || ""}
                      onChange={(e) => updateInteg({ openaiAdsApiKey: e.target.value })}
                      placeholder="sk-..."
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50/70 focus:bg-white font-mono"
                    />
                  </div>
                </div>
              )}

              {/* 7. TikTok Pixel */}
              {marketingKey === "tiktokPixel" && (
                <div className="space-y-4">
                  <h3 className="text-base font-extrabold text-slate-900">TikTok Pixel</h3>
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-600">
                    TikTok reklam kampanyalarınızın dönüşümlerini ve sepet olaylarını takip edin.
                  </div>
                  <div className="space-y-1.5">
                    <div className="font-bold text-slate-800">Durum</div>
                    <ToggleSwitch
                      checked={Boolean(integ.tiktokPixelEnabled)}
                      onChange={(v) => updateInteg({ tiktokPixelEnabled: v })}
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-800 mb-1">TikTok Pixel ID</label>
                    <input
                      type="text"
                      value={integ.tiktokPixelId || ""}
                      onChange={(e) => updateInteg({ tiktokPixelId: e.target.value })}
                      placeholder="Örn: C9L82K3M190283"
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50/70 focus:bg-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-800 mb-1">
                      TikTok Events API Access Token (İsteğe Bağlı)
                    </label>
                    <input
                      type="password"
                      value={integ.tiktokAccessToken || ""}
                      onChange={(e) => updateInteg({ tiktokAccessToken: e.target.value })}
                      placeholder="Access Token..."
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50/70 focus:bg-white font-mono"
                    />
                  </div>
                </div>
              )}

              {/* 8. Yandex Metrika */}
              {marketingKey === "yandexMetrika" && (
                <div className="space-y-4">
                  <h3 className="text-base font-extrabold text-slate-900">Yandex Metrika</h3>
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-600">
                    Yandex Metrika sayaç kodunuzu ekleyerek ısı haritası ve oturum kayıtlarını izleyin.
                  </div>
                  <div className="space-y-1.5">
                    <div className="font-bold text-slate-800">Durum</div>
                    <ToggleSwitch
                      checked={Boolean(integ.yandexMetrikaEnabled)}
                      onChange={(v) => updateInteg({ yandexMetrikaEnabled: v })}
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-800 mb-1">
                      Yandex Metrika Counter ID
                    </label>
                    <input
                      type="text"
                      value={integ.yandexMetrikaId || ""}
                      onChange={(e) => updateInteg({ yandexMetrikaId: e.target.value })}
                      placeholder="Örn: 94827165"
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50/70 focus:bg-white font-mono"
                    />
                  </div>
                </div>
              )}

              {/* 9. Robots.txt */}
              {marketingKey === "robotsTxt" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-extrabold text-slate-900">Robots.txt</h3>
                    <a
                      href="/robots.txt"
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 rounded-lg bg-blue-50 text-[#1565c0] border border-blue-200 font-bold"
                    >
                      /robots.txt Görüntüle
                    </a>
                  </div>
                  <div className="space-y-1.5">
                    <div className="font-bold text-slate-800">Durum</div>
                    <ToggleSwitch
                      checked={integ.robotsTxtEnabled !== false}
                      onChange={(v) => updateInteg({ robotsTxtEnabled: v })}
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-800 mb-1">
                      Robots.txt Direktifleri
                    </label>
                    <textarea
                      rows={6}
                      value={integ.robotsTxtContent || ""}
                      onChange={(e) => updateInteg({ robotsTxtContent: e.target.value })}
                      className="w-full p-3 rounded-lg border border-slate-200 bg-slate-50/70 focus:bg-white font-mono"
                    />
                  </div>
                </div>
              )}

              {/* 10. LLMs.txt */}
              {marketingKey === "llmsTxt" && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-base font-extrabold text-slate-900">
                      LLMs.txt (Yapay Zeka Asistan Rehberi)
                    </h3>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={generateDefaultLlmsTxt}
                        className="px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 font-bold cursor-pointer"
                      >
                        Otomatik Oluştur
                      </button>
                      <a
                        href="/llms.txt"
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-lg bg-blue-50 text-[#1565c0] border border-blue-200 font-bold"
                      >
                        /llms.txt Görüntüle
                      </a>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <div className="font-bold text-slate-800">Durum</div>
                    <ToggleSwitch
                      checked={integ.llmsTxtEnabled !== false}
                      onChange={(v) => updateInteg({ llmsTxtEnabled: v })}
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-800 mb-1">
                      llms.txt Markdown İçeriği
                    </label>
                    <textarea
                      rows={7}
                      value={integ.llmsTxtContent || ""}
                      onChange={(e) => updateInteg({ llmsTxtContent: e.target.value })}
                      placeholder="# MODASKOP..."
                      className="w-full p-3 rounded-lg border border-slate-200 bg-slate-50/70 focus:bg-white font-mono"
                    />
                  </div>
                </div>
              )}

              {/* 11. Scriptler */}
              {marketingKey === "scripts" && (
                <div className="space-y-4">
                  <h3 className="text-base font-extrabold text-slate-900">Özel Scriptler</h3>
                  <div className="space-y-1.5">
                    <div className="font-bold text-slate-800">Durum</div>
                    <ToggleSwitch
                      checked={integ.scriptsEnabled !== false}
                      onChange={(v) => updateInteg({ scriptsEnabled: v })}
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-800 mb-1">
                      &lt;head&gt; İçi Özel Script / Meta Kodları
                    </label>
                    <textarea
                      rows={5}
                      value={integ.customHeadScripts || ""}
                      onChange={(e) => updateInteg({ customHeadScripts: e.target.value })}
                      placeholder="<!-- <head> içine eklenecek kodlar -->"
                      className="w-full p-3 rounded-lg border border-slate-200 bg-slate-50/70 focus:bg-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-800 mb-1">
                      &lt;/body&gt; Öncesi Özel Scriptler
                    </label>
                    <textarea
                      rows={4}
                      value={integ.customBodyScripts || ""}
                      onChange={(e) => updateInteg({ customBodyScripts: e.target.value })}
                      placeholder="<!-- Sayfa sonu canlı destek / chat scripti -->"
                      className="w-full p-3 rounded-lg border border-slate-200 bg-slate-50/70 focus:bg-white font-mono"
                    />
                  </div>
                </div>
              )}

              {/* 12. Dosyalar */}
              {marketingKey === "files" && (
                <div className="space-y-4">
                  <h3 className="text-base font-extrabold text-slate-900">Doğrulama Dosyaları</h3>
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-600">
                    Google, Yandex veya diğer platformların kök dizinde istediği HTML/TXT doğrulama
                    dosyalarını buradan tanımlayabilirsiniz.
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <input
                      type="text"
                      value={newVfName}
                      onChange={(e) => setNewVfName(e.target.value)}
                      placeholder="Dosya adı (örn: google8f92a1.html)"
                      className="sm:col-span-4 h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 font-mono"
                    />
                    <input
                      type="text"
                      value={newVfContent}
                      onChange={(e) => setNewVfContent(e.target.value)}
                      placeholder="google-site-verification: google8f92a1.html"
                      className="sm:col-span-6 h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const fn = newVfName.trim()
                        if (!fn) return
                        const list = integ.verificationFiles || []
                        updateInteg({
                          verificationFiles: [
                            ...list,
                            { id: `vf-${Date.now()}`, filename: fn, content: newVfContent.trim() },
                          ],
                        })
                        setNewVfName("")
                        setNewVfContent("")
                      }}
                      className="sm:col-span-2 h-9 rounded-lg bg-[#1565c0] text-white font-bold cursor-pointer"
                    >
                      + Ekle
                    </button>
                  </div>
                  {(integ.verificationFiles || []).length === 0 ? (
                    <div className="text-slate-400 py-2">Henüz doğrulama dosyası eklenmedi.</div>
                  ) : (
                    <div className="space-y-2">
                      {(integ.verificationFiles || []).map((vf) => (
                        <div
                          key={vf.id}
                          className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="font-mono font-bold text-slate-900">/{vf.filename}</div>
                            <div className="font-mono text-[11px] text-slate-500 truncate">
                              {vf.content}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              updateInteg({
                                verificationFiles: (integ.verificationFiles || []).filter(
                                  (x) => x.id !== vf.id
                                ),
                              })
                            }
                            className="h-7 px-2.5 rounded bg-rose-50 text-rose-600 font-bold cursor-pointer"
                          >
                            Sil
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Alt Sabit Kaydet Çubuğu kaldırıldı — tüm sekmeler için ortak alt çubuk aşağıda */}
        </div>
      )}

      {/* ==================== YAZDIRMA ETİKETLERİ (5. Görsel Birebir) ==================== */}
      {topTab === "labels" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          {LABEL_TEMPLATES.map((tpl) => (
            <div key={tpl.id} className="admin-card p-6 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[15px] font-extrabold text-slate-900">{tpl.title}</h3>
                  <span className="px-2.5 py-1 rounded-md bg-blue-50 border border-blue-200 text-[#1565c0] text-[11px] font-bold">
                    {tpl.badge}
                  </span>
                </div>
                <p className="text-slate-500 leading-relaxed">{tpl.desc}</p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => onNotify?.(`${tpl.title} örnek çıktısı hazırlanıyor...`)}
                  className="h-9 px-3.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" /> Örnek Çıktı Gör
                </button>
                <button
                  type="button"
                  onClick={() => onNotify?.(`${tpl.title} aktif şablon olarak seçili.`)}
                  className="h-9 px-4 rounded-lg bg-[#1d6ef2] hover:bg-blue-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" /> Şablonu Tasarla / Düzenle
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ==================== DİĞER 6 SEKME (Para Birimleri, Vergiler, Diller, Web Servis, Personeller, Lisans) ==================== */}
      {["currencies", "taxes", "languages", "webservice", "staff", "license"].includes(topTab) && (
        <div className="admin-card p-6 space-y-3 text-xs">
          {topTab === "currencies" && (
            <>
              <h3 className="text-base font-extrabold text-slate-900">Para Birimleri</h3>
              <p className="text-slate-600 leading-relaxed">
                Ana para birimi <strong>TRY (₺)</strong> — Dinamik indirim kampanyalarında KDV dahil
                kuruş hassasiyetli fiyatlandırma aktif.
              </p>
            </>
          )}
          {topTab === "taxes" && (
            <>
              <h3 className="text-base font-extrabold text-slate-900">Vergi (KDV) Oranları</h3>
              <p className="text-slate-600 leading-relaxed">
                Tekstil &amp; Giyim KDV (<strong>%10</strong>) — Tüm ürün ve kampanya fiyatlarına KDV
                dahildir.
              </p>
            </>
          )}
          {topTab === "languages" && (
            <>
              <h3 className="text-base font-extrabold text-slate-900">Mağaza Dilleri</h3>
              <p className="text-slate-600 leading-relaxed">
                Varsayılan Dil: <strong>Türkçe (tr-TR)</strong>.
              </p>
            </>
          )}
          {topTab === "webservice" && (
            <>
              <h3 className="text-base font-extrabold text-slate-900">
                Web Servis &amp; API Uç Noktaları
              </h3>
              <p className="text-slate-600 leading-relaxed font-mono">
                Storefront Kampanya: /api/store/campaign • Siparişler: /api/store/orders • Meta Feed:
                /api/feeds/meta.xml • Google Merchant: /api/feeds/google-merchant.xml • LLMs.txt:
                /llms.txt
              </p>
            </>
          )}
          {topTab === "staff" && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Yönetici &amp; Personel Hesapları
                </h3>
                <p className="text-slate-600 mt-1">
                  Aktif Süper Yönetici: <strong>{adminEmail}</strong> (scrypt + HttpOnly Oturum
                  Koruması Aktif).
                </p>
              </div>
              {onOpenPasswordModal && (
                <button
                  type="button"
                  onClick={onOpenPasswordModal}
                  className="h-9 px-4 rounded-lg bg-[#0f172a] hover:bg-[#1e293b] text-white font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" /> E-posta / Şifre Değiştir
                </button>
              )}
            </div>
          )}
          {topTab === "license" && (
            <>
              <h3 className="text-base font-extrabold text-slate-900">
                MODASKOP v5.2.1 Enterprise Lisans Bilgileri
              </h3>
              <p className="text-slate-600 leading-relaxed">
                Lisanslı Alan Adı: <strong>{sp.domain || "modaskop.com"}</strong> • Dinamik Kampanya
                Motoru, KargoNOVA Entegrasyonu ve Pazarlama Doğrulama Paketi Aktif.
              </p>
            </>
          )}
        </div>
      )}

      {/* Ortak Alt Sabit Kaydet Çubuğu (Tüm Ayarlar Sekmeleri İçin) */}
      {onSaveAll && (
        <div className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-200 shadow-[0_-2px_10px_rgba(15,23,42,0.05)]">
          <div className="max-w-[1640px] mx-auto px-5 h-14 flex items-center justify-between">
            <span className="text-xs text-slate-500">
              Ayarlar ›{" "}
              <strong className="text-slate-900">
                {SETTINGS_TOP_TABS.find((t) => t.id === topTab)?.label}
              </strong>
            </span>
            <button
              type="button"
              onClick={onSaveAll}
              className="h-9 px-5 rounded-lg bg-[#10b981] hover:bg-[#059669] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-4 h-4" /> Kaydet
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
