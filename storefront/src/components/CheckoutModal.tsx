"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Banknote,
  Building2,
  CheckCircle2,
  CreditCard,
  Lock,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  DEFAULT_CAMPAIGN_CONFIG,
  calculateCartPricing,
  type CampaignConfig,
  type StoreProduct,
} from "@/lib/campaign-engine";
import { MOCK_PRODUCTS } from "@/data/products";
import { TURKEY_CITIES, TURKEY_CITY_NAMES } from "@/data/turkey-cities";
import { formatTRY } from "@/lib/format";
import {
  getMetaCookie,
  getMetaExternalId,
  getMetaFbc,
  trackModaskopEvent,
} from "@/lib/analytics";
import { hydrateCartItems, useShopStore } from "@/store/useShopStore";

const checkoutSchema = z.object({
  fullName: z.string().min(3, "Ad ve soyad en az 3 karakter olmalıdır"),
  phone: z
    .string()
    .regex(/^(0?5\d{9}|\+?905\d{9})$/, "Geçerli bir cep telefonu numarası girin (05XX XXX XX XX)"),
  email: z.string().email("Geçerli bir e-posta adresi girin").or(z.literal("")),
  city: z.string().min(1, "İl seçiniz"),
  district: z.string().min(1, "İlçe seçiniz"),
  address: z.string().min(8, "Açık teslimat adresinizi yazınız"),
  orderNote: z.string().optional(),
  paymentMethod: z.enum(["cod_cash", "cod_card", "paytr_online", "bank_transfer"]),
  acceptTerms: z.literal(true, {
    errorMap: () => ({ message: "Mesafeli satış ve ön bilgilendirme onayı gereklidir" }),
  }),
});

type CheckoutFormValues = z.infer<typeof checkoutSchema>;

export function CheckoutModal({
  campaign = DEFAULT_CAMPAIGN_CONFIG,
  products = MOCK_PRODUCTS,
  paymentMethods = {
    cod_cash: true,
    cod_card: true,
    paytr_online: true,
    bank_transfer: true,
  },
}: {
  campaign?: CampaignConfig;
  products?: StoreProduct[];
  paymentMethods?: {
    cod_cash: boolean;
    cod_card: boolean;
    paytr_online: boolean;
    bank_transfer: boolean;
  };
} = {}) {
  const open = useShopStore((s) => s.checkoutOpen);
  const setOpen = useShopStore((s) => s.setCheckoutOpen);
  const cart = useShopStore((s) => s.cart);
  const clearCart = useShopStore((s) => s.clearCart);
  const lastOrderNumber = useShopStore((s) => s.lastOrderNumber);
  const setLastOrderNumber = useShopStore((s) => s.setLastOrderNumber);

  const [submitting, setSubmitting] = useState(false);
  const [redirectingOrderNo, setRedirectingOrderNo] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState<string>(
    () => `idem_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
  );

  const cartItems = useMemo(() => hydrateCartItems(cart, products), [cart, products]);
  const pricing = useMemo(
    () => calculateCartPricing(cartItems, campaign),
    [cartItems, campaign]
  );

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      fullName: "",
      phone: "",
      email: "",
      city: "İstanbul",
      district: "Kadıköy",
      address: "",
      orderNote: "",
      paymentMethod: "cod_cash",
      acceptTerms: true,
    },
  });

  const selectedCity = watch("city");
  const selectedPayment = watch("paymentMethod");
  const districts = TURKEY_CITIES[selectedCity] || ["Merkez"];

  const isCod = selectedPayment === "cod_cash" || selectedPayment === "cod_card";
  const codFee = isCod ? campaign.codFeeKurus : 0;
  const grandTotalKurus = pricing.finalSubtotalKurus + pricing.shippingFeeKurus + codFee;

  const availablePaymentOptions = useMemo(() => {
    const all = [
      {
        val: "cod_cash" as const,
        title: "Kapıda Nakit Ödeme",
        sub: "Şeffaf kargo ile görerek öde",
        icon: Banknote,
        enabled: paymentMethods.cod_cash,
      },
      {
        val: "cod_card" as const,
        title: "Kapıda Kredi Kartı",
        sub: "Kurye POS cihazı ile ödeme",
        icon: CreditCard,
        enabled: paymentMethods.cod_card,
      },
      {
        val: "paytr_online" as const,
        title: "PayTR Online Ödeme",
        sub: "3D Secure · Ek ücret yok",
        icon: ShieldCheck,
        enabled: paymentMethods.paytr_online,
      },
      {
        val: "bank_transfer" as const,
        title: "Havale / EFT",
        sub: "IBAN ile hızlı ödeme",
        icon: Building2,
        enabled: paymentMethods.bank_transfer,
      },
    ];
    const activeOnes = all.filter((x) => x.enabled);
    return activeOnes.length > 0 ? activeOnes : [all[0]];
  }, [paymentMethods]);

  useEffect(() => {
    if (
      availablePaymentOptions.length > 0 &&
      !availablePaymentOptions.some((o) => o.val === selectedPayment)
    ) {
      setValue("paymentMethod", availablePaymentOptions[0].val);
    }
  }, [availablePaymentOptions, selectedPayment, setValue]);

  const paymentTrackedRef = useRef(false);
  const shippingTrackedRef = useRef(false);
  const initialPaymentOnOpenRef = useRef<string | null>(null);

  const addressValue = watch("address");
  const fullNameValue = watch("fullName");
  const phoneValue = watch("phone");
  const emailValue = watch("email");

  const metaContents = useMemo(
    () =>
      pricing.lines.map((line) => ({
        id: line.productId,
        quantity: line.quantity,
        item_price: Number((line.lineFinalTotalKurus / Math.max(1, line.quantity) / 100).toFixed(2)),
      })),
    [pricing.lines]
  );

  useEffect(() => {
    if (!open || lastOrderNumber) return;
    paymentTrackedRef.current = false;
    shippingTrackedRef.current = false;
    initialPaymentOnOpenRef.current = selectedPayment;
    // Wait a tick so URL sync updates to /odeme before InitiateCheckout captures event_source_url
    const timer = setTimeout(() => {
      trackModaskopEvent({
        eventName: "InitiateCheckout",
        contentIds: cart.map((c) => c.productId),
        contents: metaContents,
        contentType: "product",
        valueKurus: grandTotalKurus,
        numItems: pricing.totalQuantity,
        campaignStatus: pricing.campaignActive ? "unlocked" : "locked",
      });
    }, 60);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (open && !lastOrderNumber && addressValue && addressValue.trim().length >= 5 && !shippingTrackedRef.current) {
      shippingTrackedRef.current = true;
      trackModaskopEvent({
        eventName: "AddShippingInfo",
        contentIds: cart.map((c) => c.productId),
        contents: metaContents,
        contentType: "product",
        valueKurus: grandTotalKurus,
        numItems: pricing.totalQuantity,
        campaignStatus: pricing.campaignActive ? "unlocked" : "locked",
        customerName: fullNameValue?.trim() || undefined,
        customerPhone: phoneValue?.trim() || undefined,
        customerEmail: emailValue?.trim() || undefined,
        city: selectedCity || undefined,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, addressValue]);

  useEffect(() => {
    // Only fire AddPaymentInfo when the customer actively changes payment method
    // (if they keep the default method, it fires cleanly in onSubmit with full customer PII)
    if (
      open &&
      !lastOrderNumber &&
      selectedPayment &&
      initialPaymentOnOpenRef.current !== null &&
      selectedPayment !== initialPaymentOnOpenRef.current &&
      !paymentTrackedRef.current
    ) {
      paymentTrackedRef.current = true;
      trackModaskopEvent({
        eventName: "AddPaymentInfo",
        contentIds: cart.map((c) => c.productId),
        contents: metaContents,
        contentType: "product",
        valueKurus: grandTotalKurus,
        numItems: pricing.totalQuantity,
        campaignStatus: pricing.campaignActive ? "unlocked" : "locked",
        customerName: fullNameValue?.trim() || undefined,
        customerPhone: phoneValue?.trim() || undefined,
        customerEmail: emailValue?.trim() || undefined,
        city: selectedCity || undefined,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, selectedPayment]);

  if (!open) return null;

  const onSubmit = async (values: CheckoutFormValues) => {
    if (submitting || pricing.totalQuantity === 0) return;
    setSubmitting(true);
    setSubmitError(null);

    if (!paymentTrackedRef.current) {
      paymentTrackedRef.current = true;
      trackModaskopEvent({
        eventName: "AddPaymentInfo",
        contentIds: cart.map((c) => c.productId),
        contents: metaContents,
        contentType: "product",
        valueKurus: grandTotalKurus,
        numItems: pricing.totalQuantity,
        campaignStatus: pricing.campaignActive ? "unlocked" : "locked",
        customerName: values.fullName.trim(),
        customerPhone: values.phone.trim(),
        customerEmail: values.email?.trim() || undefined,
        city: values.city,
      });
    }

    try {
      const purchaseEventId = `msk_pur_${idempotencyKey}`;
      const res = await fetch("/api/store/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey,
          eventId: purchaseEventId,
          eventSourceUrl: typeof window !== "undefined" ? window.location.href : "https://modaskop.com/odeme",
          externalId: getMetaExternalId(),
          fbp: getMetaCookie("_fbp"),
          fbc: getMetaFbc(),
          paymentMethod: values.paymentMethod,
          customer: {
            fullName: values.fullName.trim(),
            phone: values.phone.trim(),
            email: values.email?.trim() || undefined,
            city: values.city,
            district: values.district,
            neighborhood: "",
            address: values.address.trim(),
            note: values.orderNote?.trim() || undefined,
          },
          items: cart.map((c) => ({
            productId: c.productId,
            variantId: c.variantId,
            quantity: c.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data?.error || "Sipariş oluşturulamadı. Lütfen tekrar deneyin.");
        setSubmitting(false);
        return;
      }

      const createdOrder = data.order;
      if (!data.duplicate) {
        trackModaskopEvent({
          eventName: "Purchase",
          eventId: data.eventId || purchaseEventId,
          skipServerCapi: true,
          contentIds: cart.map((c) => c.productId),
          contents: metaContents,
          contentType: "product",
          valueKurus: createdOrder?.pricing?.grandTotalKurus ?? grandTotalKurus,
          discountAmountKurus: createdOrder?.pricing?.campaignDiscountKurus ?? pricing.totalSavingsKurus,
          numItems: pricing.totalQuantity,
          orderId: createdOrder?.orderNumber || createdOrder?.id,
          campaignStatus: pricing.campaignActive ? "unlocked" : "locked",
          customerName: values.fullName.trim(),
          customerPhone: values.phone.trim(),
          customerEmail: values.email?.trim() || undefined,
          city: values.city,
        });
      }

      const orderNo = createdOrder?.orderNumber || "MSK-OK";
      setIdempotencyKey(`idem_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`);
      clearCart();
      setRedirectingOrderNo(orderNo);
      // Allow browser Meta Pixel Purchase beacon to flush, then hard-navigate directly to /hesabim
      // without closing CheckoutModal first (avoids ModaskopStorefront URL-sync resetting to "/")
      setTimeout(() => {
        window.location.assign(`/hesabim?yeniSiparis=${encodeURIComponent(orderNo)}`);
      }, 150);
    } catch {
      setSubmitError("Sunucuya bağlanılamadı. Lütfen internet bağlantınızı kontrol edin.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    setLastOrderNumber(null);
    setOpen(false);
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-white md:bg-black/60 md:backdrop-blur-[1px] flex items-stretch md:items-center justify-center p-0 md:p-4"
      onClick={handleClose}
    >
      <div
        className="bg-white w-full h-[100dvh] md:h-auto md:max-w-3xl md:max-h-[94dvh] rounded-none md:rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Başlık */}
        <div className="px-4 sm:px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between bg-[#F6F6F6]">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#15803D]">
              <Lock className="w-3.5 h-3.5" />
              ÜYELİKSİZ HIZLI SİPARİŞ • 256-BIT SSL
            </div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#111111]">
              Teslimat ve Ödeme Bilgileri
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Kapat"
            className="w-9 h-9 rounded-lg bg-white border border-[#E5E7EB] flex items-center justify-center text-[#111111]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sipariş Onay / Yönlendirme Ekranı */}
        {redirectingOrderNo ? (
          <div className="p-8 sm:p-12 text-center space-y-4 overflow-y-auto">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-[#15803D] text-white flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-extrabold text-[#111111]">
              Siparişiniz Alındı! (#{redirectingOrderNo})
            </h3>
            <p className="text-sm text-[#71717A] max-w-md mx-auto">
              Hesabınız otomatik oluşturuldu. Sipariş takip ve şifre oluşturma ekranına yönlendiriliyorsunuz...
            </p>
            <a
              href={`/hesabim?yeniSiparis=${encodeURIComponent(redirectingOrderNo)}`}
              className="inline-flex items-center justify-center h-11 px-6 rounded-xl bg-[#111111] text-white text-xs font-extrabold"
            >
              SİPARİŞ PANELİNE GİT
            </a>
          </div>
        ) : lastOrderNumber ? (
          <div className="p-6 sm:p-10 text-center space-y-4 overflow-y-auto">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-[#15803D] text-white flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-extrabold text-[#111111]">
              Siparişiniz Başarıyla Oluşturuldu!
            </h3>
            <p className="text-sm text-[#71717A] max-w-md mx-auto">
              Sipariş Numarası: <strong className="text-[#111111]">{lastOrderNumber}</strong>.
              Siparişiniz gerçek zamanlı fiyat snapshot&apos;ı ile kaydedildi ve stoklar güncellendi.
              Admin panelinden sipariş durumunu takip edebilirsiniz.
            </p>
            <button
              type="button"
              onClick={handleClose}
              className="h-11 px-6 rounded-xl bg-[#111111] text-white text-xs font-extrabold"
            >
              MAĞAZAYA DÖN
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="flex-1 overflow-y-auto">
            <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-5">
              {/* Sol: Teslimat + Ödeme Formu */}
              <div className="md:col-span-7 space-y-3.5 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-[#111111] mb-1">Ad Soyad *</label>
                    <input
                      type="text"
                      autoComplete="name"
                      placeholder="Örn: Zeynep Kaya"
                      {...register("fullName")}
                      className="w-full h-10 px-3 rounded-xl border border-[#E5E7EB] bg-[#F6F6F6] focus:bg-white focus:border-[#111111] focus:outline-none text-sm"
                    />
                    {errors.fullName && (
                      <p className="text-[11px] text-[#E11D48] mt-1">{errors.fullName.message}</p>
                    )}
                  </div>
                  <div>
                    <label className="block font-bold text-[#111111] mb-1">Cep Telefonu *</label>
                    <input
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      placeholder="05XX XXX XX XX"
                      {...register("phone")}
                      className="w-full h-10 px-3 rounded-xl border border-[#E5E7EB] bg-[#F6F6F6] focus:bg-white focus:border-[#111111] focus:outline-none text-sm"
                    />
                    {errors.phone && (
                      <p className="text-[11px] text-[#E11D48] mt-1">{errors.phone.message}</p>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-[#111111] mb-1">
                    E-Posta (Fatura ve kargo bilgilendirmesi için)
                  </label>
                  <input
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    placeholder="ornek@eposta.com"
                    {...register("email")}
                    className="w-full h-10 px-3 rounded-xl border border-[#E5E7EB] bg-[#F6F6F6] focus:bg-white focus:border-[#111111] focus:outline-none text-sm"
                  />
                  {errors.email && (
                    <p className="text-[11px] text-[#E11D48] mt-1">{errors.email.message}</p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-[#111111] mb-1">İl (81 İl) *</label>
                    <select
                      {...register("city", {
                        onChange: (e) => {
                          const nextCity = e.target.value;
                          const nextDist = TURKEY_CITIES[nextCity]?.[0] || "Merkez";
                          setValue("district", nextDist);
                        },
                      })}
                      className="w-full h-10 px-3 rounded-xl border border-[#E5E7EB] bg-[#F6F6F6] focus:bg-white focus:border-[#111111] focus:outline-none text-sm"
                    >
                      {TURKEY_CITY_NAMES.map((city) => (
                        <option key={city} value={city}>
                          {city}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-[#111111] mb-1">İlçe *</label>
                    <select
                      {...register("district")}
                      className="w-full h-10 px-3 rounded-xl border border-[#E5E7EB] bg-[#F6F6F6] focus:bg-white focus:border-[#111111] focus:outline-none text-sm"
                    >
                      {districts.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-[#111111] mb-1">Açık Adres *</label>
                  <textarea
                    rows={2}
                    placeholder="Cadde, sokak, bina no, daire no..."
                    {...register("address")}
                    className="w-full p-3 rounded-xl border border-[#E5E7EB] bg-[#F6F6F6] focus:bg-white focus:border-[#111111] focus:outline-none text-sm"
                  />
                  {errors.address && (
                    <p className="text-[11px] text-[#E11D48] mt-1">{errors.address.message}</p>
                  )}
                </div>

                <div>
                  <label className="block font-bold text-[#111111] mb-1">
                    Sipariş Notu (Opsiyonel)
                  </label>
                  <input
                    type="text"
                    placeholder="Teslimatla ilgili özel notunuz..."
                    {...register("orderNote")}
                    className="w-full h-10 px-3 rounded-xl border border-[#E5E7EB] bg-[#F6F6F6] focus:bg-white focus:border-[#111111] focus:outline-none text-sm"
                  />
                </div>

                {/* Ödeme Yöntemleri */}
                <div className="pt-2 space-y-2">
                  <label className="block font-extrabold text-[#111111]">Ödeme Yöntemi *</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {availablePaymentOptions.map((pm) => {
                      const Icon = pm.icon;
                      const active = selectedPayment === pm.val;
                      return (
                        <label
                          key={pm.val}
                          className={`p-3 rounded-xl border cursor-pointer flex items-start gap-2.5 transition ${
                            active
                              ? "border-[#111111] bg-[#F6F6F6] ring-1 ring-[#111111]"
                              : "border-[#E5E7EB] bg-white hover:border-neutral-400"
                          }`}
                        >
                          <input
                            type="radio"
                            value={pm.val}
                            {...register("paymentMethod")}
                            className="mt-0.5 accent-[#111111]"
                          />
                          <div className="min-w-0">
                            <div className="font-bold text-[#111111] flex items-center gap-1">
                              <Icon className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">{pm.title}</span>
                            </div>
                            <div className="text-[10.5px] text-[#71717A]">{pm.sub}</div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <label className="flex items-start gap-2 pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    {...register("acceptTerms")}
                    className="mt-0.5 accent-[#111111]"
                  />
                  <span className="text-[11px] text-[#71717A] leading-snug">
                    Ön Bilgilendirme Formu, Mesafeli Satış Sözleşmesi ve KVKK Aydınlatma Metnini
                    okudum, onaylıyorum.
                  </span>
                </label>
                {errors.acceptTerms && (
                  <p className="text-[11px] text-[#E11D48]">{errors.acceptTerms.message}</p>
                )}
              </div>

              {/* Sağ: Sipariş Özeti */}
              <div className="md:col-span-5">
                <div className="rounded-2xl bg-[#F6F6F6] border border-[#E5E7EB] p-4 space-y-3 sticky top-4">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#111111]">
                    Sipariş Özeti ({pricing.totalQuantity} Ürün)
                  </h3>
                  <div className="max-h-72 overflow-y-auto divide-y divide-[#E5E7EB] text-xs pr-1.5">
                    {pricing.lines.map((l) => {
                      const hasDiscount = l.lineSavingsKurus > 0;
                      const thumb =
                        l.image ||
                        MOCK_PRODUCTS.find((p) => p.id === l.productId)?.images[0] ||
                        "";
                      return (
                        <div key={l.variantId} className="py-2.5 flex items-center gap-3">
                          <div className="relative w-14 h-[72px] rounded-lg overflow-hidden bg-white border border-[#E5E7EB] shrink-0">
                            {thumb && (
                              <Image
                                src={thumb}
                                alt={l.title}
                                fill
                                sizes="56px"
                                className="object-cover"
                              />
                            )}
                          </div>
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="font-bold text-[#111111] leading-snug line-clamp-2">
                              {l.title}
                            </div>
                            <div className="text-[10.5px] text-[#71717A]">
                              Varyant: {l.color.toLocaleUpperCase("tr-TR")} / {l.size}
                            </div>
                            <div className="text-[10.5px] font-semibold text-[#71717A]">
                              Adet: {l.quantity}
                            </div>
                          </div>
                          <div className="text-right shrink-0 tabular-nums space-y-0.5">
                            {hasDiscount ? (
                              <>
                                <div className="text-[10.5px] text-[#71717A] line-through leading-none">
                                  {formatTRY(l.lineRegularTotalKurus)}
                                </div>
                                <div className="font-extrabold text-[#15803D] leading-tight">
                                  {formatTRY(l.lineFinalTotalKurus)}
                                </div>
                                <span className="inline-block px-1.5 py-0.5 rounded bg-[#E11D48] text-white text-[9.5px] font-extrabold leading-none">
                                  -%{l.effectiveDiscountPct}
                                </span>
                              </>
                            ) : (
                              <div className="font-extrabold text-[#111111]">
                                {formatTRY(l.lineFinalTotalKurus)}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="pt-2 border-t border-[#E5E7EB] space-y-1.5 text-xs tabular-nums">
                    {submitError && (
                      <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-[#E11D48] text-xs font-semibold mb-2">
                        {submitError}
                      </div>
                    )}
                    <div className="flex justify-between text-[#71717A]">
                      <span>Normal Toplam</span>
                      <span>{formatTRY(pricing.regularSubtotalKurus)}</span>
                    </div>
                    {pricing.totalSavingsKurus > 0 && (
                      <div className="flex justify-between text-[#15803D] font-bold">
                        <span>Kampanya İndirimi</span>
                        <span>-{formatTRY(pricing.totalSavingsKurus)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-[#71717A]">
                      <span>Kargo Bedeli</span>
                      <span className={pricing.shippingFeeKurus === 0 ? "text-[#15803D] font-bold" : ""}>
                        {pricing.shippingFeeKurus === 0
                          ? "ÜCRETSİZ"
                          : formatTRY(pricing.shippingFeeKurus)}
                      </span>
                    </div>
                    {codFee > 0 && (
                      <div className="flex justify-between text-[#71717A]">
                        <span>Kapıda Ödeme Hizmet Bedeli</span>
                        <span>{formatTRY(codFee)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-base font-extrabold text-[#111111] pt-2 border-t border-[#E5E7EB]">
                      <span>Toplam Ödeme</span>
                      <span>{formatTRY(grandTotalKurus)}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Sabit Alt Siparişi Tamamla Barı */}
            <div className="sticky bottom-0 bg-white border-t border-[#E5E7EB] px-4 sm:px-6 py-3.5 pb-safe flex items-center justify-between gap-3">
              <div className="tabular-nums">
                <div className="text-[10.5px] text-[#71717A] font-semibold">Toplam Tutar</div>
                <div className="text-base font-extrabold text-[#111111]">
                  {formatTRY(grandTotalKurus)}
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting || pricing.totalQuantity === 0}
                className="h-12 px-6 sm:px-8 rounded-xl bg-[#15803D] hover:bg-emerald-800 disabled:bg-neutral-300 text-white text-xs sm:text-sm font-extrabold tracking-wide transition"
              >
                {submitting ? "İŞLENİYOR..." : "SİPARİŞİ TAMAMLA"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
