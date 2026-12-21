"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Heart, Lock, LockOpen, Check, Eye } from "lucide-react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import {
  CartInputItem,
  DEFAULT_CAMPAIGN_CONFIG,
  StoreProduct,
  computeProtectedUnitDiscount,
  simulateAddToCart,
} from "@/lib/campaign-engine";
import { formatTRY } from "@/lib/format";
import { useShopStore } from "@/store/useShopStore";
import { MOCK_PRODUCTS } from "@/data/products";

interface ProductCardProps {
  product: StoreProduct;
  campaignActive: boolean;
  cartItems: CartInputItem[];
  priority?: boolean;
  onToast: (msg: string) => void;
}

export function ProductCard({
  product,
  campaignActive,
  cartItems,
  priority = false,
  onToast,
}: ProductCardProps) {
  const selectedSizesFilter = useShopStore((s) => s.selectedSizes);
  const favorites = useShopStore((s) => s.favorites);
  const toggleFavorite = useShopStore((s) => s.toggleFavorite);
  const addToCart = useShopStore((s) => s.addToCart);
  const setQuickViewProductId = useShopStore((s) => s.setQuickViewProductId);

  const inStockVariants = useMemo(
    () => product.variants.filter((v) => v.stock > 0),
    [product.variants]
  );

  // Eğer müşteri beden filtresi seçtiyse eşleşen ilk stoklu bedeni otomatik seç
  const defaultVariant = useMemo(() => {
    if (selectedSizesFilter.length > 0) {
      const matched = inStockVariants.find((v) =>
        selectedSizesFilter.includes(v.size)
      );
      if (matched) return matched;
    }
    return inStockVariants[0] || product.variants[0];
  }, [inStockVariants, product.variants, selectedSizesFilter]);

  const [selectedVariantId, setSelectedVariantId] = useState<string>(
    defaultVariant?.id || ""
  );
  const [imgIdx, setImgIdx] = useState(0);
  const [bandIdx, setBandIdx] = useState(0);
  const [isCardHovered, setIsCardHovered] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const touchStartX = useRef(0);

  // Resim altı kampanya bandı otomatik döngüsü
  useEffect(() => {
    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      setBandIdx((prev) => (prev + 1) % 4);
    }, 3000);
    return () => clearInterval(timer);
  }, []);

  // Ürün kartı 1. / 2. / 3. görsel otomatik yumuşak kayma (giyimfirsatlari.com stili)
  useEffect(() => {
    if (product.images.length <= 1 || isCardHovered) return;
    const hash = product.id
      .split("")
      .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const staggerMs = (hash % 5) * 450;
    let intervalId: ReturnType<typeof setInterval> | null = null;

    const startTimer = setTimeout(() => {
      intervalId = setInterval(() => {
        if (typeof document !== "undefined" && document.hidden) return;
        setImgIdx((prev) => (prev + 1) % product.images.length);
      }, 3600);
    }, staggerMs);

    return () => {
      clearTimeout(startTimer);
      if (intervalId) clearInterval(intervalId);
    };
  }, [product.id, product.images.length, isCardHovered]);

  const activeVariant =
    product.variants.find((v) => v.id === selectedVariantId) || defaultVariant;
  const isOutOfStock = !activeVariant || activeVariant.stock <= 0;
  const isFavorite = favorites.includes(product.id);

  const preview = useMemo(
    () => computeProtectedUnitDiscount(product, DEFAULT_CAMPAIGN_CONFIG),
    [product]
  );

  const impact = useMemo(
    () => simulateAddToCart(cartItems, product, DEFAULT_CAMPAIGN_CONFIG),
    [cartItems, product]
  );

  // Seçili varyantın gerçek satılabilir stok miktarı (Bölüm 17)
  const stockBadge = useMemo(() => {
    if (!activeVariant || activeVariant.stock <= 0) {
      return { text: "TÜKENDİ", cls: "bg-[#111111]/80 text-white" };
    }
    if (activeVariant.stock === 1) {
      return { text: "SON 1 ADET", cls: "bg-[#E11D48] text-white" };
    }
    if (activeVariant.stock === 2) {
      return { text: "SON 2 ADET", cls: "bg-[#E11D48]/90 text-white" };
    }
    if (activeVariant.stock === 3) {
      return { text: "SON 3 ADET", cls: "bg-[#B45309] text-white" };
    }
    return null;
  }, [activeVariant]);

  const handleAdd = () => {
    if (!activeVariant || activeVariant.stock <= 0) return;
    const res = addToCart(product, activeVariant.id, MOCK_PRODUCTS);
    if (!res.ok) {
      onToast(res.error || "Stok yetersiz.");
      return;
    }
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1100);
    if (!res.unlockedNow) {
      onToast(`${product.title} (${activeVariant.size}) sepete eklendi.`);
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (product.images.length <= 1) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    if (Math.abs(dx) > 35) {
      setImgIdx((prev) =>
        dx < 0
          ? (prev + 1) % product.images.length
          : (prev - 1 + product.images.length) % product.images.length
      );
    }
  };

  const savingsKurus = Math.max(
    0,
    preview.regularPriceKurus - preview.discountedUnitPriceKurus
  );

  return (
    <article className="group bg-white border border-[#E5E7EB] rounded-2xl overflow-hidden flex flex-col justify-between transition hover:border-neutral-300">
      <div>
        {/* 3:4 Görsel Alanı (Otomatik & Parmakla Kaydırılabilir) */}
        <div
          className="relative aspect-[3/4] bg-[#F6F6F6] overflow-hidden select-none touch-pan-y"
          onMouseEnter={() => setIsCardHovered(true)}
          onMouseLeave={() => setIsCardHovered(false)}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <div
            className="flex w-full h-full transition-transform duration-500 ease-out"
            style={{ transform: `translateX(-${imgIdx * 100}%)` }}
          >
            {product.images.map((src, idx) => (
              <div
                key={src + idx}
                className="relative w-full h-full min-w-full shrink-0 cursor-pointer"
                onClick={() => setQuickViewProductId(product.id)}
              >
                <Image
                  src={src}
                  alt={`${product.title} - ${idx + 1}`}
                  fill
                  sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                  priority={priority && idx === 0}
                  className="object-cover group-hover:scale-[1.03] transition-transform duration-500"
                />
              </div>
            ))}
          </div>

          {/* Sol Üst Etiketler */}
          <div className="absolute top-2 left-2 z-10 flex flex-col items-start gap-1 pointer-events-none">
            {preview.canUnlock && !campaignActive && (
              <span className="px-2 py-0.5 rounded-md bg-[#111111] text-white text-[9.5px] font-extrabold tracking-wide uppercase">
                İNDİRİMLERİ AÇAR
              </span>
            )}
            {campaignActive && preview.discountAllowed && (
              <span className="px-2 py-0.5 rounded-md bg-[#15803D] text-white text-[10px] font-extrabold tracking-wide">
                %{preview.effectiveDiscountPct} İNDİRİM
              </span>
            )}
            {stockBadge && (
              <span
                className={`px-2 py-0.5 rounded-md text-[9.5px] font-extrabold tracking-wide ${stockBadge.cls}`}
              >
                {stockBadge.text}
              </span>
            )}
          </div>

          {/* Sağ Üst: Favori + Hızlı İncele */}
          <div className="absolute top-2 right-2 z-10 flex flex-col gap-1.5">
            <button
              type="button"
              onClick={() => toggleFavorite(product.id)}
              aria-label="Favorilere Ekle"
              className="w-8 h-8 rounded-full bg-white/90 hover:bg-white border border-[#E5E7EB] flex items-center justify-center transition"
            >
              <Heart
                className={`w-4 h-4 ${
                  isFavorite ? "fill-[#E11D48] text-[#E11D48]" : "text-[#111111]"
                }`}
              />
            </button>
            <button
              type="button"
              onClick={() => setQuickViewProductId(product.id)}
              aria-label="Hızlı İncele"
              className="w-8 h-8 rounded-full bg-white/90 hover:bg-white border border-[#E5E7EB] flex items-center justify-center text-[#111111] transition"
            >
              <Eye className="w-4 h-4" />
            </button>
          </div>

          {/* Alt Görsel Noktaları */}
          {product.images.length > 1 && (
            <div className="absolute bottom-2 inset-x-0 flex items-center justify-center gap-1.5 z-10">
              {product.images.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setImgIdx(i);
                  }}
                  aria-label={`Görsel ${i + 1}`}
                  className={`h-1.5 rounded-full transition-all ${
                    i === imgIdx ? "w-4 bg-[#111111]" : "w-1.5 bg-white/80"
                  }`}
                />
              ))}
            </div>
          )}
        </div>

        {/* Resim Altı Dönen Renkli Kampanya & Sepet Fiyatı Bandı (Tüm Ürünlerde Tutarlı) */}
        {preview.discountAllowed && (() => {
          const discountedLabel = formatTRY(preview.discountedUnitPriceKurus);
          const slides = [
            {
              bg: "bg-[#15803D]",
              content: (
                <>
                  <span className="truncate">Sepette {discountedLabel}</span>
                  <span className="px-1.5 py-0.5 rounded bg-white text-[#111111] text-[9.5px] sm:text-[10px] font-black leading-none shrink-0 shadow-2xs">
                    -%{preview.effectiveDiscountPct}
                  </span>
                </>
              ),
            },
            {
              bg: "bg-[#111111]",
              content: (
                <span className="truncate">
                  2. üründe sepette {discountedLabel}!
                </span>
              ),
            },
            {
              bg: "bg-[#0284c7]",
              content: <span className="truncate">📦 Şeffaf Kargo • Kapıda Öde</span>,
            },
            {
              bg: "bg-[#E11D48]",
              content: <span className="truncate">⚡ Adet Sınırı Yok • Hızlı Kargo</span>,
            },
          ];
          const activeSlide = slides[bandIdx % slides.length];

          return (
            <div
              className={`relative w-full h-7 overflow-hidden transition-colors duration-500 ${activeSlide.bg}`}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={bandIdx}
                  initial={{ y: 12, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: -12, opacity: 0 }}
                  transition={{ duration: 0.3 }}
                  className="w-full h-full px-1.5 sm:px-2 flex items-center justify-center gap-1.5 text-[9.5px] sm:text-[11px] font-extrabold tracking-tight text-white whitespace-nowrap overflow-hidden tabular-nums"
                >
                  {activeSlide.content}
                </motion.div>
              </AnimatePresence>
            </div>
          );
        })()}

        {/* Kart İçerik */}
        <div className="p-2.5 sm:p-3.5 space-y-2">
          <div>
            <div className="text-[10px] font-semibold text-[#71717A] uppercase tracking-wider">
              {product.categoryLabel}
            </div>
            <h3
              onClick={() => setQuickViewProductId(product.id)}
              className="text-xs sm:text-[13.5px] font-bold text-[#111111] leading-snug line-clamp-2 min-h-[32px] sm:min-h-[36px] mt-0.5 cursor-pointer hover:underline"
            >
              {product.title}
            </h3>
          </div>

          {/* FİYAT HİYERARŞİSİ (Kilitli / Açık / Dinamik Fiyat Önizlemesi) */}
          <div className="min-h-[54px] flex flex-col justify-center">
            {!campaignActive ? (
              /* KAMPANYA KİLİTLİYKEN */
              <div className="space-y-1">
                <div className="text-sm sm:text-base font-extrabold text-[#111111] tabular-nums">
                  {formatTRY(preview.regularPriceKurus)}
                </div>
                {preview.discountAllowed && (
                  <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200/80 text-[#B45309] text-[10.5px] font-bold tabular-nums">
                    <Lock className="w-3 h-3 shrink-0" />
                    <span>Ek ürün fiyatı: {formatTRY(preview.discountedUnitPriceKurus)}</span>
                  </div>
                )}
              </div>
            ) : preview.discountAllowed ? (
              /* KAMPANYA AÇILDIĞINDA — TÜM ÜRÜNLERDE İNDİRİMLİ FİYAT GÖSTERİMİ */
              <motion.div
                key="unlocked-price"
                initial={{ opacity: 0.6, y: 3 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-0.5"
              >
                <div className="flex items-baseline gap-1.5 flex-wrap">
                  <span className="text-xs text-[#71717A] line-through tabular-nums">
                    {formatTRY(preview.regularPriceKurus)}
                  </span>
                  <span className="text-sm sm:text-base font-extrabold text-[#15803D] tabular-nums">
                    {formatTRY(preview.discountedUnitPriceKurus)}
                  </span>
                </div>
                <div className="inline-flex items-center gap-1 text-[10.5px] font-extrabold text-[#15803D] tabular-nums">
                  <LockOpen className="w-3 h-3" />
                  <span>{formatTRY(savingsKurus)} KAZANÇ</span>
                </div>
              </motion.div>
            ) : (
              <div className="text-sm sm:text-base font-extrabold text-[#111111] tabular-nums">
                {formatTRY(preview.regularPriceKurus)}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Beden Seçimi + Sepete Ekle */}
      <div className="px-2.5 sm:px-3.5 pb-3 space-y-2">
        <div className="flex items-center gap-1 flex-wrap">
          {product.variants.map((v) => {
            const disabled = v.stock <= 0;
            const selected = activeVariant?.id === v.id;
            return (
              <button
                key={v.id}
                type="button"
                disabled={disabled}
                onClick={() => setSelectedVariantId(v.id)}
                title={
                  disabled
                    ? `${v.size} — Tükendi`
                    : `${v.size} (${v.color}) — ${v.stock} adet`
                }
                className={`min-w-[30px] h-7 px-1.5 rounded-md text-[11px] font-bold border transition ${
                  disabled
                    ? "bg-[#F6F6F6] text-neutral-300 border-[#E5E7EB] line-through cursor-not-allowed"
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

        <button
          type="button"
          disabled={isOutOfStock}
          onClick={handleAdd}
          className={`w-full h-10 rounded-xl text-xs font-extrabold tracking-wide transition flex items-center justify-center gap-1.5 ${
            isOutOfStock
              ? "bg-[#F6F6F6] text-[#71717A] cursor-not-allowed"
              : justAdded
                ? "bg-[#15803D] text-white"
                : "bg-[#111111] hover:bg-neutral-800 text-white active:scale-[0.98]"
          }`}
        >
          {isOutOfStock ? (
            "TÜKENDİ"
          ) : justAdded ? (
            <>
              <Check className="w-4 h-4" />
              <span>EKLENDİ</span>
            </>
          ) : (
            "SEPETE EKLE"
          )}
        </button>
      </div>
    </article>
  );
}
