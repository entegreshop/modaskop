"use client"

import React, { useMemo, useState } from "react"
import {
  Check,
  ChevronLeft,
  Copy,
  ExternalLink,
  Eye,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react"
import type { CategoryRecord, XmlExportFeedRecord } from "@/lib/server-db"

const FORMAT_LABELS: Record<XmlExportFeedRecord["format"], string> = {
  facebook_instagram: "Facebook - Instagram Katalog",
  google_merchant: "Google Merchant Katalog",
  akakce: "Akakçe",
  cimri: "Cimri",
  standart: "Standart XML",
}

function createBlankFeed(): Partial<XmlExportFeedRecord> {
  return {
    name: "",
    format: "facebook_instagram",
    currency: "TRY",
    language: "tr",
    source: "all",
    categories: [],
    brand: "",
    tag: "",
    priceType: "regular",
    productStatus: "active",
    titleMode: "default",
    shortDescMode: "default",
    stockStatus: "all",
    minStock: -9999,
    includeBarcodes: true,
    profitMarginPct: 0,
    sortByNewest: false,
    preferWebp: true,
    hideWithoutImage: true,
  }
}

export function AdminXmlExportView({
  feeds,
  categories,
  domain,
  onBack,
  onSaveFeed,
  onDeleteFeed,
  onExportCsv,
  onNotify,
}: {
  feeds: XmlExportFeedRecord[]
  categories: CategoryRecord[]
  domain: string
  onBack: () => void
  onSaveFeed: (feed: Partial<XmlExportFeedRecord>) => Promise<void>
  onDeleteFeed: (id: string) => Promise<void>
  onExportCsv: () => void
  onNotify: (msg: string) => void
}) {
  const [innerTab, setInnerTab] = useState<"excel" | "xml_import" | "xml_export">("xml_export")
  const [search, setSearch] = useState("")
  const [modalFeed, setModalFeed] = useState<Partial<XmlExportFeedRecord> | null>(null)
  const [saving, setSaving] = useState(false)

  const baseUrl = `https://${(domain || "modaskop.com").replace(/^https?:\/\//, "").replace(/\/$/, "")}`

  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase("tr-TR")
    if (!q) return feeds
    return feeds.filter((f) =>
      `${f.no} ${f.name} ${FORMAT_LABELS[f.format]} ${f.id}`.toLocaleLowerCase("tr-TR").includes(q)
    )
  }, [feeds, search])

  const handleSave = async () => {
    if (!modalFeed?.name?.trim()) {
      onNotify("XML Adı zorunludur.")
      return
    }
    setSaving(true)
    try {
      await onSaveFeed(modalFeed)
      setModalFeed(null)
    } finally {
      setSaving(false)
    }
  }

  const quickCreateGoogleMerchant = async () => {
    await onSaveFeed({
      ...createBlankFeed(),
      name: "Google Merchant Katalog",
      format: "google_merchant",
      stockStatus: "in_stock",
      minStock: 1,
    })
  }

  return (
    <div className="space-y-4">
      {/* Üst Beyaz Alt Bar (1. Görsel Birebir) */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-6 overflow-x-auto">
          <button
            type="button"
            onClick={onBack}
            className="py-3 text-xs font-extrabold text-slate-700 hover:text-[#1565c0] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" /> İçeri / Dışarı Aktar
          </button>
          {(
            [
              ["excel", "Excel İçeri / Dışarı Aktar"],
              ["xml_import", "XML İçeri Aktar"],
              ["xml_export", "XML Dışarı Aktar"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setInnerTab(id)}
              className={`py-3 text-xs font-bold border-b-2 transition whitespace-nowrap cursor-pointer ${
                innerTab === id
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

      {innerTab === "excel" && (
        <div className="admin-card p-6 space-y-3 text-xs">
          <h3 className="text-sm font-extrabold text-slate-900">Excel / CSV Dışarı Aktar</h3>
          <p className="text-slate-500">
            Tüm ürün kataloğunuzu fiyat, maliyet, indirim oranı ve stok bilgileriyle CSV/Excel olarak
            indirebilirsiniz.
          </p>
          <button
            type="button"
            onClick={onExportCsv}
            className="h-9 px-4 rounded-lg bg-[#1d6ef2] hover:bg-blue-700 text-white font-bold cursor-pointer"
          >
            Excel (CSV) İndir
          </button>
        </div>
      )}

      {innerTab === "xml_import" && (
        <div className="admin-card p-6 space-y-2 text-xs">
          <h3 className="text-sm font-extrabold text-slate-900">XML İçeri Aktar</h3>
          <p className="text-slate-500">
            Tedarikçi XML bağlantısından toplu ürün aktarımı için XML Dışarı Aktar dışındaki
            entegrasyonları Araçlar / Pazaryeri üzerinden yönetebilirsiniz.
          </p>
        </div>
      )}

      {innerTab === "xml_export" && (
        <div className="space-y-3">
          {/* Arama + Yeni XML Dosyası + Google Merchant Katalog */}
          <div className="flex flex-wrap items-center justify-between gap-3">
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

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setModalFeed(createBlankFeed())}
                className="h-9 px-4 rounded-lg bg-[#10b981] hover:bg-[#059669] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Yeni XML Dosyası
              </button>
              <button
                type="button"
                onClick={quickCreateGoogleMerchant}
                className="h-9 px-4 rounded-lg bg-[#1d6ef2] hover:bg-blue-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span className="font-black">G</span> Google Merchant Katalog
              </button>
            </div>
          </div>

          {/* XML Tablosu (1. Görsel Birebir) */}
          <div className="admin-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11.5px] font-bold text-slate-600">
                  <tr>
                    <th className="p-3.5 w-10">
                      <input type="checkbox" className="w-4 h-4 accent-[#1565c0]" />
                    </th>
                    <th className="p-3.5 w-16">No</th>
                    <th className="p-3.5">Adı</th>
                    <th className="p-3.5">Format</th>
                    <th className="p-3.5">XML Adresi</th>
                    <th className="p-3.5 text-center w-28">İşlemler</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-10 text-center text-slate-400">
                        Henüz XML dosyası oluşturulmadı.
                      </td>
                    </tr>
                  ) : (
                    filtered.map((f) => {
                      const fullUrl = `${baseUrl}/export/${f.id}`
                      return (
                        <tr key={f.id} className="hover:bg-slate-50/80">
                          <td className="p-3.5">
                            <input type="checkbox" className="w-4 h-4 accent-[#1565c0]" />
                          </td>
                          <td className="p-3.5 font-mono font-extrabold text-[#1565c0]">{f.no}</td>
                          <td className="p-3.5 font-bold text-slate-800">{f.name}</td>
                          <td className="p-3.5 text-slate-600">
                            {FORMAT_LABELS[f.format] || f.format}
                          </td>
                          <td className="p-3.5">
                            <div className="flex items-center gap-2">
                              <a
                                href={`/export/${f.id}`}
                                target="_blank"
                                rel="noreferrer"
                                className="font-mono font-bold text-slate-900 hover:text-[#1565c0] break-all"
                              >
                                {fullUrl}
                              </a>
                              <button
                                type="button"
                                title="XML Adresini Kopyala"
                                onClick={() => {
                                  navigator.clipboard?.writeText(fullUrl)
                                  onNotify("XML adresi kopyalandı.")
                                }}
                                className="p-1 rounded hover:bg-slate-100 text-slate-500 shrink-0 cursor-pointer"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <a
                                href={`/export/${f.id}`}
                                target="_blank"
                                rel="noreferrer"
                                title="Yeni Sekmede Aç"
                                className="p-1 rounded hover:bg-slate-100 text-slate-500 shrink-0"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            </div>
                          </td>
                          <td className="p-3.5">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                title="XML Ayarlarını Düzenle"
                                onClick={() => setModalFeed({ ...f })}
                                className="w-7 h-7 rounded-md bg-violet-600 hover:bg-violet-700 text-white flex items-center justify-center cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                title="XML Dosyasını Sil"
                                onClick={async () => {
                                  if (
                                    !window.confirm(
                                      `"${f.name}" XML dosyasını silmek istediğinize emin misiniz?`
                                    )
                                  )
                                    return
                                  await onDeleteFeed(f.id)
                                }}
                                className="w-7 h-7 rounded-md bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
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
            <div className="px-4 py-2.5 border-t border-slate-100 text-[11px] text-slate-500">
              {filtered.length} kayıttan 1 ile {filtered.length} arası gösteriliyor
            </div>
          </div>
        </div>
      )}

      {/* 2. Görsel Birebir: XML Dışarı Aktar Düzenleme / Oluşturma Modalı */}
      {modalFeed && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          onClick={() => setModalFeed(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Mavi Üst Başlık */}
            <div className="bg-[#0d6efd] text-white px-6 py-4 flex items-center justify-between">
              <div>
                <div className="text-[11px] font-semibold opacity-90">XML Dışarı Aktar</div>
                <div className="text-base font-extrabold">
                  {modalFeed.no ? `${modalFeed.no} Nolu XML Dosyası` : "Yeni XML Dosyası"}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalFeed(null)}
                className="w-8 h-8 rounded-lg hover:bg-white/15 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Form İçeriği */}
            <div className="p-6 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    XML Adı <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={modalFeed.name || ""}
                    onChange={(e) => setModalFeed({ ...modalFeed, name: e.target.value })}
                    placeholder="Örn: Meta Katalog"
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 focus:border-[#0d6efd] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">XML Formatı</label>
                  <select
                    value={modalFeed.format || "facebook_instagram"}
                    onChange={(e) =>
                      setModalFeed({
                        ...modalFeed,
                        format: e.target.value as XmlExportFeedRecord["format"],
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white"
                  >
                    {Object.entries(FORMAT_LABELS).map(([k, lbl]) => (
                      <option key={k} value={k}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Para Birimi</label>
                  <select
                    value={modalFeed.currency || "TRY"}
                    onChange={(e) =>
                      setModalFeed({
                        ...modalFeed,
                        currency: e.target.value as XmlExportFeedRecord["currency"],
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="TRY">TL</option>
                    <option value="USD">USD</option>
                    <option value="EUR">EUR</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">İçerik Dili</label>
                  <select
                    value={modalFeed.language || "tr"}
                    onChange={(e) =>
                      setModalFeed({
                        ...modalFeed,
                        language: e.target.value as XmlExportFeedRecord["language"],
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="tr">Türkçe (Türkçe)</option>
                    <option value="en">İngilizce (English)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Ürün Kaynağı</label>
                  <select
                    value={modalFeed.source || "all"}
                    onChange={(e) =>
                      setModalFeed({
                        ...modalFeed,
                        source: e.target.value as XmlExportFeedRecord["source"],
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="all">Tüm Kaynaklar</option>
                    <option value="storefront">Sadece Vitrin Ürünleri</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Kategoriler</label>
                  <select
                    value={modalFeed.categories?.[0] || ""}
                    onChange={(e) =>
                      setModalFeed({
                        ...modalFeed,
                        categories: e.target.value ? [e.target.value] : [],
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="">Tümü Seçildi</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.slug}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Markalar</label>
                  <input
                    type="text"
                    value={modalFeed.brand || ""}
                    onChange={(e) => setModalFeed({ ...modalFeed, brand: e.target.value })}
                    placeholder="Marka Seçilmedi (Tümü)"
                    className="w-full h-9 px-3 rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Ürün Etiketleri</label>
                  <input
                    type="text"
                    value={modalFeed.tag || ""}
                    onChange={(e) => setModalFeed({ ...modalFeed, tag: e.target.value })}
                    placeholder="Etiket Seçilmedi"
                    className="w-full h-9 px-3 rounded-lg border border-slate-200"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Satış Fiyatı Tipi</label>
                  <select
                    value={modalFeed.priceType || "regular"}
                    onChange={(e) =>
                      setModalFeed({
                        ...modalFeed,
                        priceType: e.target.value as XmlExportFeedRecord["priceType"],
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="regular">Varsayılan Satış Fiyatı</option>
                    <option value="discounted">Kampanyalı / İndirimli Fiyat</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Ürün Durumu</label>
                  <select
                    value={modalFeed.productStatus || "active"}
                    onChange={(e) =>
                      setModalFeed({
                        ...modalFeed,
                        productStatus: e.target.value as XmlExportFeedRecord["productStatus"],
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="active">Aktif Olanlar</option>
                    <option value="all">Tümü</option>
                    <option value="passive">Sadece Pasif Olanlar</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Ürün Başlıkları</label>
                  <select
                    value={modalFeed.titleMode || "default"}
                    onChange={(e) =>
                      setModalFeed({
                        ...modalFeed,
                        titleMode: e.target.value as XmlExportFeedRecord["titleMode"],
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="default">Varsayılan</option>
                    <option value="with_brand">Marka + Ürün Adı</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Ürün Kısa Açıklaması (Ön Detay)
                  </label>
                  <select
                    value={modalFeed.shortDescMode || "default"}
                    onChange={(e) =>
                      setModalFeed({
                        ...modalFeed,
                        shortDescMode: e.target.value as XmlExportFeedRecord["shortDescMode"],
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="default">Varsayılan</option>
                    <option value="fabric_fit">Kumaş &amp; Kalıp Bilgisi</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Stok Durumu</label>
                  <select
                    value={modalFeed.stockStatus || "all"}
                    onChange={(e) =>
                      setModalFeed({
                        ...modalFeed,
                        stockStatus: e.target.value as XmlExportFeedRecord["stockStatus"],
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="all">Tümü</option>
                    <option value="in_stock">Sadece Stokta Olanlar</option>
                    <option value="out_of_stock">Tükenenler</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Minimum Stok Miktarı
                  </label>
                  <input
                    type="number"
                    value={modalFeed.minStock ?? -9999}
                    onChange={(e) =>
                      setModalFeed({ ...modalFeed, minStock: Number(e.target.value) })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 font-mono"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Ürün Barkodları</label>
                  <select
                    value={modalFeed.includeBarcodes !== false ? "yes" : "no"}
                    onChange={(e) =>
                      setModalFeed({ ...modalFeed, includeBarcodes: e.target.value === "yes" })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="yes">Eklensin</option>
                    <option value="no">Eklenmesin</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Kar Oranı (%)</label>
                  <input
                    type="number"
                    value={modalFeed.profitMarginPct ?? 0}
                    onChange={(e) =>
                      setModalFeed({ ...modalFeed, profitMarginPct: Number(e.target.value) })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 font-mono"
                  />
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <label className="flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(modalFeed.sortByNewest)}
                    onChange={(e) =>
                      setModalFeed({ ...modalFeed, sortByNewest: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#0d6efd]"
                  />
                  Ürün eklenme tarihine göre sırala
                </label>
                <label className="flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={modalFeed.preferWebp !== false}
                    onChange={(e) => setModalFeed({ ...modalFeed, preferWebp: e.target.checked })}
                    className="w-4 h-4 accent-[#0d6efd]"
                  />
                  Görseller WEBP formatında olsun
                </label>
                <label className="flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={modalFeed.hideWithoutImage !== false}
                    onChange={(e) =>
                      setModalFeed({ ...modalFeed, hideWithoutImage: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#0d6efd]"
                  />
                  Görseli olmayan ürünler gizlensin
                </label>
              </div>
            </div>

            {/* Alt Kaydet Butonu */}
            <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end">
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="h-9 px-5 rounded-lg bg-[#10b981] hover:bg-[#059669] disabled:opacity-60 text-white font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                {saving ? "Kaydediliyor..." : "Kaydet"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
