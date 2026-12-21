"use client";

import React, { useEffect, useState } from "react";
import { Menu, Search, ShoppingBag, X } from "lucide-react";
import { ModaskopLogo } from "./BrandLogo";
import { useShopStore, hydrateCartItems } from "@/store/useShopStore";
import { MOCK_PRODUCTS } from "@/data/products";
import { calculateCartPricing, DEFAULT_CAMPAIGN_CONFIG } from "@/lib/campaign-engine";

const DESKTOP_NAV = [
  { key: "all", label: "Tüm Ürünler" },
  { key: "takim", label: "Takımlar" },
  { key: "jean", label: "Jean" },
  { key: "sweatshirt", label: "Sweatshirt" },
  { key: "alt-giyim", label: "Alt Giyim" },
  { key: "ust-giyim", label: "Üst Giyim" },
  { key: "dis-giyim", label: "Dış Giyim" },
  { key: "last-pieces", label: "Son Kalanlar" },
];

export function Header({
  logoUrl,
  logoHeight = 40,
  brandName = "MODASKOP",
  topAnnouncement,
}: {
  logoUrl?: string;
  logoHeight?: number;
  brandName?: string;
  topAnnouncement?: string;
} = {}) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const cart = useShopStore((s) => s.cart);
  const selectedCategory = useShopStore((s) => s.selectedCategory);
  const setCategory = useShopStore((s) => s.setCategory);
  const searchQuery = useShopStore((s) => s.searchQuery);
  const setSearchQuery = useShopStore((s) => s.setSearchQuery);
  const setCartDrawerOpen = useShopStore((s) => s.setCartDrawerOpen);

  const pricing = calculateCartPricing(
    hydrateCartItems(cart, MOCK_PRODUCTS),
    DEFAULT_CAMPAIGN_CONFIG
  );

  // Boş kategorileri otomatik gizle
  const visibleNav = DESKTOP_NAV.filter((item) => {
    if (item.key === "all" || item.key === "last-pieces") return true;
    return MOCK_PRODUCTS.some(
      (p) => p.category === item.key && p.variants.some((v) => v.stock > 0)
    );
  });

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const handleNavClick = (key: string) => {
    setCategory(key);
    setMobileMenuOpen(false);
    document.getElementById("catalog-section")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <>
      {/* 1. Üst bilgilendirme alanı */}
      <div className="bg-[#111111] text-white text-[11px] font-semibold tracking-[0.14em] uppercase py-2 px-3 text-center">
        {topAnnouncement ? (
          topAnnouncement
        ) : (
          <>
            ŞEFFAF KARGO <span className="text-white/40 mx-1.5">•</span> KAPIDA ÖDEME{" "}
            <span className="text-white/40 mx-1.5">•</span> HIZLI GÖNDERİM
          </>
        )}
      </div>

      {/* 2. MODASKOP Sticky Header */}
      <header
        className={`sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#E5E7EB] transition-all duration-200 ${
          scrolled ? "h-[52px]" : "h-[58px]"
        }`}
      >
        <div className="relative max-w-7xl mx-auto h-full px-3.5 sm:px-6 flex items-center justify-between gap-3">
          {/* Mobil Sol: Hamburger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Menüyü Aç"
            className="lg:hidden w-9 h-9 -ml-1.5 rounded-lg flex items-center justify-center text-[#111111] hover:bg-[#F6F6F6] transition"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Logo (Mobilde tam ortada, Masaüstünde solda) */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="flex items-center shrink-0 absolute left-1/2 -translate-x-1/2 lg:static lg:translate-x-0"
          >
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={brandName}
                style={{ height: Math.min(44, Math.max(24, logoHeight)) }}
                className="w-auto object-contain"
              />
            ) : (
              <ModaskopLogo className={scrolled ? "h-5 sm:h-6" : "h-6"} />
            )}
          </a>

          {/* Masaüstü Kategoriler */}
          <nav className="hidden lg:flex items-center gap-5 text-[13px] font-semibold text-[#111111]">
            {visibleNav.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => handleNavClick(item.key)}
                className={`py-1 transition border-b-2 ${
                  selectedCategory === item.key
                    ? "border-[#111111] text-[#111111]"
                    : "border-transparent text-[#71717A] hover:text-[#111111]"
                } ${item.key === "last-pieces" ? "text-[#E11D48] hover:text-[#E11D48]" : ""}`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Sağ: Arama & Sepet */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Ürün Ara"
              className="w-9 h-9 rounded-lg flex items-center justify-center text-[#111111] hover:bg-[#F6F6F6] transition"
            >
              {searchOpen ? <X className="w-5 h-5" /> : <Search className="w-5 h-5" />}
            </button>

            <button
              type="button"
              onClick={() => setCartDrawerOpen(true)}
              aria-label="Sepetim"
              className="relative h-9 px-2.5 rounded-lg flex items-center gap-1.5 bg-[#111111] text-white hover:bg-neutral-800 transition"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="text-xs font-bold tabular-nums">{pricing.totalQuantity}</span>
              {pricing.campaignActive && (
                <span
                  className="w-2 h-2 rounded-full bg-[#22C55E] ring-2 ring-[#111111]"
                  title="İndirimler Açık"
                />
              )}
            </button>
          </div>
        </div>

        {/* Açılır Arama Çubuğu */}
        {searchOpen && (
          <div className="bg-white border-b border-[#E5E7EB] px-4 py-2.5 shadow-sm">
            <div className="max-w-2xl mx-auto relative flex items-center">
              <Search className="w-4 h-4 text-[#71717A] absolute left-3" />
              <input
                type="search"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Ürün, kategori veya renk ara (ör. modal takım, jean, siyah)..."
                className="w-full h-10 pl-9 pr-9 rounded-lg bg-[#F6F6F6] border border-[#E5E7EB] text-sm text-[#111111] placeholder:text-[#71717A] focus:outline-none focus:border-[#111111]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 text-[#71717A] hover:text-[#111111]"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Mobil Hamburger Menü Çekmecesi */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="w-[290px] max-w-[85vw] h-full bg-white p-5 flex flex-col justify-between shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-[#E5E7EB]">
                <ModaskopLogo className="h-5" />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Kapat"
                  className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-[#F6F6F6]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <p className="text-[11px] font-bold tracking-wider uppercase text-[#71717A] mt-4 mb-2">
                Kategoriler
              </p>
              <div className="flex flex-col gap-1">
                {visibleNav.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleNavClick(item.key)}
                    className={`text-left px-3 py-2.5 rounded-lg text-sm font-semibold transition ${
                      selectedCategory === item.key
                        ? "bg-[#111111] text-white"
                        : item.key === "last-pieces"
                          ? "text-[#E11D48] hover:bg-rose-50"
                          : "text-[#111111] hover:bg-[#F6F6F6]"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="pt-4 border-t border-[#E5E7EB] text-xs text-[#71717A] space-y-1">
              <div className="font-bold text-[#111111]">BİRİNİ SEÇ, İNDİRİMLERİ AÇ!</div>
              <div>Şeffaf Kargo • Kapıda Ödeme • 14 Gün İade</div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
