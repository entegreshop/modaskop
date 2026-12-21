"use client";

import React from "react";
import { Lock, LockOpen, ShoppingBag } from "lucide-react";
import { DEFAULT_CAMPAIGN_CONFIG, calculateCartPricing } from "@/lib/campaign-engine";
import { MOCK_PRODUCTS } from "@/data/products";
import { formatTRY } from "@/lib/format";
import { hydrateCartItems, useShopStore } from "@/store/useShopStore";

export function StickyCartBar() {
  const cart = useShopStore((s) => s.cart);
  const setCategory = useShopStore((s) => s.setCategory);
  const setCartDrawerOpen = useShopStore((s) => s.setCartDrawerOpen);
  const setCheckoutOpen = useShopStore((s) => s.setCheckoutOpen);

  const pricing = calculateCartPricing(
    hydrateCartItems(cart, MOCK_PRODUCTS),
    DEFAULT_CAMPAIGN_CONFIG
  );

  const scrollToUnlockers = () => {
    setCategory("unlockers");
    document.getElementById("catalog-section")?.scrollIntoView({ behavior: "smooth" });
  };

  // DURUM 1 — SEPET BOŞ
  if (pricing.totalQuantity === 0) {
    return (
      <div className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E5E7EB] pb-safe shadow-[0_-4px_20px_rgba(0,0,0,0.06)]">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-[#B45309] flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-[#111111] truncate">
                İndirimlerin kilitli
              </div>
              <div className="text-[11px] text-[#71717A] truncate">
                İlk uygun ürününü seç (1.000 TL+)
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={scrollToUnlockers}
            className="h-10 px-4 rounded-xl bg-[#111111] hover:bg-neutral-800 text-white text-xs font-extrabold tracking-wide shrink-0 transition"
          >
            İNDİRİMLERİ AÇ
          </button>
        </div>
      </div>
    );
  }

  // DURUM 2 — UYGUN OLMAYAN ÜRÜN EKLENDİ (KAMPANYA HENÜZ KİLİTLİ)
  if (!pricing.campaignActive) {
    return (
      <div className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-amber-200 pb-safe shadow-[0_-4px_20px_rgba(0,0,0,0.06)]">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-[#B45309] flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-[#111111] truncate">
                Sepetinde {pricing.totalQuantity} ürün var ({formatTRY(pricing.finalSubtotalKurus)})
              </div>
              <div className="text-[11px] text-[#B45309] font-semibold truncate">
                İndirimleri açmak için 1.000 TL+ uygun bir ürün ekle
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={scrollToUnlockers}
              className="h-10 px-3.5 rounded-xl bg-[#111111] hover:bg-neutral-800 text-white text-[11px] sm:text-xs font-extrabold transition"
            >
              UYGUN ÜRÜNLERİ GÖR
            </button>
            <button
              type="button"
              onClick={() => setCartDrawerOpen(true)}
              aria-label="Sepetim"
              className="h-10 w-10 rounded-xl border border-[#E5E7EB] bg-[#F6F6F6] text-[#111111] flex items-center justify-center"
            >
              <ShoppingBag className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // DURUM 3 & 4 — KAMPANYA AKTİF (Yüksek adette doğrudan SİPARİŞİ TAMAMLA)
  const isHighQty = pricing.totalQuantity >= 5;

  return (
    <div className="fixed bottom-0 inset-x-0 z-40 bg-[#111111] text-white border-t border-white/10 pb-safe shadow-[0_-6px_24px_rgba(0,0,0,0.18)]">
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 py-2.5 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setCartDrawerOpen(true)}
          className="flex items-center gap-2.5 min-w-0 text-left"
        >
          <div className="w-9 h-9 rounded-xl bg-[#15803D] text-white flex items-center justify-center shrink-0">
            <LockOpen className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-extrabold truncate">
              <span className="text-[#4ADE80]">İndirimlerin aktif!</span>
              <span className="text-white/40">•</span>
              <span className="tabular-nums">{pricing.totalQuantity} Ürün</span>
              <span className="text-white/40">•</span>
              <span className="tabular-nums">{formatTRY(pricing.finalSubtotalKurus)}</span>
            </div>
            <div className="text-[11px] text-white/80 font-semibold truncate tabular-nums">
              {pricing.totalSavingsKurus > 0
                ? `Toplam kazancın: ${formatTRY(pricing.totalSavingsKurus)}`
                : "Şimdi fırsat ürünlerini indirimli ekle!"}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => (isHighQty ? setCheckoutOpen(true) : setCartDrawerOpen(true))}
          className="h-10 px-4 sm:px-5 rounded-xl bg-[#15803D] hover:bg-emerald-700 text-white text-xs font-extrabold tracking-wide shrink-0 transition"
        >
          {isHighQty ? "SİPARİŞİ TAMAMLA" : "SEPETİMİ GÖR"}
        </button>
      </div>
    </div>
  );
}
