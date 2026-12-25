"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  LockOpen,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import Image from "next/image";
import {
  DEFAULT_CAMPAIGN_CONFIG,
  calculateCartPricing,
  computeProtectedUnitDiscount,
  simulateRemoveLine,
  type CampaignConfig,
  type StoreProduct,
} from "@/lib/campaign-engine";
import { MOCK_PRODUCTS } from "@/data/products";
import { formatTRY } from "@/lib/format";
import { trackModaskopEvent } from "@/lib/analytics";
import { hydrateCartItems, useShopStore } from "@/store/useShopStore";

export function CartDrawer({
  onToast,
  campaign = DEFAULT_CAMPAIGN_CONFIG,
  products = MOCK_PRODUCTS,
  upsellProductIds = [],
}: {
  onToast: (msg: string) => void;
  campaign?: CampaignConfig;
  products?: StoreProduct[];
  upsellProductIds?: string[];
}) {
  const open = useShopStore((s) => s.cartDrawerOpen);
  const setOpen = useShopStore((s) => s.setCartDrawerOpen);
  const setCheckoutOpen = useShopStore((s) => s.setCheckoutOpen);
  const setQuickViewProductId = useShopStore((s) => s.setQuickViewProductId);
  const cart = useShopStore((s) => s.cart);
  const selectedSizes = useShopStore((s) => s.selectedSizes);
  const updateQuantity = useShopStore((s) => s.updateQuantity);
  const removeItem = useShopStore((s) => s.removeItem);
  const addToCart = useShopStore((s) => s.addToCart);

  // Bölüm 21: Tam fiyatlı ürünü silme uyarısı state'i
  const [pendingRemoveVariantId, setPendingRemoveVariantId] = useState<string | null>(
    null
  );
  const [visibleUpsellCount, setVisibleUpsellCount] = useState(20);

  const cartItems = useMemo(() => hydrateCartItems(cart, products), [cart, products]);
  const pricing = useMemo(
    () => calculateCartPricing(cartItems, campaign),
    [cartItems, campaign]
  );

  const removePreview = useMemo(() => {
    if (!pendingRemoveVariantId) return null;
    return simulateRemoveLine(cartItems, pendingRemoveVariantId, campaign);
  }, [cartItems, pendingRemoveVariantId, campaign]);

  // Bölüm 20: Sepet içi fırsat ürünleri (Önce adminden manuel seçilenler sırayla, sonra tüm kalanlar dinamik)
  const crossSellProducts = useMemo(() => {
    const inCartIds = new Set(cart.map((c) => c.productId));
    const eligible = products.filter((p) => {
      if (inCartIds.has(p.id)) return false;
      const preview = computeProtectedUnitDiscount(p, campaign);
      if (!preview.discountAllowed) return false;
      const avail = p.variants.filter((v) => v.stock > 0);
      if (avail.length === 0) return false;
      return true;
    });

    const eligibleMap = new Map(eligible.map((p) => [p.id, p]));
    const pinnedList: StoreProduct[] = [];
    const pinnedSet = new Set<string>();
    for (const id of upsellProductIds) {
      const match = eligibleMap.get(id);
      if (match && !pinnedSet.has(id)) {
        pinnedList.push(match);
        pinnedSet.add(id);
      }
    }

    const dynamicList = eligible
      .filter((p) => !pinnedSet.has(p.id))
      .sort((a, b) => {
        // Seçili bedenlerle eşleşenleri dinamik listede hafifçe öne çıkar, ardından en yüksek indirim
        if (selectedSizes.length > 0) {
          const aMatch = a.variants.some((v) => v.stock > 0 && selectedSizes.includes(v.size)) ? 1 : 0;
          const bMatch = b.variants.some((v) => v.stock > 0 && selectedSizes.includes(v.size)) ? 1 : 0;
          if (bMatch !== aMatch) return bMatch - aMatch;
        }
        return b.campaignDiscountPercentage - a.campaignDiscountPercentage;
      });

    return [...pinnedList, ...dynamicList];
  }, [cart, products, campaign, upsellProductIds, selectedSizes]);

  useEffect(() => {
    if (open) {
      trackModaskopEvent({
        eventName: "ViewCart",
        contentIds: cart.map((c) => c.productId),
        contentType: "product",
        valueKurus: pricing.finalSubtotalKurus,
        numItems: pricing.totalQuantity,
        campaignStatus: pricing.campaignActive ? "unlocked" : "locked",
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const requestRemove = (variantId: string) => {
    const impact = simulateRemoveLine(cartItems, variantId, DEFAULT_CAMPAIGN_CONFIG);
    if (impact.willCloseCampaign) {
      setPendingRemoveVariantId(variantId);
      return;
    }
    removeItem(variantId);
    if (impact.willSwitchUnlocker) {
      onToast(
        `Kampanya devam ediyor. Yeni sepet toplamın: ${formatTRY(impact.newTotalKurus)}`
      );
    }
  };

  const confirmRemove = () => {
    if (!pendingRemoveVariantId) return;
    removeItem(pendingRemoveVariantId);
    setPendingRemoveVariantId(null);
    onToast("Ürün sepetten çıkarıldı.");
  };

  const handleCrossSellAdd = (prodId: string) => {
    setOpen(false);
    setQuickViewProductId(prodId, true, null);
  };

  const handleOpenCartItemDetail = (productId: string, variantId: string) => {
    setOpen(false);
    setQuickViewProductId(productId, true, variantId);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-white md:bg-black/55 md:backdrop-blur-[1px] flex items-stretch md:justify-end"
      onClick={() => setOpen(false)}
    >
      <div
        className="bg-white w-full md:max-w-[460px] h-[100dvh] rounded-none flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Başlık */}
        <div className="px-4 sm:px-5 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-[#111111]" />
            <h2 className="text-base font-extrabold text-[#111111]">
              Sepetim ({pricing.totalQuantity} Ürün)
            </h2>
            {pricing.campaignActive && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-[#15803D] text-[10.5px] font-extrabold">
                <LockOpen className="w-3 h-3" />
                İndirim Açık
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Sepeti Kapat"
            className="w-8 h-8 rounded-lg hover:bg-[#F6F6F6] flex items-center justify-center text-[#111111]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* İçerik */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-4">
          {pricing.lines.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-[#F6F6F6] flex items-center justify-center text-[#71717A]">
                <ShoppingBag className="w-6 h-6" />
              </div>
              <div className="text-sm font-extrabold text-[#111111]">Sepetin henüz boş</div>
              <p className="text-xs text-[#71717A] max-w-xs mx-auto">
                1.000 TL ve üzeri uygun bir ürün ekleyerek tüm fırsat ürünlerinde %70&apos;e
                varan indirimlerin kilidini açabilirsin.
              </p>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="h-10 px-5 rounded-xl bg-[#111111] text-white text-xs font-extrabold"
              >
                ÜRÜNLERİ KEŞFET
              </button>
            </div>
          ) : (
            <>
              {/* Ürün Satırları */}
              <div className="space-y-3">
                {pricing.lines.map((line) => (
                  <div
                    key={line.variantId}
                    className="p-3 rounded-2xl border border-[#E5E7EB] bg-white flex gap-3 hover:border-[#111111]/30 transition"
                  >
                    <button
                      type="button"
                      onClick={() => handleOpenCartItemDetail(line.productId, line.variantId)}
                      aria-label={`${line.title} detayını aç`}
                      className="relative w-16 h-22 aspect-[3/4] rounded-xl overflow-hidden bg-[#F6F6F6] shrink-0 cursor-pointer"
                    >
                      <Image
                        src={line.image}
                        alt={line.title}
                        fill
                        sizes="70px"
                        className="object-cover"
                      />
                    </button>
                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => handleOpenCartItemDetail(line.productId, line.variantId)}
                            className="text-left text-xs font-bold text-[#111111] hover:underline leading-snug line-clamp-2 cursor-pointer"
                          >
                            {line.title}
                          </button>
                          <button
                            type="button"
                            onClick={() => requestRemove(line.variantId)}
                            aria-label="Ürünü Sil"
                            className="text-[#71717A] hover:text-[#E11D48] p-0.5 shrink-0 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[11px] text-[#71717A]">
                          <button
                            type="button"
                            onClick={() => handleOpenCartItemDetail(line.productId, line.variantId)}
                            className="inline-flex items-center gap-1.5 hover:text-[#111111] cursor-pointer"
                          >
                            <span>{line.color}</span>
                            <span>•</span>
                            <span className="font-bold text-[#111111]">Beden: {line.size}</span>
                            <span className="text-[10px] font-semibold underline text-[#1565c0]">
                              Değiştir
                            </span>
                          </button>
                          {line.isUnlockerLine && (
                            <span className="px-1.5 py-0.5 rounded bg-[#111111] text-white text-[9.5px] font-extrabold">
                              KAMPANYAYI BAŞLATAN
                            </span>
                          )}
                        </div>

                        {/* Aynı üründen birden fazla adet varsa normal + indirimli kırılımı (Bölüm 20) */}
                        {line.isUnlockerLine && line.discountedQty > 0 && (
                          <div className="mt-1.5 text-[10.5px] bg-[#F6F6F6] rounded-lg px-2 py-1 text-[#111111] space-y-0.5 tabular-nums">
                            <div>
                              1 adet normal fiyat: <strong>{formatTRY(line.regularUnitPriceKurus)}</strong>
                            </div>
                            <div className="text-[#15803D]">
                              {line.discountedQty} adet indirimli:{" "}
                              <strong>
                                {formatTRY(line.discountedQty * line.discountedUnitPriceKurus)}
                              </strong>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 mt-2">
                        {/* Adet Kontrolü */}
                        <div className="inline-flex items-center rounded-lg border border-[#E5E7EB] bg-[#F6F6F6]">
                          <button
                            type="button"
                            onClick={() => {
                              if (line.quantity === 1) requestRemove(line.variantId);
                              else updateQuantity(line.variantId, -1, MOCK_PRODUCTS);
                            }}
                            aria-label="Adet Azalt"
                            className="w-7 h-7 flex items-center justify-center text-[#111111] hover:bg-white rounded-l-lg"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-7 text-center text-xs font-extrabold tabular-nums">
                            {line.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(line.variantId, 1, MOCK_PRODUCTS)}
                            aria-label="Adet Artır"
                            className="w-7 h-7 flex items-center justify-center text-[#111111] hover:bg-white rounded-r-lg"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* Satır Fiyatı */}
                        <div className="text-right tabular-nums">
                          {line.lineSavingsKurus > 0 && (
                            <div className="text-[10.5px] text-[#71717A] line-through leading-none">
                              {formatTRY(line.lineRegularTotalKurus)}
                            </div>
                          )}
                          <div
                            className={`text-sm font-extrabold ${
                              line.lineSavingsKurus > 0 ? "text-[#15803D]" : "text-[#111111]"
                            }`}
                          >
                            {formatTRY(line.lineFinalTotalKurus)}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Bölüm 20: Sepet İçi Fırsat Ürünleri (Alt Alta Liste — Önce Manuel, Sonra Dinamik) */}
              {pricing.campaignActive && crossSellProducts.length > 0 && (
                <div className="pt-3 border-t border-[#E5E7EB] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-extrabold uppercase tracking-wide text-[#111111]">
                      İNDİRİMLERİN AÇIKKEN BUNLARI KAÇIRMA!
                    </h3>
                    <span className="text-[11px] font-bold text-[#15803D]">
                      {crossSellProducts.length} Fırsat Ürünü
                    </span>
                  </div>
                  <div className="space-y-2">
                    {crossSellProducts.slice(0, visibleUpsellCount).map((p) => {
                      const prev = computeProtectedUnitDiscount(p, campaign);
                      const availSizes = p.variants
                        .filter((v) => v.stock > 0)
                        .map((v) => v.size)
                        .slice(0, 5);
                      return (
                        <div
                          key={p.id}
                          className="p-2.5 rounded-xl border border-[#E5E7EB] bg-white hover:border-[#111111]/30 transition flex items-center gap-3"
                        >
                          <button
                            type="button"
                            onClick={() => handleCrossSellAdd(p.id)}
                            className="relative w-14 h-[74px] rounded-lg overflow-hidden bg-[#F6F6F6] shrink-0 cursor-pointer"
                          >
                            <Image
                              src={p.images[0] || "/products/prod-01.jpg"}
                              alt={p.title}
                              fill
                              sizes="56px"
                              className="object-cover"
                            />
                            <span className="absolute top-1 left-1 px-1 py-0.5 rounded bg-[#15803D] text-white text-[9px] font-extrabold leading-none">
                              -%{prev.effectiveDiscountPct}
                            </span>
                          </button>

                          <div className="flex-1 min-w-0 space-y-1">
                            <button
                              type="button"
                              onClick={() => handleCrossSellAdd(p.id)}
                              className="text-left text-xs font-bold text-[#111111] hover:underline line-clamp-2 leading-snug w-full cursor-pointer"
                            >
                              {p.title}
                            </button>
                            {availSizes.length > 0 && (
                              <div className="text-[10px] text-[#71717A] truncate">
                                Bedenler: {availSizes.join(", ")}
                              </div>
                            )}
                            <div className="flex items-baseline gap-1.5 tabular-nums">
                              <span className="text-[11px] text-[#71717A] line-through">
                                {formatTRY(prev.regularPriceKurus)}
                              </span>
                              <span className="text-sm font-extrabold text-[#15803D]">
                                {formatTRY(prev.discountedUnitPriceKurus)}
                              </span>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleCrossSellAdd(p.id)}
                            className="h-8 px-3 rounded-lg bg-[#111111] hover:bg-neutral-800 text-white text-[10.5px] font-extrabold shrink-0 cursor-pointer"
                          >
                            + SEPETE EKLE
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {visibleUpsellCount < crossSellProducts.length && (
                    <button
                      type="button"
                      onClick={() => setVisibleUpsellCount((c) => c + 20)}
                      className="w-full h-9 rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] hover:bg-[#F1F1F1] text-xs font-extrabold text-[#111111] cursor-pointer"
                    >
                      DAHA FAZLA ÜRÜN GÖSTER (+{crossSellProducts.length - visibleUpsellCount} Ürün)
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Alt Özet & CTA */}
        {pricing.lines.length > 0 && (
          <div className="border-t border-[#E5E7EB] bg-white p-4 sm:p-5 pb-safe space-y-3">
            {pricing.totalSavingsKurus > 0 && (
              <div className="rounded-xl bg-[#F0FDF4] border border-emerald-200 px-3.5 py-2.5 flex items-center justify-between text-[#15803D]">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold">
                  <Sparkles className="w-4 h-4" />
                  BU ALIŞVERİŞTE KAZANCIN
                </span>
                <span className="text-sm font-extrabold tabular-nums">
                  {formatTRY(pricing.totalSavingsKurus)}
                </span>
              </div>
            )}

            <div className="space-y-1.5 text-xs tabular-nums">
              <div className="flex justify-between text-[#71717A]">
                <span>Ürünlerin normal toplamı</span>
                <span>{formatTRY(pricing.regularSubtotalKurus)}</span>
              </div>
              {pricing.totalSavingsKurus > 0 && (
                <div className="flex justify-between text-[#15803D] font-bold">
                  <span>Kampanya indirimi</span>
                  <span>-{formatTRY(pricing.totalSavingsKurus)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#71717A]">
                <span>Kargo ücreti</span>
                <span className={pricing.shippingFeeKurus === 0 ? "text-[#15803D] font-bold" : ""}>
                  {pricing.shippingFeeKurus === 0
                    ? "ÜCRETSİZ"
                    : formatTRY(pricing.shippingFeeKurus)}
                </span>
              </div>
              <div className="flex justify-between text-base font-extrabold text-[#111111] pt-2 border-t border-[#E5E7EB]">
                <span>Ödenecek toplam</span>
                <span>{formatTRY(pricing.finalSubtotalKurus + pricing.shippingFeeKurus)}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="h-11 rounded-xl border border-[#E5E7EB] bg-[#F6F6F6] hover:bg-neutral-200 text-[#111111] text-xs font-extrabold transition"
              >
                ALIŞVERİŞE DEVAM ET
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setCheckoutOpen(true);
                }}
                className="h-11 rounded-xl bg-[#111111] hover:bg-neutral-800 text-white text-xs font-extrabold transition"
              >
                SİPARİŞİ TAMAMLA
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bölüm 21: İndirimlerin Kapanacak Uyarı Modalı */}
      {pendingRemoveVariantId && removePreview && (
        <div
          className="fixed inset-0 z-[65] bg-black/60 flex items-center justify-center p-4"
          onClick={() => setPendingRemoveVariantId(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-sm w-full p-5 space-y-3.5 shadow-2xl border border-[#E5E7EB]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 text-[#B45309] flex items-center justify-center">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[#111111]">
                İNDİRİMLERİN KAPANACAK
              </h3>
              <p className="text-xs text-[#71717A] mt-1 leading-relaxed">
                Bu ürünü çıkardığında diğer ürünlerin kampanya fiyatları normal fiyatlarına
                dönecek.
              </p>
            </div>
            <div className="rounded-xl bg-[#F6F6F6] border border-[#E5E7EB] p-3 text-xs space-y-1 tabular-nums">
              <div className="flex justify-between">
                <span className="text-[#71717A]">Mevcut toplam:</span>
                <strong className="text-[#15803D]">
                  {formatTRY(removePreview.currentTotalKurus)}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#71717A]">Yeni toplam:</span>
                <strong className="text-[#111111]">
                  {formatTRY(removePreview.newTotalKurus)}
                </strong>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPendingRemoveVariantId(null)}
                className="h-10 rounded-xl bg-[#111111] text-white text-xs font-extrabold"
              >
                ÜRÜNÜ SEPETTE TUT
              </button>
              <button
                type="button"
                onClick={confirmRemove}
                className="h-10 rounded-xl border border-[#E5E7EB] bg-white hover:bg-[#F6F6F6] text-[#111111] text-xs font-bold"
              >
                YİNE DE ÇIKAR
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
