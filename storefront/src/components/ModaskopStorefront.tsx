"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  LockOpen,
  PackageCheck,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Truck,
} from "lucide-react";
import { Header } from "./Header";
import { CampaignHero } from "./CampaignHero";
import { SizeAndCategoryBar } from "./SizeAndCategoryBar";
import { ProductCard } from "./ProductCard";
import { QuickViewModal } from "./QuickViewModal";
import { UnlockCelebrationModal } from "./UnlockCelebrationModal";
import { StickyCartBar } from "./StickyCartBar";
import { CartDrawer } from "./CartDrawer";
import { CheckoutModal } from "./CheckoutModal";
import { ModaskopLogo } from "./BrandLogo";
import { FAQ_ITEMS, MOCK_PRODUCTS } from "@/data/products";
import {
  DEFAULT_CAMPAIGN_CONFIG,
  calculateCartPricing,
  computeProtectedUnitDiscount,
  type CampaignConfig,
  type StoreProduct,
} from "@/lib/campaign-engine";
import { sendVisitorHeartbeat, trackModaskopEvent } from "@/lib/analytics";
import { getCategoryPath, resolveCategoryFromSlug } from "@/lib/category-urls";
import { hydrateCartItems, useShopStore } from "@/store/useShopStore";

export function ModaskopStorefront({
  initialView = "catalog",
  initialProductId,
  initialCategory,
}: {
  initialView?: "catalog" | "cart" | "checkout" | "thank-you";
  initialProductId?: string;
  initialCategory?: string;
} = {}) {
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [liveProducts, setLiveProducts] = useState<StoreProduct[]>(MOCK_PRODUCTS);
  const [liveCampaign, setLiveCampaign] = useState<CampaignConfig>(DEFAULT_CAMPAIGN_CONFIG);
  const [liveStoreProfile, setLiveStoreProfile] = useState<{
    brandName?: string;
    logoUrl?: string;
    logoHeight?: number;
    topAnnouncement?: string;
  }>({});
  const [livePaymentMethods, setLivePaymentMethods] = useState({
    cod_cash: true,
    cod_card: true,
    paytr_online: true,
    bank_transfer: true,
  });
  const [liveCartUpsellIds, setLiveCartUpsellIds] = useState<string[]>([]);

  const setCartDrawerOpen = useShopStore((s) => s.setCartDrawerOpen);
  const setCheckoutOpen = useShopStore((s) => s.setCheckoutOpen);
  const setQuickViewProductId = useShopStore((s) => s.setQuickViewProductId);
  const setLastOrderNumber = useShopStore((s) => s.setLastOrderNumber);
  const setCategory = useShopStore((s) => s.setCategory);
  const cartDrawerOpen = useShopStore((s) => s.cartDrawerOpen);
  const checkoutOpen = useShopStore((s) => s.checkoutOpen);
  const quickViewProductId = useShopStore((s) => s.quickViewProductId);
  const lastOrderNumber = useShopStore((s) => s.lastOrderNumber);
  const selectedCategory = useShopStore((s) => s.selectedCategory);

  useEffect(() => {
    if (initialProductId) {
      setQuickViewProductId(initialProductId);
    } else if (initialCategory) {
      setCategory(initialCategory);
      const timer = setTimeout(() => {
        document.getElementById("catalog-section")?.scrollIntoView({ behavior: "smooth" });
      }, 120);
      return () => clearTimeout(timer);
    } else if (initialView === "cart") {
      setCartDrawerOpen(true);
    } else if (initialView === "checkout") {
      setCheckoutOpen(true);
    } else if (initialView === "thank-you") {
      const sp = new URLSearchParams(window.location.search);
      const ord = sp.get("order");
      if (ord) setLastOrderNumber(ord);
      setCheckoutOpen(true);
    } else if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      const qCat = sp.get("kategori");
      if (qCat) {
        const resolved = resolveCategoryFromSlug(qCat);
        if (resolved) {
          setCategory(resolved.key);
          const timer = setTimeout(() => {
            document.getElementById("catalog-section")?.scrollIntoView({ behavior: "smooth" });
          }, 120);
          return () => clearTimeout(timer);
        }
      }
    }
  }, [
    initialProductId,
    initialCategory,
    initialView,
    setCategory,
    setQuickViewProductId,
    setCartDrawerOpen,
    setCheckoutOpen,
    setLastOrderNumber,
  ]);

  // Real URL synchronization (/urun/[slug], /kategori/[slug], /sepet, /odeme, /tesekkurler, /)
  // Never strip ?fbclid / ?utm_* query parameters on landing page!
  const initialProductAppliedRef = React.useRef(!initialProductId);
  const initialCategoryAppliedRef = React.useRef(!initialCategory);
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.location.pathname.startsWith("/hesabim")) return;
    if (initialProductId && !initialProductAppliedRef.current) {
      if (quickViewProductId === initialProductId) {
        initialProductAppliedRef.current = true;
      } else {
        return;
      }
    }
    if (initialCategory && !initialCategoryAppliedRef.current) {
      if (selectedCategory === initialCategory) {
        initialCategoryAppliedRef.current = true;
      } else {
        return;
      }
    }
    let targetPath = "/";
    if (checkoutOpen) {
      targetPath = lastOrderNumber
        ? `/tesekkurler?order=${encodeURIComponent(lastOrderNumber)}`
        : "/odeme";
    } else if (cartDrawerOpen) {
      targetPath = "/sepet";
    } else if (quickViewProductId) {
      const prod = liveProducts.find((p) => p.id === quickViewProductId);
      if (prod?.slug) targetPath = `/urun/${prod.slug}`;
    } else if (selectedCategory && selectedCategory !== "all") {
      targetPath = getCategoryPath(selectedCategory);
    }
    const targetPathname = targetPath.split("?")[0];
    if (window.location.pathname !== targetPathname) {
      const nextUrl = targetPath.includes("?")
        ? targetPath
        : window.location.search
          ? `${targetPathname}${window.location.search}`
          : targetPathname;
      window.history.pushState({ modaskopView: nextUrl }, "", nextUrl);
    }
  }, [
    initialProductId,
    initialCategory,
    checkoutOpen,
    cartDrawerOpen,
    quickViewProductId,
    selectedCategory,
    lastOrderNumber,
    liveProducts,
  ]);

  // Browser back button support
  useEffect(() => {
    const onPopState = () => {
      const p = window.location.pathname;
      if (p === "/" || p === "") {
        setQuickViewProductId(null);
        setCartDrawerOpen(false);
        setCheckoutOpen(false);
        setLastOrderNumber(null);
        setCategory("all");
      } else if (p.startsWith("/kategori/")) {
        const slug = p.slice("/kategori/".length).split("/")[0];
        const resolved = resolveCategoryFromSlug(slug);
        setQuickViewProductId(null);
        setCartDrawerOpen(false);
        setCheckoutOpen(false);
        setLastOrderNumber(null);
        setCategory(resolved ? resolved.key : "all");
      } else if (p === "/sepet") {
        setQuickViewProductId(null);
        setCheckoutOpen(false);
        setCartDrawerOpen(true);
      } else if (p === "/odeme") {
        setQuickViewProductId(null);
        setCartDrawerOpen(false);
        setCheckoutOpen(true);
      } else if (p === "/tesekkurler") {
        setQuickViewProductId(null);
        setCartDrawerOpen(false);
        setCheckoutOpen(true);
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [setCategory, setQuickViewProductId, setCartDrawerOpen, setCheckoutOpen, setLastOrderNumber]);

  useEffect(() => {
    let mounted = true;
    fetch("/api/store/campaign", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!mounted || !data) return;
        if (Array.isArray(data.products) && data.products.length > 0) {
          setLiveProducts(data.products);
        }
        if (data.campaign) {
          setLiveCampaign(data.campaign);
        }
        if (data.settings) {
          setLiveStoreProfile({
            brandName: data.settings.storeProfile?.brandName,
            logoUrl: data.settings.storeProfile?.logoUrl,
            logoHeight: data.settings.storeProfile?.logoHeight,
            topAnnouncement: data.settings.topAnnouncement,
          });
          if (data.settings.paymentMethods) {
            setLivePaymentMethods(data.settings.paymentMethods);
          }
          if (Array.isArray(data.settings.cartUpsellProductIds)) {
            setLiveCartUpsellIds(data.settings.cartUpsellProductIds);
          }
        }
      })
      .catch(() => {
        // Fallback to initial seeded catalog
      });

    const headPvEventId =
      typeof window !== "undefined" ? window.__mskPvEventId : undefined;
    trackModaskopEvent({
      eventName: "PageView",
      eventId: headPvEventId,
      skipBrowserPixel: Boolean(headPvEventId),
      campaignId: DEFAULT_CAMPAIGN_CONFIG.id,
    });

    trackModaskopEvent({
      eventName: "CampaignViewed",
      campaignId: DEFAULT_CAMPAIGN_CONFIG.id,
      campaignStatus: "locked",
    });

    // Keep active visitor presence alive every 60s while tab is visible (internal only)
    sendVisitorHeartbeat();
    const hbTimer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        sendVisitorHeartbeat();
      }
    }, 60_000);
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        sendVisitorHeartbeat();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      mounted = false;
      window.clearInterval(hbTimer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const cart = useShopStore((s) => s.cart);
  const selectedSizes = useShopStore((s) => s.selectedSizes);
  const sortBy = useShopStore((s) => s.sortBy);
  const searchQuery = useShopStore((s) => s.searchQuery);

  const cartItems = useMemo(() => hydrateCartItems(cart, liveProducts), [cart, liveProducts]);
  const pricing = useMemo(
    () => calculateCartPricing(cartItems, liveCampaign),
    [cartItems, liveCampaign]
  );

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? null : cur));
    }, 2600);
  };

  // Beden + Kategori + Arama + Sıralama filtresi
  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase("tr-TR");

    const list = liveProducts.filter((p) => {
      const inStockVariants = p.variants.filter((v) => v.stock > 0);
      const totalStock = inStockVariants.reduce((sum, v) => sum + v.stock, 0);

      // Beden filtresi
      if (selectedSizes.length > 0) {
        const hasSelectedSizeInStock = inStockVariants.some((v) =>
          selectedSizes.includes(v.size)
        );
        if (!hasSelectedSizeInStock) return false;
      }

      // Kategori filtresi
      if (selectedCategory === "unlockers") {
        const prev = computeProtectedUnitDiscount(p, liveCampaign);
        if (!prev.canUnlock) return false;
      } else if (selectedCategory === "last-pieces") {
        if (totalStock > 3 || totalStock <= 0) return false;
      } else if (selectedCategory !== "all") {
        if (p.category !== selectedCategory) return false;
      }

      // Arama
      if (q) {
        const hay = `${p.title} ${p.categoryLabel} ${p.description} ${p.variants
          .map((v) => `${v.color} ${v.size}`)
          .join(" ")}`.toLocaleLowerCase("tr-TR");
        if (!hay.includes(q)) return false;
      }

      return true;
    });

    // Sıralama (Stoksuz ürünler her zaman en sona)
    const sorted = [...list].sort((a, b) => {
      const stockA = a.variants.reduce((s, v) => s + v.stock, 0);
      const stockB = b.variants.reduce((s, v) => s + v.stock, 0);
      if ((stockA > 0) !== (stockB > 0)) return stockA > 0 ? -1 : 1;

      const prevA = computeProtectedUnitDiscount(a, DEFAULT_CAMPAIGN_CONFIG);
      const prevB = computeProtectedUnitDiscount(b, DEFAULT_CAMPAIGN_CONFIG);

      if (sortBy === "highest-discount") {
        return prevB.effectiveDiscountPct - prevA.effectiveDiscountPct;
      }
      if (sortBy === "lowest-price") {
        const pA = pricing.campaignActive ? prevA.discountedUnitPriceKurus : prevA.regularPriceKurus;
        const pB = pricing.campaignActive ? prevB.discountedUnitPriceKurus : prevB.regularPriceKurus;
        return pA - pB;
      }
      if (sortBy === "highest-price") {
        return prevB.regularPriceKurus - prevA.regularPriceKurus;
      }
      if (sortBy === "last-pieces") {
        return stockA - stockB;
      }
      if (sortBy === "newest") {
        return Number(Boolean(b.isNew)) - Number(Boolean(a.isNew));
      }
      if (sortBy === "bestsellers") {
        return (a.salesRank || 99) - (b.salesRank || 99);
      }

      // Önerilenler: Kampanya kilitliyken kampanyayı açanlara öncelik, açıkken yüksek indirimlilere öncelik (Bölüm 14)
      if (!pricing.campaignActive) {
        if (prevA.canUnlock !== prevB.canUnlock) return prevA.canUnlock ? -1 : 1;
        return (a.salesRank || 99) - (b.salesRank || 99);
      }
      return prevB.effectiveDiscountPct - prevA.effectiveDiscountPct;
    });

    return sorted;
  }, [liveProducts, liveCampaign, selectedSizes, selectedCategory, sortBy, searchQuery, pricing.campaignActive]);

  // Bölüm 7: İndirimleri açan ürünler (yalnızca "all" görünümünde ayrı vitrin olarak vurgula)
  const unlockerShowcase = useMemo(() => {
    return filteredProducts
      .filter((p) => computeProtectedUnitDiscount(p, liveCampaign).canUnlock)
      .slice(0, 4);
  }, [filteredProducts, liveCampaign]);

  // Bölüm 9: Son Kalan Ürünler (gerçek stok 1-3 adet)
  const lastPiecesShowcase = useMemo(() => {
    return liveProducts.filter((p) => {
      const avail = p.variants.filter((v) => v.stock > 0);
      const minVarStock = avail.length > 0 ? Math.min(...avail.map((v) => v.stock)) : 0;
      if (minVarStock <= 0 || minVarStock > 2) return false;
      if (selectedSizes.length > 0) {
        return avail.some((v) => selectedSizes.includes(v.size));
      }
      return true;
    }).slice(0, 4);
  }, [liveProducts, selectedSizes]);

  return (
    <div className="min-h-screen flex flex-col bg-white pb-24">
      {/* 1 & 2. Üst Bilgilendirme + Header */}
      <Header
        logoUrl={liveStoreProfile.logoUrl}
        logoHeight={liveStoreProfile.logoHeight}
        brandName={liveStoreProfile.brandName}
        topAnnouncement={liveStoreProfile.topAnnouncement}
      />

      {/* 3. İnteraktif Kampanya Giriş Ekranı */}
      <CampaignHero />

      {/* 4. Kampanya Açıklaması (3 Adımda Nasıl Çalışır) */}
      <section className="bg-[#F6F6F6] border-b border-[#E5E7EB]">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 py-4">
          <div className="grid grid-cols-3 gap-2 sm:gap-4 text-center sm:text-left">
            {[
              {
                step: "01",
                title: "İlk Ürünü Seç",
                desc: "1.000 TL+ uygun bir ürünü sepetine ekle",
              },
              {
                step: "02",
                title: "İndirimler Açılsın",
                desc: "Tüm fırsat ürünlerinin indirim kilidi açılır",
              },
              {
                step: "03",
                title: "Sınırsız Kazan",
                desc: "Adet sınırı olmadan dilediğin kadar ekle",
              },
            ].map((item) => (
              <div
                key={item.step}
                className="bg-white rounded-xl border border-[#E5E7EB] p-2.5 sm:p-3.5 flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3"
              >
                <span className="w-7 h-7 mx-auto sm:mx-0 rounded-lg bg-[#111111] text-white text-[11px] font-extrabold flex items-center justify-center shrink-0">
                  {item.step}
                </span>
                <div className="min-w-0">
                  <div className="text-[11px] sm:text-xs font-extrabold text-[#111111]">
                    {item.title}
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-[#71717A] leading-tight mt-0.5">
                    {item.desc}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5 & 6. Akıllı Beden Seçimi + Hızlı Kategori Filtreleri */}
      <SizeAndCategoryBar filteredCount={filteredProducts.length} />

      <main className="max-w-7xl w-full mx-auto px-3.5 sm:px-6 py-6 space-y-10 flex-1">
        {/* 7. İndirimleri Açan Ürünler (Kampanya kilitliyken ve Tümü seçiliyken üstte vurgula) */}
        {!pricing.campaignActive &&
          selectedCategory === "all" &&
          !searchQuery &&
          unlockerShowcase.length > 0 && (
            <section className="space-y-3.5">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <span className="inline-flex items-center gap-1 text-[10.5px] font-extrabold tracking-widest uppercase text-[#E11D48]">
                    <LockOpen className="w-3.5 h-3.5" />
                    ADIM 1 · KAMPANYAYI BAŞLAT
                  </span>
                  <h2 className="text-lg sm:text-2xl font-extrabold text-[#111111] mt-0.5">
                    İndirimleri Açan Ürünler
                  </h2>
                </div>
                <span className="text-[11px] text-[#71717A] hidden sm:inline">
                  Bu ürünlerden birini eklediğinde tüm mağaza indirime girer
                </span>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                {unlockerShowcase.map((product, idx) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    campaignActive={pricing.campaignActive}
                    cartItems={cartItems}
                    priority={idx < 2}
                    onToast={showToast}
                  />
                ))}
              </div>
            </section>
          )}

        {/* 8. Tüm Fırsat Ürünleri */}
        <section className="space-y-3.5">
          <div className="flex items-end justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1 text-[10.5px] font-extrabold tracking-widest uppercase text-[#15803D]">
                <Sparkles className="w-3.5 h-3.5" />
                {pricing.campaignActive ? "İNDİRİMLERİN AKTİF" : "OUTLET FIRSAT KOLEKSİYONU"}
              </span>
              <h2 className="text-lg sm:text-2xl font-extrabold text-[#111111] mt-0.5">
                {selectedCategory === "unlockers"
                  ? "İndirimleri Açan Ürünler"
                  : selectedCategory === "last-pieces"
                    ? "Son Kalan Ürünler"
                    : "Tüm Fırsat Ürünleri"}
              </h2>
            </div>
            <span className="text-xs font-semibold text-[#71717A] tabular-nums">
              {filteredProducts.length} ürün
            </span>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="rounded-2xl bg-[#F6F6F6] border border-[#E5E7EB] p-10 text-center space-y-2">
              <div className="text-sm font-extrabold text-[#111111]">
                Seçtiğin filtreye uygun stokta ürün bulunamadı.
              </div>
              <p className="text-xs text-[#71717A]">
                Beden veya kategori filtresini temizleyerek diğer fırsat ürünlerini inceleyebilirsin.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
              {filteredProducts.map((product, idx) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  campaignActive={pricing.campaignActive}
                  cartItems={cartItems}
                  priority={idx < 4 && pricing.campaignActive}
                  onToast={showToast}
                />
              ))}
            </div>
          )}
        </section>

        {/* 9. Son Kalan Ürünler */}
        {selectedCategory === "all" && !searchQuery && lastPiecesShowcase.length > 0 && (
          <section className="space-y-3.5 pt-2 border-t border-[#E5E7EB]">
            <div>
              <span className="text-[10.5px] font-extrabold tracking-widest uppercase text-[#E11D48]">
                TEKRAR STOĞA GİRMEYECEK
              </span>
              <h2 className="text-lg sm:text-2xl font-extrabold text-[#111111] mt-0.5">
                Son Kalan Ürünler
              </h2>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
              {lastPiecesShowcase.map((product) => (
                <ProductCard
                  key={`last-${product.id}`}
                  product={product}
                  campaignActive={pricing.campaignActive}
                  cartItems={cartItems}
                  onToast={showToast}
                />
              ))}
            </div>
          </section>
        )}

        {/* 10. Güven ve Hizmet Bilgileri */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
          {[
            {
              icon: PackageCheck,
              title: "Şeffaf Kargo",
              desc: "Paketi teslim alırken görerek güvenle öde",
            },
            {
              icon: Truck,
              title: "Hızlı Gönderim",
              desc: "2.000 TL ve üzeri siparişlerde ücretsiz kargo",
            },
            {
              icon: ShieldCheck,
              title: "Güvenli Ödeme",
              desc: "Kapıda nakit/kart, PayTR 3D Secure veya Havale",
            },
            {
              icon: RotateCcw,
              title: "14 Gün İade",
              desc: "Koşulsuz kolay iade ve değişim desteği",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl bg-[#F6F6F6] border border-[#E5E7EB] p-4 space-y-1.5"
              >
                <div className="w-9 h-9 rounded-xl bg-white border border-[#E5E7EB] flex items-center justify-center text-[#111111]">
                  <Icon className="w-4 h-4" />
                </div>
                <div className="text-xs sm:text-sm font-extrabold text-[#111111]">
                  {item.title}
                </div>
                <p className="text-[11px] text-[#71717A] leading-snug">{item.desc}</p>
              </div>
            );
          })}
        </section>

        {/* 11. Sıkça Sorulan Sorular */}
        <section className="rounded-2xl bg-[#F6F6F6] border border-[#E5E7EB] p-4 sm:p-6 space-y-3">
          <h2 className="text-lg font-extrabold text-[#111111]">Sıkça Sorulan Sorular</h2>
          <div className="divide-y divide-[#E5E7EB]">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="py-3">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full flex items-center justify-between gap-3 text-left text-xs sm:text-sm font-bold text-[#111111]"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 shrink-0 text-[#71717A] transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="text-xs sm:text-sm text-[#71717A] mt-2 leading-relaxed">
                      {item.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* 12. Footer */}
      <footer className="bg-[#F6F6F6] border-t border-[#E5E7EB] mt-8">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 py-8 grid grid-cols-1 sm:grid-cols-3 gap-6 text-xs text-[#71717A]">
          <div className="space-y-2.5">
            {liveStoreProfile.logoUrl ? (
              <img
                src={liveStoreProfile.logoUrl}
                alt={liveStoreProfile.brandName || "MODASKOP"}
                style={{ height: Math.min(40, liveStoreProfile.logoHeight || 32) }}
                className="w-auto object-contain"
              />
            ) : (
              <ModaskopLogo className="h-5" />
            )}
            <p className="leading-relaxed">
              <strong className="text-[#111111]">BİRİNİ SEÇ, İNDİRİMLERİ AÇ!</strong> MODASKOP,
              sezon sonu ve sınırlı beden kadın giyim ürünlerini şeffaf fiyat ve hızlı teslimat
              avantajıyla sunar.
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="font-extrabold text-[#111111] uppercase tracking-wider text-[11px]">
              Kurumsal &amp; Politikalar
            </div>
            <div>Mesafeli Satış Sözleşmesi</div>
            <div>Ön Bilgilendirme Formu</div>
            <div>İptal ve İade Koşulları</div>
            <div>KVKK ve Gizlilik Politikası</div>
          </div>
          <div className="space-y-1.5">
            <div className="font-extrabold text-[#111111] uppercase tracking-wider text-[11px]">
              Müşteri Hizmetleri
            </div>
            <div>Web: https://modaskop.com</div>
            <div>Destek: destek@modaskop.com</div>
            <div>Çalışma Saatleri: Pzt - Cmt 09:00 - 18:00</div>
          </div>
        </div>
        <div className="border-t border-[#E5E7EB] py-3.5 text-center text-[11px] text-[#71717A]">
          © {new Date().getFullYear()} MODASKOP — Tüm hakları saklıdır.
        </div>
      </footer>

      {/* 13. Sabit Alt Sepet & Kazanç Barı */}
      <StickyCartBar />

      {/* Tam Sayfa Ürün Detay + Sepet + Ödeme */}
      <QuickViewModal
        onToast={showToast}
        products={liveProducts}
        campaign={liveCampaign}
        logoUrl={liveStoreProfile.logoUrl}
        logoHeight={liveStoreProfile.logoHeight}
        brandName={liveStoreProfile.brandName}
      />
      <UnlockCelebrationModal />
      <CartDrawer
        onToast={showToast}
        campaign={liveCampaign}
        products={liveProducts}
        upsellProductIds={liveCartUpsellIds}
      />
      <CheckoutModal
        campaign={liveCampaign}
        products={liveProducts}
        paymentMethods={livePaymentMethods}
      />

      {/* Bildirim Toast */}
      {toastMsg && (
        <div className="fixed top-16 right-4 z-[80] bg-[#111111] text-white px-4 py-2.5 rounded-xl shadow-xl text-xs font-bold flex items-center gap-2 max-w-[90vw]">
          <CheckCircle2 className="w-4 h-4 text-[#4ADE80] shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
}
