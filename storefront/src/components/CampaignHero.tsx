"use client";

import React, { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowDown,
  Check,
  Lock,
  LockOpen,
  MousePointerClick,
  Pause,
  Play,
  ShoppingBag,
  Sparkles,
} from "lucide-react";
import Image from "next/image";
import {
  DEFAULT_CAMPAIGN_CONFIG,
  calculateCartPricing,
  computeProtectedUnitDiscount,
  getRealMaxDiscountPercentage,
} from "@/lib/campaign-engine";
import { MOCK_PRODUCTS } from "@/data/products";
import { formatTRY } from "@/lib/format";
import { hydrateCartItems, useShopStore } from "@/store/useShopStore";

interface DemoCardItem {
  id: string;
  name: string;
  img: string;
  regular: number;
  discounted: number;
  discountPct: number;
  isStarter: boolean;
}

/**
 * Sayfadaki gerçek ürünlerden (MOCK_PRODUCTS) 3 farklı kategorideki
 * stokta bulunan ürünü seçerek örnek sepet animasyonu verisini üretir.
 */
function buildRealDemoCards(): {
  cards: DemoCardItem[];
  regularTotal: number;
  finalTotal: number;
  savingsTotal: number;
} {
  const inStock = MOCK_PRODUCTS.filter(
    (p) => p.images && p.images.length > 0 && p.variants.some((v) => v.stock > 0)
  );

  const starter =
    inStock.find(
      (p) =>
        p.canUnlockCampaign &&
        p.regularPriceKurus >= 120000 &&
        p.campaignDiscountPercentage >= 50
    ) ||
    inStock.find(
      (p) =>
        p.canUnlockCampaign &&
        p.regularPriceKurus >= DEFAULT_CAMPAIGN_CONFIG.minUnlockPriceKurus
    ) ||
    inStock[0];

  const second =
    inStock.find(
      (p) =>
        p.id !== starter.id &&
        p.categoryLabel !== starter.categoryLabel &&
        p.canReceiveDiscount &&
        p.campaignDiscountPercentage >= 50 &&
        p.regularPriceKurus <= starter.regularPriceKurus
    ) ||
    inStock.find((p) => p.id !== starter.id && p.canReceiveDiscount) ||
    inStock[1] ||
    starter;

  const third =
    inStock.find(
      (p) =>
        p.id !== starter.id &&
        p.id !== second.id &&
        p.categoryLabel !== starter.categoryLabel &&
        p.categoryLabel !== second.categoryLabel &&
        p.canReceiveDiscount &&
        p.campaignDiscountPercentage >= 50 &&
        p.regularPriceKurus <= starter.regularPriceKurus
    ) ||
    inStock.find(
      (p) => p.id !== starter.id && p.id !== second.id && p.canReceiveDiscount
    ) ||
    inStock[2] ||
    second;

  const chosen = [starter, second, third];
  const cards: DemoCardItem[] = chosen.map((p, idx) => {
    const preview = computeProtectedUnitDiscount(p, DEFAULT_CAMPAIGN_CONFIG);
    const isStarter = idx === 0;
    return {
      id: p.id,
      name: p.title,
      img: p.images[0],
      regular: preview.regularPriceKurus,
      discounted: isStarter
        ? preview.regularPriceKurus
        : preview.discountedUnitPriceKurus,
      discountPct: preview.effectiveDiscountPct,
      isStarter,
    };
  });

  const regularTotal = cards.reduce((acc, c) => acc + c.regular, 0);
  const finalTotal = cards.reduce(
    (acc, c) => acc + (c.isStarter ? c.regular : c.discounted),
    0
  );
  const savingsTotal = Math.max(0, regularTotal - finalTotal);

  return { cards, regularTotal, finalTotal, savingsTotal };
}

const REAL_DEMO = buildRealDemoCards();

/**
 * 6 saniyelik (0-6000ms) interaktif örnek kampanya animasyonu:
 * - Gerçek müşteri sepetine dokunmaz, gerçek event üretmez ("Örnek Sepet" etiketlidir)
 * - Reduced motion & sayfa görünürlüğü (visibilitychange) desteklidir
 * - Gerçek ürün görselleri ve gerçek fiyatlarla çalışır
 */
function InteractiveCampaignDemo() {
  const prefersReduced = useReducedMotion();
  const setQuickViewProductId = useShopStore((s) => s.setQuickViewProductId);
  const [paused, setPaused] = useState(false);
  const [phase, setPhase] = useState<0 | 1 | 2 | 3 | 4>(prefersReduced ? 4 : 0);

  // 0: 0.0-1.0s (giriş, kilitli)
  // 1: 1.0-2.0s (imleç 1. ürüne tıklar, örnek sepet=1)
  // 2: 2.0-3.0s (kilitler açılır, İNDİRİMLER AÇILDI!)
  // 3: 3.0-4.5s (2. ve 3. ürün fiyatları düşer: 1.200->600, 800->400)
  // 4: 4.5-6.0s (toplam kazanç: 3.200 -> 2.200, 1.000 TL KAZANDIN! + konfeti)

  useEffect(() => {
    if (prefersReduced || paused) return;

    let timers: ReturnType<typeof setTimeout>[] = [];
    let isVisible = typeof document !== "undefined" ? !document.hidden : true;

    const runCycle = () => {
      if (!isVisible) return;
      setPhase(0);
      timers = [
        setTimeout(() => setPhase(1), 1000),
        setTimeout(() => setPhase(2), 2000),
        setTimeout(() => setPhase(3), 3000),
        setTimeout(() => setPhase(4), 4500),
        setTimeout(() => runCycle(), 6400),
      ];
    };

    const onVisibility = () => {
      isVisible = !document.hidden;
      timers.forEach(clearTimeout);
      if (isVisible) runCycle();
    };

    runCycle();
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      timers.forEach(clearTimeout);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [prefersReduced, paused]);

  const demoCards = REAL_DEMO.cards;
  const starterCard = demoCards[0];

  const unlocked = phase >= 2;
  const pricesDropped = phase >= 3;
  const showTotal = phase >= 4;

  return (
    <div className="bg-[#F6F6F6] border border-[#E5E7EB] rounded-2xl p-3 sm:p-4 relative overflow-hidden">
      {/* Üst Bar: Örnek Sepet Etiketi + Durdur/Oynat */}
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-[#E5E7EB] text-[10px] font-bold text-[#71717A] uppercase tracking-wider">
            Örnek Sepet Simülasyonu
          </span>
          {unlocked && (
            <motion.span
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#15803D] text-white text-[10px] font-extrabold tracking-wide"
            >
              <LockOpen className="w-3 h-3" />
              İNDİRİMLER AÇILDI!
            </motion.span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#111111] text-white text-[10px] font-bold">
            <ShoppingBag className="w-3 h-3" />
            <span>{phase >= 4 ? 3 : phase >= 1 ? 1 : 0}</span>
          </div>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? "Animasyonu Oynat" : "Animasyonu Durdur"}
            className="w-6 h-6 rounded-full bg-white border border-[#E5E7EB] flex items-center justify-center text-[#111111] hover:bg-neutral-100 transition"
          >
            {paused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
          </button>
        </div>
      </div>

      {/* 3 Ürün Kartı Yan Yana (Sabit yükseklik — CLS = 0) */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {demoCards.map((card) => {
          const isLockedCard = !card.isStarter && !unlocked;
          const isDroppedCard = !card.isStarter && pricesDropped;
          const isClickedFirst = card.isStarter && phase >= 1;

          return (
            <motion.div
              key={card.id}
              onClick={() => setQuickViewProductId(card.id)}
              initial={{ opacity: 0.9, y: 4 }}
              animate={{
                opacity: 1,
                y: 0,
                scale: isClickedFirst && phase === 1 ? 0.97 : 1,
              }}
              transition={{ duration: 0.35 }}
              className={`bg-white rounded-xl border overflow-hidden flex flex-col transition-colors duration-300 cursor-pointer ${
                isClickedFirst
                  ? "border-[#111111] ring-1 ring-[#111111]"
                  : isDroppedCard
                    ? "border-[#15803D] ring-1 ring-[#15803D]/30"
                    : "border-[#E5E7EB]"
              }`}
            >
              <div className="relative aspect-[3/4] bg-[#F6F6F6] overflow-hidden">
                <Image
                  src={card.img}
                  alt={card.name}
                  fill
                  sizes="(max-width: 640px) 30vw, 180px"
                  priority
                  className="object-cover"
                />

                {/* Sol Üst Durum Rozeti */}
                <div className="absolute top-1.5 left-1.5 z-10">
                  {card.isStarter ? (
                    <span
                      className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-extrabold ${
                        isClickedFirst
                          ? "bg-[#15803D] text-white"
                          : "bg-[#111111]/90 text-white"
                      }`}
                    >
                      {isClickedFirst ? <Check className="w-2.5 h-2.5" /> : null}
                      {isClickedFirst ? "SEPETTE" : "1. ÜRÜN"}
                    </span>
                  ) : isLockedCard ? (
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#B45309] text-white text-[9px] font-extrabold">
                      <Lock className="w-2.5 h-2.5" />
                      KİLİTLİ
                    </span>
                  ) : (
                    <motion.span
                      initial={{ scale: 0.7 }}
                      animate={{ scale: 1 }}
                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#15803D] text-white text-[9px] font-extrabold"
                    >
                      <LockOpen className="w-2.5 h-2.5" />
                      -%{card.discountPct}
                    </motion.span>
                  )}
                </div>

                {/* 1. Üründe İmleç Efekti */}
                {card.isStarter && phase === 1 && (
                  <motion.div
                    initial={{ opacity: 0, x: 18, y: 18 }}
                    animate={{ opacity: 1, x: 0, y: 0 }}
                    className="absolute bottom-2 right-2 z-20 w-7 h-7 rounded-full bg-[#111111] text-white shadow-lg flex items-center justify-center"
                  >
                    <MousePointerClick className="w-3.5 h-3.5" />
                  </motion.div>
                )}
              </div>

              {/* Kart Altı: İsim + Fiyat Değişimi */}
              <div className="p-2 flex flex-col justify-between flex-1">
                <div className="text-[10.5px] sm:text-xs font-bold text-[#111111] truncate">
                  {card.name}
                </div>

                <div className="mt-1 min-h-[30px] flex flex-col justify-center">
                  {card.isStarter ? (
                    <>
                      <span className="text-xs sm:text-sm font-extrabold text-[#111111] tabular-nums">
                        {formatTRY(card.regular)}
                      </span>
                      <span className="text-[9px] font-semibold text-[#71717A]">
                        {isClickedFirst ? "İndirimleri açtı ✓" : "Normal fiyat"}
                      </span>
                    </>
                  ) : isDroppedCard ? (
                    <>
                      <span className="text-[10px] text-[#71717A] line-through tabular-nums leading-none">
                        {formatTRY(card.regular)}
                      </span>
                      <motion.span
                        initial={{ scale: 0.85, opacity: 0.5 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className="text-xs sm:text-sm font-extrabold text-[#15803D] tabular-nums leading-tight"
                      >
                        {formatTRY(card.discounted)}
                      </motion.span>
                    </>
                  ) : (
                    <>
                      <span className="text-xs sm:text-sm font-extrabold text-[#111111] tabular-nums leading-tight">
                        {formatTRY(card.regular)}
                      </span>
                      <span className="text-[9px] font-bold text-[#B45309] leading-none">
                        Açılınca {formatTRY(card.discounted)}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Alt Örnek Kazanç Şeridi (Sabit yükseklik — CLS = 0) */}
      <div className="mt-2.5 min-h-[44px] rounded-xl bg-white border border-[#E5E7EB] px-3 py-2 flex items-center justify-between gap-2">
        {showTotal ? (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full flex items-center justify-between gap-2"
          >
            <div className="text-[11px] sm:text-xs text-[#71717A]">
              <span className="line-through mr-1.5 tabular-nums">
                {formatTRY(REAL_DEMO.regularTotal)}
              </span>
              <strong className="text-[#111111] text-xs sm:text-sm tabular-nums">
                {formatTRY(REAL_DEMO.finalTotal)}
              </strong>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#15803D] text-white text-[11px] font-extrabold tabular-nums">
              <Sparkles className="w-3 h-3" />
              {formatTRY(REAL_DEMO.savingsTotal)} KAZANDIN!
            </span>
          </motion.div>
        ) : (
          <div className="w-full flex items-center justify-between text-[11px] text-[#71717A]">
            <span className="truncate pr-2">
              {phase === 0 && "1. uygun ürünü sepete ekle..."}
              {phase === 1 &&
                `${starterCard.name} (${formatTRY(starterCard.regular)}) örnek sepete eklendi`}
              {phase === 2 && "Tüm fırsat ürünlerinin indirim kilidi açılıyor!"}
              {phase === 3 && "2. ve 3. ürün anında indirimli fiyata düştü!"}
            </span>
            <span className="font-bold text-[#111111] tabular-nums">
              {phase < 2 ? "Kilitli" : "Açık ✓"}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

export function CampaignHero() {
  const cart = useShopStore((s) => s.cart);
  const setCategory = useShopStore((s) => s.setCategory);
  const setCartDrawerOpen = useShopStore((s) => s.setCartDrawerOpen);

  const [activeBgSlide, setActiveBgSlide] = useState(0);
  const [bgPaused, setBgPaused] = useState(false);

  const heroBgSlides = [
    {
      id: "01",
      tag: "SON BEDENLER • SINIRLI STOK",
      img: REAL_DEMO.cards[0]?.img || "/products/prod-01.jpg",
    },
    {
      id: "02",
      tag: "1 ÜRÜN AL • DİĞER TÜM ÜRÜNLER YARI FİYATINA",
      img: REAL_DEMO.cards[2]?.img || "/products/prod-03.jpg",
    },
    {
      id: "03",
      tag: "ŞEFFAF KARGO • KAPIDA ÖDEME",
      img: REAL_DEMO.cards[1]?.img || "/products/prod-05.jpg",
    },
  ];

  useEffect(() => {
    if (bgPaused) return;
    const t = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      setActiveBgSlide((s) => (s + 1) % 3);
    }, 5500);
    return () => clearInterval(t);
  }, [bgPaused]);

  const pricing = calculateCartPricing(
    hydrateCartItems(cart, MOCK_PRODUCTS),
    DEFAULT_CAMPAIGN_CONFIG
  );

  // Gerçek stoktan dinamik maksimum indirim oranı (Bölüm 7)
  const maxDiscountPct = getRealMaxDiscountPercentage(
    MOCK_PRODUCTS,
    DEFAULT_CAMPAIGN_CONFIG
  );
  void maxDiscountPct;

  const scrollToUnlockers = () => {
    setCategory("unlockers");
    document.getElementById("catalog-section")?.scrollIntoView({ behavior: "smooth" });
  };

  const scrollToDiscounted = () => {
    setCategory("all");
    document.getElementById("catalog-section")?.scrollIntoView({ behavior: "smooth" });
  };

  // BÖLÜM 9: KAMPANYA AKTİF OLDUKTAN SONRA ANA EKRAN
  if (pricing.campaignActive) {
    const hasEarnedDiscount = pricing.totalSavingsKurus > 0;
    return (
      <section className="bg-[#F0FDF4] border-b border-emerald-200">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 py-5 sm:py-7">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#15803D] text-white text-[11px] font-extrabold tracking-wider uppercase">
                <LockOpen className="w-3.5 h-3.5" />
                KAMPANYA AKTİF
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111111] leading-tight">
                TEBRİKLER! İNDİRİMLERİN AÇILDI!
              </h1>
              <p className="text-xs sm:text-sm text-[#15803D] font-medium max-w-xl">
                {hasEarnedDiscount
                  ? "Artık fırsat ürünlerini indirimli fiyatlarla sepetine ekleyebilirsin. Adet sınırı yok!"
                  : "İndirimlerin hazır! Şimdi avantajlı ürünleri keşfet ve anında indirimli fiyatlarla ekle."}
              </p>
            </div>

            {/* Gerçek Sepet Özeti */}
            <div className="bg-white rounded-2xl border border-emerald-200 p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 shrink-0">
              <div>
                <div className="text-[10.5px] font-semibold text-[#71717A]">Sepetteki Ürün</div>
                <div className="text-base sm:text-lg font-extrabold text-[#111111] tabular-nums">
                  {pricing.totalQuantity} Adet
                </div>
              </div>
              <div>
                <div className="text-[10.5px] font-semibold text-[#71717A]">Normal Toplam</div>
                <div className="text-base sm:text-lg font-bold text-[#71717A] line-through tabular-nums">
                  {formatTRY(pricing.regularSubtotalKurus)}
                </div>
              </div>
              <div>
                <div className="text-[10.5px] font-semibold text-[#71717A]">Ödeyeceğin Tutar</div>
                <div className="text-base sm:text-lg font-extrabold text-[#111111] tabular-nums">
                  {formatTRY(pricing.finalSubtotalKurus)}
                </div>
              </div>
              <div>
                <div className="text-[10.5px] font-semibold text-[#15803D]">Toplam Kazancın</div>
                <div className="text-base sm:text-lg font-extrabold text-[#15803D] tabular-nums">
                  {hasEarnedDiscount ? formatTRY(pricing.totalSavingsKurus) : "Hazır"}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={scrollToDiscounted}
              className="h-11 px-5 rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white text-xs sm:text-sm font-extrabold tracking-wide inline-flex items-center gap-2 transition"
            >
              <span>İNDİRİMLİ ÜRÜNLERİ KEŞFET</span>
              <ArrowDown className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setCartDrawerOpen(true)}
              className="h-11 px-5 rounded-xl bg-white hover:bg-[#F6F6F6] text-[#111111] border border-[#E5E7EB] text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Sepetimi Gör ({pricing.totalQuantity})</span>
            </button>
          </div>
        </div>
      </section>
    );
  }

  // BÖLÜM 7 & 8: KAMPANYA KİLİTLİ — 1. GÖRSEL SİNEMATİK BANNER + 2. GÖRSEL ANLATIM & ANİMASYON
  const currentBg = heroBgSlides[activeBgSlide % heroBgSlides.length];

  return (
    <section id="top" className="bg-white py-3 sm:py-5">
      <div className="max-w-7xl mx-auto px-3 sm:px-6">
        <div className="relative rounded-3xl overflow-hidden bg-neutral-900 text-white shadow-xl border border-neutral-800">
          {/* Sinematik Arka Plan Moda Görseli + Koyu Cam Overlay */}
          <div className="absolute inset-0 pointer-events-none">
            <Image
              src={currentBg.img}
              alt="MODASKOP Kampanya Banner"
              fill
              priority
              sizes="100vw"
              className="object-cover object-center opacity-35 scale-105 transition-all duration-700"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-neutral-950/92 via-neutral-900/82 to-neutral-900/75" />
          </div>

          <div className="relative z-10 p-4 sm:p-6 lg:p-7 space-y-4">
            {/* Üst Banner Kontrol Satırı (1. Görsel birebir: sol etiket + sağ 01/02/03 + Duraklat) */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[10.5px] font-extrabold tracking-wider uppercase text-white/90">
                {currentBg.tag}
              </span>
              <div className="flex items-center gap-1.5">
                {heroBgSlides.map((sl, i) => (
                  <button
                    key={sl.id}
                    type="button"
                    onClick={() => setActiveBgSlide(i)}
                    className={`h-7 px-2.5 rounded-full text-[10.5px] font-extrabold transition cursor-pointer ${
                      activeBgSlide === i
                        ? "bg-white text-[#111111]"
                        : "bg-black/40 text-white/80 hover:bg-black/60 border border-white/15"
                    }`}
                  >
                    {sl.id} ▸
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setBgPaused((p) => !p)}
                  className="h-7 px-3 rounded-full bg-black/40 hover:bg-black/60 border border-white/15 text-[10.5px] font-bold text-white inline-flex items-center gap-1 cursor-pointer"
                >
                  {bgPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                  {bgPaused ? "Oynat" : "Duraklat"}
                </button>
              </div>
            </div>

            {/* Ana 2 Kolon: Sol (2. Görsel Anlatım) + Sağ (İlk Ürünü Ekleyip İndirim Açan Animasyon) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-7 items-center">
              {/* Sol Kolon */}
              <div className="lg:col-span-6 space-y-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-500/90 text-white text-[10.5px] font-extrabold tracking-wide uppercase">
                    ✨ BİRİNİ SEÇ, İNDİRİMLERİ AÇ
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-white/90 text-[10.5px] font-bold">
                    📦 Şeffaf Kargo
                  </span>
                </div>

                <h1 className="font-heading text-[30px] sm:text-4xl lg:text-[44px] font-black tracking-tight text-white leading-[1.06] uppercase">
                  <motion.span
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.45 }}
                    className="block"
                  >
                    1 ÜRÜN AL
                  </motion.span>
                  <motion.span
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.55, delay: 0.1 }}
                    className="block text-white/95 text-[24px] sm:text-3xl lg:text-[34px] font-extrabold mt-1"
                  >
                    DİĞER TÜM ÜRÜNLER
                  </motion.span>
                  <motion.span
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: [1, 1.03, 1] }}
                    transition={{
                      opacity: { duration: 0.4, delay: 0.2 },
                      scale: { duration: 2.6, repeat: Infinity, ease: "easeInOut" },
                    }}
                    className="inline-block hero-headline-shimmer text-[32px] sm:text-[42px] lg:text-[48px] font-black tracking-tight mt-0.5 origin-left"
                  >
                    YARI FİYATINA!
                  </motion.span>
                </h1>

                <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
                  <strong className="text-white">Adet sınırı yok!</strong> 1.000 TL ve üzeri
                  kampanyaya uygun ilk ürününü sepetine ekle, diğer tüm fırsat ürünlerinde
                  indirim kilidini anında aç.
                </p>

                {/* Koyu Cam Özet Kutusu (1. Görsel stili) */}
                <div className="rounded-2xl bg-black/35 border border-white/15 p-3.5 sm:p-4 space-y-3 backdrop-blur-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[10px] font-bold text-white/60 uppercase tracking-wider">
                        AKTİF DİNAMİK KAMPANYA
                      </div>
                      <div className="text-xs sm:text-sm font-extrabold text-white mt-0.5">
                        1.000 TL+ İlk Ürün · Kalan Tüm Ürünlerde İndirim
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[10px] text-white/60">ÖRNEK SEPET</div>
                      <div className="text-lg sm:text-xl font-black text-emerald-400 tabular-nums">
                        {formatTRY(REAL_DEMO.finalTotal)}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="line-through text-white/50 tabular-nums">
                        {formatTRY(REAL_DEMO.regularTotal)}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-emerald-500/25 border border-emerald-400/40 text-emerald-300 text-[10.5px] font-extrabold">
                        {formatTRY(REAL_DEMO.savingsTotal)} Net Kazanç
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={scrollToUnlockers}
                      className="h-10 px-5 rounded-xl bg-white hover:bg-neutral-100 text-[#111111] text-xs font-extrabold tracking-wide inline-flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <LockOpen className="w-3.5 h-3.5 text-[#15803D]" />
                      <span>İLK ÜRÜNÜNÜ SEÇ · İNDİRİMLERİ AÇ</span>
                    </button>
                  </div>
                </div>

                {/* 3 Adımlı Alt Kutular (1. Görsel stili) */}
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { step: "ADIM 01", title: "İlk Ürünü Seç" },
                    { step: "ADIM 02", title: "İndirimler Açılsın" },
                    { step: "ADIM 03", title: "Sınırsız Ekle" },
                  ].map((s) => (
                    <div
                      key={s.step}
                      className="rounded-xl bg-white/10 border border-white/15 px-3 py-2"
                    >
                      <div className="text-[9.5px] font-bold text-white/60">{s.step}</div>
                      <div className="text-[11px] sm:text-xs font-extrabold text-white mt-0.5">
                        {s.title}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Sağ Kolon: İlk Ürünü Ekleyip Diğerlerinde İndirim Açan 6 sn Animasyon */}
              <div className="lg:col-span-6 text-[#111111]">
                <InteractiveCampaignDemo />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
