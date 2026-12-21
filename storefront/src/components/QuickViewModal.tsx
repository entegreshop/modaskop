"use client";

import React, { useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Lock,
  LockOpen,
  RotateCcw,
  Ruler,
  ShieldCheck,
  Truck,
  X,
  ZoomIn,
} from "lucide-react";
import Image from "next/image";
import {
  DEFAULT_CAMPAIGN_CONFIG,
  calculateCartPricing,
  computeProtectedUnitDiscount,
} from "@/lib/campaign-engine";
import { MOCK_PRODUCTS } from "@/data/products";
import { formatTRY } from "@/lib/format";
import { trackModaskopEvent } from "@/lib/analytics";
import { hydrateCartItems, useShopStore } from "@/store/useShopStore";

export function QuickViewModal({ onToast }: { onToast: (msg: string) => void }) {
  const quickViewProductId = useShopStore((s) => s.quickViewProductId);
  const setQuickViewProductId = useShopStore((s) => s.setQuickViewProductId);
  const cart = useShopStore((s) => s.cart);
  const addToCart = useShopStore((s) => s.addToCart);

  const product = MOCK_PRODUCTS.find((p) => p.id === quickViewProductId) || null;
  const [imgIdx, setImgIdx] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [showSizeGuide, setShowSizeGuide] = useState(false);
  const [selectedVariantId, setSelectedVariantId] = useState("");

  useEffect(() => {
    if (product) {
      setImgIdx(0);
      setZoomed(false);
      setShowSizeGuide(false);
      const firstAvail = product.variants.find((v) => v.stock > 0) || product.variants[0];
      setSelectedVariantId(firstAvail?.id || "");
      trackModaskopEvent({
        eventName: "ViewContent",
        contentIds: [product.id],
        contentType: "product",
        valueKurus: product.regularPriceKurus,
      });
    }
  }, [product]);

  if (!product) return null;

  const cartItems = hydrateCartItems(cart, MOCK_PRODUCTS);
  const pricing = calculateCartPricing(cartItems, DEFAULT_CAMPAIGN_CONFIG);
  const preview = computeProtectedUnitDiscount(product, DEFAULT_CAMPAIGN_CONFIG);
  const activeVariant =
    product.variants.find((v) => v.id === selectedVariantId) || product.variants[0];
  const colorSiblings = product.groupHandle
    ? MOCK_PRODUCTS.filter((p) => p.groupHandle === product.groupHandle)
    : [product];
  const activeColorLabel = (
    product.colorName ||
    activeVariant?.color ||
    "Standart"
  ).toLocaleUpperCase("tr-TR");

  const handleAdd = () => {
    if (!activeVariant || activeVariant.stock <= 0) return;
    const res = addToCart(product, activeVariant.id, MOCK_PRODUCTS);
    if (!res.ok) {
      onToast(res.error || "Stok yetersiz.");
      return;
    }
    setQuickViewProductId(null);
    if (!res.unlockedNow) {
      onToast(`${product.title} (${activeVariant.size}) sepete eklendi.`);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-white md:bg-black/60 md:backdrop-blur-[1px] flex items-stretch md:items-center justify-center p-0 md:p-5"
      onClick={() => setQuickViewProductId(null)}
    >
      <div
        className="bg-white w-full h-[100dvh] md:h-auto md:max-w-4xl rounded-none md:rounded-2xl md:max-h-[92dvh] flex flex-col md:grid md:grid-cols-12 overflow-y-auto md:overflow-hidden shadow-2xl relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => setQuickViewProductId(null)}
          aria-label="Kapat"
          className="absolute top-3 right-3 z-30 w-9 h-9 rounded-full bg-white/95 border border-[#E5E7EB] flex items-center justify-center text-[#111111] hover:bg-[#111111] hover:text-white transition"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Sol: Galeri */}
        <div className="md:col-span-6 bg-[#F6F6F6] p-3 sm:p-4 flex flex-col gap-2.5 shrink-0">
          <div
            onClick={() => setZoomed((z) => !z)}
            className="relative aspect-[3/4] max-h-[42vh] md:max-h-[65vh] w-full rounded-xl overflow-hidden bg-white cursor-zoom-in"
          >
            <Image
              src={product.images[imgIdx] || product.images[0]}
              alt={product.title}
              fill
              sizes="(max-width: 768px) 100vw, 450px"
              className={`object-cover transition-transform duration-300 ${
                zoomed ? "scale-150 cursor-zoom-out" : "scale-100"
              }`}
            />
            <span className="absolute bottom-2.5 right-2.5 px-2 py-1 rounded-full bg-white/90 text-[10px] font-bold text-[#111111] inline-flex items-center gap-1">
              <ZoomIn className="w-3 h-3" />
              {zoomed ? "Uzaklaştır" : "Yakınlaştır"}
            </span>
            {product.images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setImgIdx((i) => (i - 1 + product.images.length) % product.images.length);
                  }}
                  className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 flex items-center justify-center text-[#111111]"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setImgIdx((i) => (i + 1) % product.images.length);
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 flex items-center justify-center text-[#111111]"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
          {product.images.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
              {product.images.map((src, i) => (
                <button
                  key={src + i}
                  type="button"
                  onClick={() => setImgIdx(i)}
                  className={`relative w-14 h-18 aspect-[3/4] rounded-lg overflow-hidden border-2 shrink-0 ${
                    i === imgIdx ? "border-[#111111]" : "border-transparent opacity-70"
                  }`}
                >
                  <Image src={src} alt="" fill sizes="60px" className="object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Sağ: Bilgiler + Sabit Alt Sepete Ekle */}
        <div className="md:col-span-6 flex flex-col justify-between overflow-y-auto">
          <div className="p-4 sm:p-6 space-y-3.5">
            <div className="pr-8">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#71717A]">
                {product.categoryLabel}
              </span>
              <h2 className="text-lg sm:text-xl font-extrabold text-[#111111] leading-snug mt-0.5">
                {product.title}
              </h2>
            </div>

            {/* Fiyat */}
            <div className="p-3 rounded-xl bg-[#F6F6F6] border border-[#E5E7EB]">
              {!pricing.campaignActive ? (
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xl font-extrabold text-[#111111] tabular-nums">
                    {formatTRY(preview.regularPriceKurus)}
                  </span>
                  {preview.discountAllowed && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-[#B45309] text-xs font-bold tabular-nums">
                      <Lock className="w-3.5 h-3.5" />
                      İndirim açılınca: {formatTRY(preview.discountedUnitPriceKurus)}
                    </span>
                  )}
                </div>
              ) : preview.discountAllowed ? (
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-baseline gap-2">
                    <span className="text-sm text-[#71717A] line-through tabular-nums">
                      {formatTRY(preview.regularPriceKurus)}
                    </span>
                    <span className="text-xl font-extrabold text-[#15803D] tabular-nums">
                      {formatTRY(preview.discountedUnitPriceKurus)}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#15803D] text-white text-xs font-extrabold">
                    <LockOpen className="w-3.5 h-3.5" />%{preview.effectiveDiscountPct} İNDİRİM
                  </span>
                </div>
              ) : (
                <span className="text-xl font-extrabold text-[#111111] tabular-nums">
                  {formatTRY(preview.regularPriceKurus)}
                </span>
              )}
            </div>

            {/* Renk Varyantı Seçimi (Küçük Resimli Kartlar) */}
            {colorSiblings.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-extrabold text-[#111111] uppercase tracking-wide">
                  RENK:{" "}
                  <span className="font-semibold text-[#71717A]">{activeColorLabel}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {colorSiblings.map((sib) => {
                    const isCurrent = sib.id === product.id;
                    const label = (
                      sib.colorName ||
                      sib.variants[0]?.color ||
                      "Standart"
                    ).toLocaleUpperCase("tr-TR");
                    const hasStock = sib.variants.some((v) => v.stock > 0);
                    return (
                      <button
                        key={sib.id}
                        type="button"
                        onClick={() => {
                          if (!isCurrent) setQuickViewProductId(sib.id);
                        }}
                        className={`w-[62px] sm:w-[68px] p-1 rounded-lg bg-white flex flex-col items-center gap-1 transition cursor-pointer ${
                          isCurrent
                            ? "border-2 border-[#111111] shadow-xs"
                            : hasStock
                              ? "border border-[#E5E7EB] hover:border-[#111111]"
                              : "border border-[#E5E7EB] opacity-55"
                        }`}
                      >
                        <div className="relative w-full aspect-[3/4] rounded-md overflow-hidden bg-[#F6F6F6]">
                          {sib.images[0] && (
                            <Image
                              src={sib.images[0]}
                              alt={label}
                              fill
                              sizes="68px"
                              className="object-cover"
                            />
                          )}
                        </div>
                        <span
                          className={`text-[9.5px] font-bold tracking-tight text-center leading-tight line-clamp-1 w-full px-0.5 ${
                            isCurrent ? "text-[#111111]" : "text-[#71717A]"
                          }`}
                        >
                          {label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Beden Seçimi + Beden Tablosu */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#111111]">
                  Beden Seçin{" "}
                  {activeVariant && (
                    <span className="font-normal text-[#71717A]">
                      ({activeVariant.color} ·{" "}
                      {activeVariant.stock > 0
                        ? `Stokta ${activeVariant.stock} adet`
                        : "Tükendi"}
                      )
                    </span>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => setShowSizeGuide((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#111111] underline"
                >
                  <Ruler className="w-3.5 h-3.5" />
                  Beden Tablosu
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {product.variants.map((v) => {
                  const disabled = v.stock <= 0;
                  const sel = activeVariant?.id === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => setSelectedVariantId(v.id)}
                      className={`h-10 min-w-[48px] px-3 rounded-xl text-xs font-bold border transition ${
                        disabled
                          ? "bg-[#F6F6F6] text-neutral-300 border-[#E5E7EB] line-through cursor-not-allowed"
                          : sel
                            ? "bg-[#111111] text-white border-[#111111]"
                            : "bg-white text-[#111111] border-[#E5E7EB] hover:border-[#111111]"
                      }`}
                    >
                      {v.size}
                    </button>
                  );
                })}
              </div>

              {showSizeGuide && (
                <div className="p-3 rounded-xl bg-[#F6F6F6] border border-[#E5E7EB] text-[11px] text-[#111111] space-y-1">
                  <div className="font-bold">Standart Kadın Beden Rehberi (cm)</div>
                  <div className="grid grid-cols-4 gap-1 text-[#71717A] font-medium">
                    <span>XS / 34: 82-86</span>
                    <span>S / 36: 86-90</span>
                    <span>M / 38: 90-94</span>
                    <span>L / 40: 94-98</span>
                    <span>XL / 42: 98-104</span>
                    <span>XXL / 44: 104-110</span>
                  </div>
                </div>
              )}
            </div>

            {/* Kumaş & Kargo Bilgileri */}
            <div className="pt-2 border-t border-[#E5E7EB] space-y-1.5 text-xs text-[#71717A]">
              <div>
                <strong className="text-[#111111]">Kumaş:</strong> {product.fabric}
              </div>
              <div>
                <strong className="text-[#111111]">Kalıp:</strong> {product.fitInfo}
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2 text-[11px] font-semibold text-[#111111]">
                <span className="flex items-center gap-1">
                  <Truck className="w-3.5 h-3.5 text-[#15803D]" /> Şeffaf Kargo
                </span>
                <span className="flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#15803D]" /> Kapıda Ödeme
                </span>
                <span className="flex items-center gap-1">
                  <RotateCcw className="w-3.5 h-3.5 text-[#15803D]" /> 14 Gün İade
                </span>
              </div>
            </div>
          </div>

          {/* Sabit Alt Sepete Ekle Butonu */}
          <div className="sticky bottom-0 bg-white border-t border-[#E5E7EB] p-3.5 sm:p-4 pb-safe">
            <button
              type="button"
              disabled={!activeVariant || activeVariant.stock <= 0}
              onClick={handleAdd}
              className="w-full h-12 rounded-xl bg-[#111111] hover:bg-neutral-800 disabled:bg-neutral-200 disabled:text-neutral-500 text-white text-xs sm:text-sm font-extrabold tracking-wide transition"
            >
              {!activeVariant || activeVariant.stock <= 0
                ? "STOK TÜKENDİ"
                : `SEPETE EKLE · ${activeVariant.size}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
