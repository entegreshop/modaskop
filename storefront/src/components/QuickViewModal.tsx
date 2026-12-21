"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Lock,
  LockOpen,
  RotateCcw,
  Ruler,
  ShieldCheck,
  ShoppingBag,
  Truck,
  ZoomIn,
} from "lucide-react";
import Image from "next/image";
import {
  DEFAULT_CAMPAIGN_CONFIG,
  calculateCartPricing,
  computeProtectedUnitDiscount,
  type CampaignConfig,
  type StoreProduct,
} from "@/lib/campaign-engine";
import { MOCK_PRODUCTS } from "@/data/products";
import { formatTRY } from "@/lib/format";
import { trackModaskopEvent } from "@/lib/analytics";
import { hydrateCartItems, useShopStore } from "@/store/useShopStore";
import { ModaskopLogo } from "./BrandLogo";

export function QuickViewModal({
  onToast,
  products = MOCK_PRODUCTS,
  campaign = DEFAULT_CAMPAIGN_CONFIG,
  logoUrl,
  logoHeight = 36,
  brandName = "MODASKOP",
}: {
  onToast: (msg: string) => void;
  products?: StoreProduct[];
  campaign?: CampaignConfig;
  logoUrl?: string;
  logoHeight?: number;
  brandName?: string;
}) {
  const quickViewProductId = useShopStore((s) => s.quickViewProductId);
  const setQuickViewProductId = useShopStore((s) => s.setQuickViewProductId);
  const setCartDrawerOpen = useShopStore((s) => s.setCartDrawerOpen);
  const cart = useShopStore((s) => s.cart);
  const addToCart = useShopStore((s) => s.addToCart);

  const product = products.find((p) => p.id === quickViewProductId) || null;
  const [imgIdx, setImgIdx] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [showSizeGuide, setShowSizeGuide] = useState(false);
  const [selectedVariantId, setSelectedVariantId] = useState("");
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (product) {
      setImgIdx(0);
      setZoomed(false);
      setShowSizeGuide(false);
      const firstAvail = product.variants.find((v) => v.stock > 0) || product.variants[0];
      setSelectedVariantId(firstAvail?.id || "");
      scrollContainerRef.current?.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
      trackModaskopEvent({
        eventName: "ViewContent",
        contentIds: [product.id],
        contentType: "product",
        valueKurus: product.regularPriceKurus,
      });
    }
  }, [product]);

  // Body scroll lock while full-page detail is open
  useEffect(() => {
    if (!product) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [product]);

  const relatedProducts = useMemo(() => {
    if (!product) return [];
    const sameCat = products.filter(
      (p) =>
        p.id !== product.id &&
        p.category === product.category &&
        p.variants.some((v) => v.stock > 0)
    );
    const others = products.filter(
      (p) =>
        p.id !== product.id &&
        p.category !== product.category &&
        p.variants.some((v) => v.stock > 0)
    );
    return [...sameCat, ...others].slice(0, 8);
  }, [product, products]);

  if (!product) return null;

  const cartItems = hydrateCartItems(cart, products);
  const pricing = calculateCartPricing(cartItems, campaign);
  const preview = computeProtectedUnitDiscount(product, campaign);
  const activeVariant =
    product.variants.find((v) => v.id === selectedVariantId) || product.variants[0];
  const colorSiblings = product.groupHandle
    ? products.filter((p) => p.groupHandle === product.groupHandle)
    : [product];
  const activeColorLabel = (
    product.colorName ||
    activeVariant?.color ||
    "Standart"
  ).toLocaleUpperCase("tr-TR");

  const handleCloseToList = (scrollToCatalog = false) => {
    setQuickViewProductId(null);
    if (scrollToCatalog) {
      setTimeout(() => {
        document.getElementById("catalog-section")?.scrollIntoView({ behavior: "smooth" });
      }, 60);
    }
  };

  const handleAdd = () => {
    if (!activeVariant || activeVariant.stock <= 0) return;
    const res = addToCart(product, activeVariant.id, products);
    if (!res.ok) {
      onToast(res.error || "Stok yetersiz.");
      return;
    }
    handleCloseToList(true);
    if (!res.unlockedNow) {
      onToast(`${product.title} (${activeVariant.size}) sepete eklendi.`);
    }
  };

  return (
    <div
      ref={scrollContainerRef}
      className="fixed inset-0 z-50 bg-white overflow-y-auto overscroll-contain"
    >
      {/* Üst Sabit Navigasyon Barı */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E5E7EB]">
        <div className="max-w-7xl mx-auto h-14 px-3.5 sm:px-6 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => handleCloseToList(false)}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#111111] hover:text-[#1565c0] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Ürünlere Dön</span>
          </button>

          <button
            type="button"
            onClick={() => handleCloseToList(false)}
            className="flex items-center cursor-pointer"
          >
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={brandName}
                style={{ height: Math.min(36, Math.max(22, logoHeight)) }}
                className="w-auto object-contain"
              />
            ) : (
              <ModaskopLogo className="h-5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setQuickViewProductId(null);
              setCartDrawerOpen(true);
            }}
            className="relative inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-[#111111] text-white text-xs font-extrabold cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>{pricing.totalQuantity}</span>
          </button>
        </div>
      </header>

      {/* Ana Ürün Detay İçeriği — Tek Akışta Tam Sayfa Kaydırma */}
      <main className="max-w-7xl mx-auto px-3.5 sm:px-6 py-5 sm:py-8 space-y-12 pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-start">
          {/* Sol / Üst: Ürün Görsel & Video Galerisi */}
          <div className="lg:col-span-6 space-y-3">
            <div
              onClick={() => setZoomed((z) => !z)}
              className="relative aspect-[3/4] w-full rounded-2xl overflow-hidden bg-[#F6F6F6] border border-[#E5E7EB] cursor-zoom-in"
            >
              <Image
                src={product.images[imgIdx] || product.images[0] || "/products/prod-01.jpg"}
                alt={product.title}
                fill
                sizes="(max-width: 1024px) 100vw, 600px"
                className={`object-cover transition-transform duration-300 ${
                  zoomed ? "scale-150 cursor-zoom-out" : "scale-100"
                }`}
              />
              <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-white/90 text-[11px] font-bold text-[#111111] inline-flex items-center gap-1 shadow-xs">
                <ZoomIn className="w-3.5 h-3.5" />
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
                    aria-label="Önceki görsel"
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 flex items-center justify-center text-[#111111] shadow cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setImgIdx((i) => (i + 1) % product.images.length);
                    }}
                    aria-label="Sonraki görsel"
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 flex items-center justify-center text-[#111111] shadow cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>

            {product.images.length > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {product.images.map((src, i) => (
                  <button
                    key={src + i}
                    type="button"
                    onClick={() => setImgIdx(i)}
                    className={`relative w-16 h-20 rounded-xl overflow-hidden shrink-0 border-2 transition cursor-pointer ${
                      i === imgIdx ? "border-[#111111]" : "border-[#E5E7EB] opacity-75"
                    }`}
                  >
                    <Image src={src} alt="" fill sizes="64px" className="object-cover" />
                  </button>
                ))}
              </div>
            )}

            {product.videos && product.videos.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {product.videos.map((vid, vIdx) => (
                  <video
                    key={vid + vIdx}
                    src={vid}
                    controls
                    muted
                    playsInline
                    className="w-full rounded-2xl border border-[#E5E7EB] bg-black max-h-80 object-cover"
                  />
                ))}
              </div>
            )}
          </div>

          {/* Sağ / Alt: Ürün Bilgileri & Sepete Ekle */}
          <div className="lg:col-span-6 space-y-5">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#71717A]">
                {product.categoryLabel}
              </div>
              <h1 className="text-xl sm:text-3xl font-extrabold text-[#111111] leading-tight mt-1">
                {product.title}
              </h1>
            </div>

            {/* Fiyat Kutusu */}
            <div className="p-4 rounded-2xl bg-[#F6F6F6] border border-[#E5E7EB]">
              {pricing.campaignActive && preview.discountAllowed ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-baseline gap-2.5 tabular-nums">
                    <span className="text-sm text-[#71717A] line-through">
                      {formatTRY(preview.regularPriceKurus)}
                    </span>
                    <span className="text-2xl sm:text-3xl font-extrabold text-[#15803D]">
                      {formatTRY(preview.discountedUnitPriceKurus)}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#15803D] text-white text-xs font-extrabold">
                    <LockOpen className="w-3.5 h-3.5" />%{preview.effectiveDiscountPct} İNDİRİM
                  </span>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-2xl sm:text-3xl font-extrabold text-[#111111] tabular-nums">
                    {formatTRY(preview.regularPriceKurus)}
                  </span>
                  {preview.discountAllowed && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-[#B45309] text-xs font-bold">
                      <Lock className="w-3.5 h-3.5" />
                      İndirim açılınca: {formatTRY(preview.discountedUnitPriceKurus)}
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Renk Seçenekleri */}
            <div>
              <div className="text-xs font-bold text-[#111111] mb-2">
                RENK: <span className="text-[#71717A] font-semibold">{activeColorLabel}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {colorSiblings.map((sib) => {
                  const isCurrent = sib.id === product.id;
                  const lbl = (sib.colorName || sib.variants[0]?.color || "STANDART").toUpperCase();
                  return (
                    <button
                      key={sib.id}
                      type="button"
                      onClick={() => setQuickViewProductId(sib.id)}
                      className={`p-1 rounded-xl border-2 flex flex-col items-center gap-1 w-16 transition cursor-pointer ${
                        isCurrent
                          ? "border-[#111111] bg-[#F6F6F6]"
                          : "border-[#E5E7EB] hover:border-[#111111]/40"
                      }`}
                    >
                      <div className="relative w-12 h-14 rounded-lg overflow-hidden bg-slate-100">
                        <Image
                          src={sib.images[0] || "/products/prod-01.jpg"}
                          alt={lbl}
                          fill
                          sizes="48px"
                          className="object-cover"
                        />
                      </div>
                      <span className="text-[9.5px] font-bold text-[#111111] truncate w-full text-center">
                        {lbl}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Beden Seçimi */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="text-xs font-bold text-[#111111]">
                  Beden Seçin{" "}
                  <span className="text-[#71717A] font-normal">
                    ({activeVariant?.color} · Stokta {activeVariant?.stock ?? 0} adet)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSizeGuide((v) => !v)}
                  className="text-xs font-semibold text-[#111111] underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Ruler className="w-3.5 h-3.5" /> Beden Tablosu
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((v) => {
                  const selected = activeVariant?.id === v.id;
                  const out = v.stock <= 0;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      disabled={out}
                      onClick={() => setSelectedVariantId(v.id)}
                      className={`min-w-[48px] h-11 px-3.5 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                        out
                          ? "bg-slate-100 text-slate-400 border-slate-200 line-through cursor-not-allowed"
                          : selected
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
                <div className="mt-3 p-3 rounded-xl bg-[#F6F6F6] border border-[#E5E7EB] text-[11px] text-[#52525B]">
                  <strong className="text-[#111111] block mb-1">Standart Kadın Giyim Ölçüleri</strong>
                  XS (34) · S (36) · M (38) · L (40) · XL (42) · XXL (44) — Kalıp: {product.fitInfo}
                </div>
              )}
            </div>

            {/* Ana Sepete Ekle Butonu */}
            <button
              type="button"
              disabled={!activeVariant || activeVariant.stock <= 0}
              onClick={handleAdd}
              className="w-full h-13 py-3.5 rounded-2xl bg-[#111111] hover:bg-[#222222] disabled:bg-slate-300 text-white text-sm font-extrabold tracking-wide transition cursor-pointer shadow-md"
            >
              {activeVariant && activeVariant.stock > 0
                ? `SEPETE EKLE · ${activeVariant.size}`
                : "STOKTA TÜKENDİ"}
            </button>

            {/* Kumaş / Kalıp / Açıklama / Güven İkonları */}
            <div className="space-y-2 text-xs text-[#52525B] pt-1">
              <div>
                <strong className="text-[#111111]">Kumaş:</strong> {product.fabric}
              </div>
              <div>
                <strong className="text-[#111111]">Kalıp:</strong> {product.fitInfo}
              </div>
              {product.description && (
                <p className="leading-relaxed pt-1">{product.description}</p>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#E5E7EB] text-[11px] font-semibold text-[#111111]">
              <div className="flex items-center gap-1.5">
                <Truck className="w-4 h-4 text-[#15803D] shrink-0" />
                <span>Şeffaf Kargo</span>
              </div>
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#15803D] shrink-0" />
                <span>Kapıda Ödeme</span>
              </div>
              <div className="flex items-center gap-1.5">
                <RotateCcw className="w-4 h-4 text-[#15803D] shrink-0" />
                <span>14 Gün İade</span>
              </div>
            </div>
          </div>
        </div>

        {/* Alt Bölüm: Benzer Ürünler & İndirimli Fırsatlar */}
        {relatedProducts.length > 0 && (
          <section className="pt-8 border-t border-[#E5E7EB] space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg sm:text-xl font-extrabold text-[#111111]">
                  Benzer Ürünler
                </h2>
                <p className="text-xs text-[#71717A]">
                  {pricing.campaignActive
                    ? "İndirimlerin açık! Bu ürünlerde de anında indirimli fiyat geçerli."
                    : "İncelediğin ürüne benzer diğer fırsat ürünleri."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCloseToList(true)}
                className="text-xs font-bold text-[#111111] underline cursor-pointer"
              >
                Tüm Ürünleri Gör
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
              {relatedProducts.map((rel) => {
                const relPrev = computeProtectedUnitDiscount(rel, campaign);
                const firstAvail = rel.variants.find((v) => v.stock > 0);
                return (
                  <div
                    key={rel.id}
                    className="rounded-2xl border border-[#E5E7EB] bg-white overflow-hidden flex flex-col justify-between group"
                  >
                    <button
                      type="button"
                      onClick={() => setQuickViewProductId(rel.id)}
                      className="text-left cursor-pointer"
                    >
                      <div className="relative aspect-[3/4] w-full bg-[#F6F6F6] overflow-hidden">
                        <Image
                          src={rel.images[0] || "/products/prod-01.jpg"}
                          alt={rel.title}
                          fill
                          sizes="(max-width: 768px) 50vw, 25vw"
                          className="object-cover group-hover:scale-105 transition duration-300"
                        />
                        {relPrev.discountAllowed && (
                          <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-[#15803D] text-white text-[10px] font-extrabold">
                            %{relPrev.effectiveDiscountPct} İNDİRİM
                          </span>
                        )}
                      </div>
                      <div className="p-3 space-y-1">
                        <div className="text-[10px] font-bold text-[#71717A] uppercase">
                          {rel.categoryLabel}
                        </div>
                        <div className="text-xs font-bold text-[#111111] line-clamp-2 min-h-[32px]">
                          {rel.title}
                        </div>
                        <div className="flex items-baseline gap-1.5 tabular-nums">
                          {pricing.campaignActive && relPrev.discountAllowed ? (
                            <>
                              <span className="text-[11px] text-[#71717A] line-through">
                                {formatTRY(relPrev.regularPriceKurus)}
                              </span>
                              <span className="text-sm font-extrabold text-[#15803D]">
                                {formatTRY(relPrev.discountedUnitPriceKurus)}
                              </span>
                            </>
                          ) : (
                            <span className="text-sm font-extrabold text-[#111111]">
                              {formatTRY(relPrev.regularPriceKurus)}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                    {firstAvail && (
                      <div className="px-3 pb-3">
                        <button
                          type="button"
                          onClick={() => {
                            const res = addToCart(rel, firstAvail.id, products);
                            if (res.ok) {
                              handleCloseToList(true);
                              onToast(`${rel.title} (${firstAvail.size}) sepete eklendi.`);
                            }
                          }}
                          className="w-full h-9 rounded-xl bg-[#111111] hover:bg-[#222222] text-white text-[11px] font-extrabold cursor-pointer"
                        >
                          SEPETE EKLE · {firstAvail.size}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
