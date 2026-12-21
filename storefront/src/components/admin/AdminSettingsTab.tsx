"use client"

import React, { useState } from "react"
import type { StoreSettings } from "@/lib/server-db"

const MARKETING_ITEMS = [
  { key: "searchEngines", label: "Arama Motorları" },
  { key: "facebookPixel", label: "Facebook Pixel & CAPI" },
  { key: "googleAnalytics", label: "Google Analytics (GA4)" },
  { key: "googleAds", label: "Google Ads" },
  { key: "gtm", label: "Google Tag Manager" },
  { key: "tiktokPixel", label: "TikTok Pixel" },
  { key: "yandexMetrika", label: "Yandex Metrika" },
  { key: "robotsTxt", label: "Robots.txt" },
  { key: "scripts", label: "Özel Scriptler" },
] as const

export function AdminSettingsTab({
  settings,
  onChangeSettings,
}: {
  settings: StoreSettings
  onChangeSettings: (next: StoreSettings) => void
}) {
  const [topTab, setTopTab] = useState<"store" | "marketing">("store")
  const [storeCat, setStoreCat] = useState("general")
  const [marketingKey, setMarketingKey] = useState<string>("facebookPixel")

  const sp = settings.storeProfile
  const integ = settings.integrations

  return (
    <div className="space-y-5">
      {/* Top Sub-Tabs (giyimfirsatlari.com/admin?tab=store birebir) */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 flex items-center gap-6">
        <span className="text-sm font-extrabold text-slate-900 py-3">Ayarlar</span>
        {[
          { id: "store" as const, label: "Mağaza Ayarları" },
          { id: "marketing" as const, label: "Pazarlama & Doğrulama" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTopTab(t.id)}
            className={`py-3 text-xs font-bold border-b-2 transition cursor-pointer ${
              topTab === t.id
                ? "border-[#1565c0] text-[#1565c0]"
                : "border-transparent text-slate-600"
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
              { id: "security", label: "Güvenlik & Erişim" },
            ].map((c, idx, arr) => {
              const sel = storeCat === c.id
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setStoreCat(c.id)}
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
            {/* Logo Card */}
            <div className="admin-card p-6 space-y-4">
              <h3 className="text-[15px] font-bold text-slate-900 border-b border-slate-100 pb-2.5">
                Mağaza Logosu (Header, Footer &amp; Kargo Fişi)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
                <div className="h-20 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center p-2">
                  {sp.logoUrl ? (
                    <img
                      src={sp.logoUrl}
                      alt={sp.brandName}
                      style={{ maxHeight: Math.min(64, sp.logoHeight) }}
                      className="object-contain"
                    />
                  ) : (
                    <span className="font-black tracking-[0.2em] text-slate-900 text-base">
                      {sp.brandName}
                    </span>
                  )}
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Logo URL</label>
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
            <div className="admin-card p-6 space-y-4">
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
            <div className="admin-card p-6 space-y-3">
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
          </div>
        </div>
      )}

      {/* ==================== PAZARLAMA & DOĞRULAMA ==================== */}
      {topTab === "marketing" && (
        <div className="flex flex-col md:flex-row items-start gap-5">
          <div className="w-full md:w-60 shrink-0 bg-white rounded-xl border border-slate-200 overflow-hidden">
            {MARKETING_ITEMS.map((it, idx) => {
              const sel = marketingKey === it.key
              return (
                <button
                  key={it.key}
                  type="button"
                  onClick={() => setMarketingKey(it.key)}
                  className={`w-full flex items-center justify-between px-4 py-3 text-xs cursor-pointer ${
                    idx !== MARKETING_ITEMS.length - 1 ? "border-b border-slate-100" : ""
                  } ${
                    sel
                      ? "bg-[#ebf3fe] text-[#1e3a8a] font-bold border-l-4 border-l-[#2563eb]"
                      : "bg-white text-slate-700 hover:bg-slate-50 font-medium"
                  }`}
                >
                  <span>{it.label}</span>
                  <span>›</span>
                </button>
              )
            })}
          </div>

          <div className="flex-1 w-full admin-card p-6 space-y-4 text-xs">
            <h3 className="text-base font-extrabold text-slate-900">
              {MARKETING_ITEMS.find((i) => i.key === marketingKey)?.label}
            </h3>

            {marketingKey === "facebookPixel" && (
              <div className="space-y-3">
                <div>
                  <label className="block font-bold mb-1">Meta Pixel ID</label>
                  <input
                    type="text"
                    value={integ.metaPixelId}
                    onChange={(e) =>
                      onChangeSettings({
                        ...settings,
                        integrations: { ...integ, metaPixelId: e.target.value },
                      })
                    }
                    placeholder="Örn: 123456789012345"
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 font-mono"
                  />
                </div>
                <label className="flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={integ.metaCapiEnabled}
                    onChange={(e) =>
                      onChangeSettings({
                        ...settings,
                        integrations: { ...integ, metaCapiEnabled: e.target.checked },
                      })
                    }
                  />
                  Meta Conversions API (CAPI) Sunucu Taraflı İletim Aktif (event_id deduplication)
                </label>
              </div>
            )}

            {marketingKey === "googleAnalytics" && (
              <div>
                <label className="block font-bold mb-1">GA4 Measurement ID</label>
                <input
                  type="text"
                  value={integ.ga4MeasurementId}
                  onChange={(e) =>
                    onChangeSettings({
                      ...settings,
                      integrations: { ...integ, ga4MeasurementId: e.target.value },
                    })
                  }
                  placeholder="G-XXXXXXXXXX"
                  className="w-full h-9 px-3 rounded-lg border border-slate-300 font-mono"
                />
              </div>
            )}

            {marketingKey === "gtm" && (
              <div>
                <label className="block font-bold mb-1">Google Tag Manager ID</label>
                <input
                  type="text"
                  value={integ.gtmId}
                  onChange={(e) =>
                    onChangeSettings({
                      ...settings,
                      integrations: { ...integ, gtmId: e.target.value },
                    })
                  }
                  placeholder="GTM-XXXXXXX"
                  className="w-full h-9 px-3 rounded-lg border border-slate-300 font-mono"
                />
              </div>
            )}

            {marketingKey === "googleAds" && (
              <div>
                <label className="block font-bold mb-1">Google Ads Conversion ID</label>
                <input
                  type="text"
                  value={integ.googleAdsConversionId}
                  onChange={(e) =>
                    onChangeSettings({
                      ...settings,
                      integrations: { ...integ, googleAdsConversionId: e.target.value },
                    })
                  }
                  placeholder="AW-XXXXXXXXX"
                  className="w-full h-9 px-3 rounded-lg border border-slate-300 font-mono"
                />
              </div>
            )}

            {marketingKey === "robotsTxt" && (
              <div>
                <label className="block font-bold mb-1">Robots.txt Direktifleri</label>
                <textarea
                  rows={5}
                  value={integ.robotsTxtContent || ""}
                  onChange={(e) =>
                    onChangeSettings({
                      ...settings,
                      integrations: { ...integ, robotsTxtContent: e.target.value },
                    })
                  }
                  className="w-full p-3 rounded-lg border border-slate-300 font-mono"
                />
              </div>
            )}

            {!["facebookPixel", "googleAnalytics", "gtm", "googleAds", "robotsTxt"].includes(
              marketingKey
            ) && (
              <div>
                <label className="block font-bold mb-1">Özel Doğrulama / Script Kodu</label>
                <textarea
                  rows={5}
                  value={integ.customHeadScripts || ""}
                  onChange={(e) =>
                    onChangeSettings({
                      ...settings,
                      integrations: { ...integ, customHeadScripts: e.target.value },
                    })
                  }
                  placeholder="<!-- Doğrulama meta etiketi veya izleme kodu -->"
                  className="w-full p-3 rounded-lg border border-slate-300 font-mono"
                />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
