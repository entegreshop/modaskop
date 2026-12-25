"use client";

import React, { useMemo } from "react";
import { Flame, SlidersHorizontal, Sparkles, Tag, X } from "lucide-react";
import { ALL_CATEGORIES, MOCK_PRODUCTS, ORDERED_SIZES } from "@/data/products";
import { useShopStore } from "@/store/useShopStore";

function CategoryOutlineIcon({ categoryKey, active }: { categoryKey: string; active: boolean }) {
  const stroke = active ? "#6d28d9" : "#374151";
  const k = categoryKey.toLowerCase();

  if (k === "all") {
    return <Sparkles className="w-6 h-6" style={{ color: stroke }} strokeWidth={1.6} />;
  }
  if (k === "unlockers") {
    return <Flame className="w-6 h-6" style={{ color: stroke }} strokeWidth={1.6} />;
  }
  if (k === "last-pieces") {
    return <Tag className="w-6 h-6" style={{ color: stroke }} strokeWidth={1.6} />;
  }
  if (k.includes("jean") || k.includes("pantolon") || k.includes("alt") || k.includes("tayt") || k.includes("esofman")) {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-6 h-6">
        <path d="M7 3h10l1.2 18h-4.4l-1.8-9.5L10.2 21H5.8L7 3Z" />
        <path d="M7 7h10" />
      </svg>
    );
  }
  if (k.includes("takim") || k.includes("kombin") || k.includes("elbise")) {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-6 h-6">
        <path d="M9 3h6l1 4 3 1.5-1.5 3.5-2-1V21H8.5V11l-2 1L5 8.5 8 7l1-4Z" />
        <path d="M8.5 12h7" />
      </svg>
    );
  }
  if (k.includes("sweat") || k.includes("ust") || k.includes("tshirt") || k.includes("gomlek") || k.includes("triko")) {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-6 h-6">
        <path d="M8 4 4 7l2 3 2-1v11h8V9l2 1 2-3-4-3-2 2h-4L8 4Z" />
      </svg>
    );
  }
  if (k.includes("ceket") || k.includes("mont") || k.includes("dis") || k.includes("polar")) {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-6 h-6">
        <path d="M8 3h8l3 4-2 3-1-.5V21H8V9.5l-1 .5-2-3 3-4Z" />
        <path d="M12 3v18" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-6 h-6">
      <path d="M6 8h12l-1 12H7L6 8Z" />
      <path d="M9 8V6a3 3 0 0 1 6 0v2" />
    </svg>
  );
}

export function SizeAndCategoryBar({ filteredCount }: { filteredCount: number }) {
  const selectedSizes = useShopStore((s) => s.selectedSizes);
  const toggleSize = useShopStore((s) => s.toggleSize);
  const clearSizes = useShopStore((s) => s.clearSizes);
  const selectedCategory = useShopStore((s) => s.selectedCategory);
  const setCategory = useShopStore((s) => s.setCategory);
  const sortBy = useShopStore((s) => s.sortBy);
  const setSortBy = useShopStore((s) => s.setSortBy);

  const sizeCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const sz of ORDERED_SIZES) {
      let c = 0;
      for (const p of MOCK_PRODUCTS) {
        if (p.variants.some((v) => v.size === sz && v.stock > 0)) c++;
      }
      if (c > 0) counts[sz] = c;
    }
    return counts;
  }, []);

  const availableSizes = ORDERED_SIZES.filter((sz) => (sizeCounts[sz] || 0) > 0);

  const visibleCategories = useMemo(() => {
    return ALL_CATEGORIES.filter((cat) => {
      if (cat.key === "all" || cat.key === "unlockers" || cat.key === "last-pieces") return true;
      return MOCK_PRODUCTS.some(
        (p) => p.category === cat.key && p.variants.some((v) => v.stock > 0)
      );
    });
  }, []);

  return (
    <section
      id="catalog-section"
      className="bg-white border-b border-[#E5E7EB] scroll-mt-14"
    >
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 py-4 sm:py-5 space-y-5">
        {/* BÖLÜM 13: AKILLI BEDEN FİLTRELEME */}
        <div className="bg-[#F6F6F6] border border-[#E5E7EB] rounded-2xl p-3.5 sm:p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-xs sm:text-sm font-extrabold tracking-wide uppercase text-[#111111]">
                BEDENİNİ SEÇ · SANA ÖZEL FIRSATLARI GÖR
              </h2>
              <p className="text-[11px] text-[#71717A] mt-0.5">
                Birden fazla beden seçebilirsin. Yalnızca stokta bulunan bedenler gösterilir.
              </p>
            </div>
            {selectedSizes.length > 0 && (
              <button
                type="button"
                onClick={clearSizes}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#E5E7EB] text-[11px] font-bold text-[#111111] hover:bg-neutral-100 transition shrink-0 cursor-pointer"
              >
                <X className="w-3 h-3" />
                <span>Temizle</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={clearSizes}
              className={`h-9 px-3 rounded-lg text-xs font-bold shrink-0 border transition cursor-pointer ${
                selectedSizes.length === 0
                  ? "bg-[#111111] text-white border-[#111111]"
                  : "bg-white text-[#111111] border-[#E5E7EB] hover:border-[#111111]"
              }`}
            >
              TÜMÜ
            </button>

            {availableSizes.map((sz) => {
              const active = selectedSizes.includes(sz);
              return (
                <button
                  key={sz}
                  type="button"
                  onClick={() => toggleSize(sz)}
                  className={`h-9 px-3 rounded-lg text-xs font-bold shrink-0 border transition inline-flex items-center gap-1 tabular-nums cursor-pointer ${
                    active
                      ? "bg-[#111111] text-white border-[#111111]"
                      : "bg-white text-[#111111] border-[#E5E7EB] hover:border-[#111111]"
                  }`}
                >
                  <span>{sz}</span>
                  <span
                    className={`text-[10px] font-semibold ${
                      active ? "text-white/75" : "text-[#71717A]"
                    }`}
                  >
                    ({sizeCounts[sz]})
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* BÖLÜM 14: ÇİZGİBUTİK TARZI YUVARLAK İKONLU KATEGORİ ŞERİDİ */}
        <div className="flex items-start justify-start lg:justify-center gap-4 sm:gap-6 overflow-x-auto no-scrollbar py-1">
          {visibleCategories.map((cat) => {
            const active = selectedCategory === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => setCategory(cat.key)}
                className="group flex flex-col items-center gap-2 shrink-0 w-[74px] sm:w-[82px] cursor-pointer focus:outline-none"
              >
                <div
                  className={`relative w-[64px] h-[64px] sm:w-[72px] sm:h-[72px] rounded-full flex items-center justify-center transition-all duration-200 ${
                    active
                      ? "ring-2 ring-[#6d28d9] bg-violet-50/40 shadow-sm"
                      : "ring-1 ring-[#E5E7EB] bg-white group-hover:ring-[#111111]"
                  }`}
                >
                  <div
                    className={`w-[54px] h-[54px] sm:w-[60px] sm:h-[60px] rounded-full border flex items-center justify-center transition-colors ${
                      active
                        ? "border-violet-200 bg-white"
                        : "border-slate-100 bg-slate-50/40 group-hover:bg-white"
                    }`}
                  >
                    <CategoryOutlineIcon categoryKey={cat.key} active={active} />
                  </div>
                  <span
                    className={`absolute bottom-1 right-1 w-2.5 h-2.5 rounded-full border-2 border-white transition-colors ${
                      active ? "bg-[#6d28d9]" : "bg-slate-200 group-hover:bg-slate-400"
                    }`}
                  />
                </div>
                <span
                  className={`text-[10px] sm:text-[10.5px] font-extrabold uppercase tracking-wide text-center leading-tight line-clamp-2 ${
                    active ? "text-[#6d28d9]" : "text-[#374151] group-hover:text-[#111111]"
                  }`}
                >
                  {cat.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Ürün Sayısı + Sıralama Barı */}
        <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
          <span className="text-xs text-[#71717A] font-semibold tabular-nums">
            {filteredCount} ürün listeleniyor
          </span>
          <div className="relative inline-flex items-center">
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#71717A] absolute left-2.5 pointer-events-none" />
            <select
              aria-label="Sıralama"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="h-9 pl-8 pr-7 rounded-lg bg-[#F6F6F6] border border-[#E5E7EB] text-xs font-bold text-[#111111] focus:outline-none focus:border-[#111111] cursor-pointer"
            >
              <option value="recommended">Önerilenler</option>
              <option value="highest-discount">En Yüksek İndirim</option>
              <option value="lowest-price">En Düşük Fiyat</option>
              <option value="highest-price">En Yüksek Fiyat</option>
              <option value="last-pieces">Son Kalan Ürünler</option>
              <option value="newest">Yeni Eklenenler</option>
              <option value="bestsellers">En Çok Satanlar</option>
            </select>
          </div>
        </div>
      </div>
    </section>
  );
}
