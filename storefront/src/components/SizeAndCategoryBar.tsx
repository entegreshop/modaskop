"use client";

import React, { useMemo } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import { ALL_CATEGORIES, MOCK_PRODUCTS, ORDERED_SIZES } from "@/data/products";
import { useShopStore } from "@/store/useShopStore";

export function SizeAndCategoryBar({ filteredCount }: { filteredCount: number }) {
  const selectedSizes = useShopStore((s) => s.selectedSizes);
  const toggleSize = useShopStore((s) => s.toggleSize);
  const clearSizes = useShopStore((s) => s.clearSizes);
  const selectedCategory = useShopStore((s) => s.selectedCategory);
  const setCategory = useShopStore((s) => s.setCategory);
  const sortBy = useShopStore((s) => s.sortBy);
  const setSortBy = useShopStore((s) => s.setSortBy);

  // Her beden için gerçek stokta bulunan ürün sayısını dinamik hesapla (Bölüm 13)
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

  // Boş kategorileri otomatik gizle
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
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 py-4 sm:py-5 space-y-4">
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
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#E5E7EB] text-[11px] font-bold text-[#111111] hover:bg-neutral-100 transition shrink-0"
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
              className={`h-9 px-3 rounded-lg text-xs font-bold shrink-0 border transition ${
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
                  className={`h-9 px-3 rounded-lg text-xs font-bold shrink-0 border transition inline-flex items-center gap-1 tabular-nums ${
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

        {/* BÖLÜM 14: KATEGORİ FİLTRELERİ + SIRALAMA */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {visibleCategories.map((cat) => {
              const active = selectedCategory === cat.key;
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setCategory(cat.key)}
                  className={`h-9 px-3.5 rounded-full text-xs font-bold shrink-0 border transition ${
                    active
                      ? "bg-[#111111] text-white border-[#111111]"
                      : cat.key === "unlockers"
                        ? "bg-rose-50 text-[#E11D48] border-rose-200 hover:bg-rose-100"
                        : "bg-white text-[#111111] border-[#E5E7EB] hover:border-[#111111]"
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
            <span className="text-xs text-[#71717A] font-medium tabular-nums">
              {filteredCount} ürün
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
      </div>
    </section>
  );
}
