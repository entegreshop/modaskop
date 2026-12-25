"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Lock,
  LogOut,
  MapPin,
  Package,
  Phone,
  RefreshCw,
  ShieldCheck,
  Truck,
  User,
} from "lucide-react";
import { ModaskopLogo } from "@/components/BrandLogo";
import { formatTRY } from "@/lib/format";

interface PublicCustomer {
  id: string;
  phone: string;
  displayPhone: string;
  fullName: string;
  email: string;
  city: string;
  district: string;
  address: string;
  hasPassword: boolean;
  createdAt: string;
}

interface PublicOrderItem {
  productId: string;
  variantId: string;
  title: string;
  image: string;
  color: string;
  size: string;
  quantity: number;
  lineRegularTotalKurus: number;
  lineFinalTotalKurus: number;
  lineSavingsKurus: number;
}

interface PublicOrder {
  id: string;
  orderNumber: string;
  createdAt: string;
  updatedAt: string;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  customer: {
    fullName: string;
    phone: string;
    city: string;
    district: string;
    address: string;
  };
  shipping: {
    carrier: string;
    trackingNumber: string;
    trackingUrl: string;
    transparentPackage: boolean;
    shippingFeeKurus: number;
    codFeeKurus: number;
    novaStatusLabel?: string;
    novaCategory?: "in_transit" | "problem" | "delivered" | "returned";
    novaCarrierBranch?: string;
  };
  pricing: {
    campaignActive: boolean;
    regularSubtotalKurus: number;
    campaignDiscountKurus: number;
    discountedSubtotalKurus: number;
    shippingFeeKurus: number;
    codFeeKurus: number;
    grandTotalKurus: number;
  };
  items: PublicOrderItem[];
}

const STATUS_META: Record<
  string,
  { label: string; badgeClass: string; stepIndex: number; isNegative?: boolean }
> = {
  new: { label: "Sipariş Alındı", badgeClass: "bg-blue-50 text-blue-700 border-blue-200", stepIndex: 0 },
  pending_approval: {
    label: "Onay Bekliyor",
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
    stepIndex: 0,
  },
  approved: {
    label: "Onaylandı",
    badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
    stepIndex: 1,
  },
  preparing: {
    label: "Hazırlanıyor",
    badgeClass: "bg-purple-50 text-purple-700 border-purple-200",
    stepIndex: 2,
  },
  shipped: {
    label: "Kargoya Verildi",
    badgeClass: "bg-sky-50 text-sky-700 border-sky-200",
    stepIndex: 3,
  },
  delivered: {
    label: "Teslim Edildi",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
    stepIndex: 4,
  },
  cancelled: {
    label: "İptal Edildi",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
    stepIndex: -1,
    isNegative: true,
  },
  return_requested: {
    label: "İade Talebi",
    badgeClass: "bg-orange-50 text-orange-700 border-orange-200",
    stepIndex: -1,
    isNegative: true,
  },
  returned: {
    label: "İade Edildi",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
    stepIndex: -1,
    isNegative: true,
  },
};

const PROGRESS_STEPS = [
  "Sipariş Alındı",
  "Onaylandı",
  "Hazırlanıyor",
  "Kargoda",
  "Teslim Edildi",
];

const PAYMENT_LABELS: Record<string, string> = {
  cod_cash: "Kapıda Nakit Ödeme",
  cod_card: "Kapıda Kredi Kartı",
  paytr_online: "PayTR Online Ödeme",
  bank_transfer: "Havale / EFT",
};

function CustomerAccountContent() {
  const searchParams = useSearchParams();
  const newOrderNo = searchParams.get("yeniSiparis");

  const [loading, setLoading] = useState(true);
  const [customer, setCustomer] = useState<PublicCustomer | null>(null);
  const [orders, setOrders] = useState<PublicOrder[]>([]);
  const [storeProfile, setStoreProfile] = useState<{
    brandName?: string;
    logoUrl?: string;
    logoHeight?: number;
  }>({});

  // Login / Activate tabs
  const [authTab, setAuthTab] = useState<"login" | "activate">("login");
  const [loginPhone, setLoginPhone] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [activatePhone, setActivatePhone] = useState("");
  const [activateOrderNo, setActivateOrderNo] = useState(newOrderNo || "");
  const [activatePassword, setActivatePassword] = useState("");
  const [activatePassword2, setActivatePassword2] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Set / Change password (logged-in)
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passBusy, setPassBusy] = useState(false);
  const [passMsg, setPassMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [showChangePass, setShowChangePass] = useState(false);

  const loadAccount = useCallback(async () => {
    setLoading(true);
    try {
      const [meRes, campRes] = await Promise.all([
        fetch("/api/customer/me", { cache: "no-store" }),
        fetch("/api/store/campaign", { cache: "no-store" }).catch(() => null),
      ]);
      if (meRes.ok) {
        const data = await meRes.json();
        setCustomer(data.authenticated ? data.customer : null);
        setOrders(Array.isArray(data.orders) ? data.orders : []);
      }
      if (campRes && campRes.ok) {
        const cdata = await campRes.json();
        if (cdata?.settings?.storeProfile) {
          setStoreProfile(cdata.settings.storeProfile);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAccount();
  }, [loadAccount]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res = await fetch("/api/customer/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: loginPhone, password: loginPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data?.error || "Giriş yapılamadı.");
        if (data?.needsPassword) {
          setActivatePhone(loginPhone);
          setAuthTab("activate");
        }
        return;
      }
      await loadAccount();
    } catch {
      setAuthError("Sunucuya bağlanılamadı.");
    } finally {
      setAuthBusy(false);
    }
  };

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (activatePassword.trim().length < 4) {
      setAuthError("Şifre en az 4 karakter olmalıdır.");
      return;
    }
    if (activatePassword !== activatePassword2) {
      setAuthError("Girilen şifreler birbiriyle eşleşmiyor.");
      return;
    }
    setAuthBusy(true);
    try {
      const res = await fetch("/api/customer/auth/set-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: activatePhone,
          orderNumber: activateOrderNo,
          newPassword: activatePassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data?.error || "Şifre oluşturulamadı.");
        return;
      }
      await loadAccount();
    } catch {
      setAuthError("Sunucuya bağlanılamadı.");
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassMsg(null);
    if (newPassword.trim().length < 4) {
      setPassMsg({ type: "err", text: "Şifre en az 4 karakter olmalıdır." });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPassMsg({ type: "err", text: "Şifreler birbiriyle eşleşmiyor." });
      return;
    }
    setPassBusy(true);
    try {
      const res = await fetch("/api/customer/auth/set-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          newPassword,
          ...(customer?.hasPassword ? { currentPassword } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPassMsg({ type: "err", text: data?.error || "Şifre kaydedilemedi." });
        return;
      }
      setCustomer(data.customer);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setShowChangePass(false);
      setPassMsg({
        type: "ok",
        text: "Şifreniz başarıyla kaydedildi! Artık telefon numaranız ve şifrenizle dilediğiniz zaman giriş yapabilirsiniz.",
      });
    } catch {
      setPassMsg({ type: "err", text: "Sunucuya bağlanılamadı." });
    } finally {
      setPassBusy(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/customer/auth/logout", { method: "POST" });
    setCustomer(null);
    setOrders([]);
  };

  return (
    <div className="min-h-screen bg-[#F6F6F6] text-[#111111] flex flex-col">
      {/* Üst Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#E5E7EB]">
        <div className="max-w-5xl mx-auto h-14 px-4 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#111111] hover:text-[#1565c0]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Mağazaya Dön</span>
          </Link>

          <Link href="/" className="flex items-center">
            {storeProfile.logoUrl ? (
              <img
                src={storeProfile.logoUrl}
                alt={storeProfile.brandName || "MODASKOP"}
                style={{ height: Math.min(34, Math.max(22, storeProfile.logoHeight || 30)) }}
                className="w-auto object-contain"
              />
            ) : (
              <ModaskopLogo className="h-5" />
            )}
          </Link>

          {customer ? (
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[#E5E7EB] text-xs font-bold text-[#111111] hover:bg-[#F6F6F6] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Çıkış Yap</span>
            </button>
          ) : (
            <div className="w-16" />
          )}
        </div>
      </header>

      <main className="max-w-5xl w-full mx-auto px-4 py-6 sm:py-8 flex-1">
        {loading ? (
          <div className="py-20 text-center text-sm font-semibold text-[#71717A]">
            Sipariş paneliniz yükleniyor...
          </div>
        ) : !customer ? (
          /* GİRİŞ / İLK ŞİFRE OLUŞTURMA EKRANI (TELEFON NUMARASI İLE) */
          <div className="max-w-md mx-auto bg-white rounded-2xl border border-[#E5E7EB] shadow-sm overflow-hidden">
            <div className="p-6 border-b border-[#E5E7EB] text-center space-y-1.5">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-[#111111] text-white flex items-center justify-center">
                <User className="w-6 h-6" />
              </div>
              <h1 className="text-lg font-extrabold text-[#111111]">
                Müşteri Sipariş Paneli
              </h1>
              <p className="text-xs text-[#71717A]">
                Siparişlerinizi görüntülemek ve kargo takibi yapmak için telefon numaranızla giriş yapın.
              </p>
            </div>

            <div className="grid grid-cols-2 border-b border-[#E5E7EB] bg-[#FAFAFA] text-xs font-extrabold">
              <button
                type="button"
                onClick={() => {
                  setAuthTab("login");
                  setAuthError(null);
                }}
                className={`py-3 transition cursor-pointer ${
                  authTab === "login"
                    ? "bg-white text-[#111111] border-b-2 border-[#111111]"
                    : "text-[#71717A]"
                }`}
              >
                Telefon ile Giriş
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthTab("activate");
                  setAuthError(null);
                }}
                className={`py-3 transition cursor-pointer ${
                  authTab === "activate"
                    ? "bg-white text-[#111111] border-b-2 border-[#111111]"
                    : "text-[#71717A]"
                }`}
              >
                Şifre Oluştur
              </button>
            </div>

            <div className="p-6">
              {authError && (
                <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
                  {authError}
                </div>
              )}

              {authTab === "login" ? (
                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-[#111111] mb-1">
                      Telefon Numaranız *
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="tel"
                        required
                        value={loginPhone}
                        onChange={(e) => setLoginPhone(e.target.value)}
                        placeholder="05XX XXX XX XX"
                        className="w-full h-11 pl-10 pr-3 rounded-xl border border-[#E5E7EB] text-sm focus:outline-none focus:border-[#111111]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#111111] mb-1">
                      Şifreniz *
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="password"
                        required
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full h-11 pl-10 pr-3 rounded-xl border border-[#E5E7EB] text-sm focus:outline-none focus:border-[#111111]"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={authBusy}
                    className="w-full h-11 rounded-xl bg-[#111111] hover:bg-neutral-800 disabled:opacity-60 text-white text-xs font-extrabold tracking-wide cursor-pointer"
                  >
                    {authBusy ? "GİRİŞ YAPILIYOR..." : "SİPARİŞLERİME GİRİŞ YAP"}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleActivate} className="space-y-3.5">
                  <p className="text-[11.5px] text-[#71717A] leading-relaxed">
                    Sipariş verirken kullandığınız telefon numarası ve sipariş numaranızla şifrenizi hemen oluşturabilirsiniz.
                  </p>
                  <div>
                    <label className="block text-xs font-bold text-[#111111] mb-1">
                      Telefon Numaranız *
                    </label>
                    <input
                      type="tel"
                      required
                      value={activatePhone}
                      onChange={(e) => setActivatePhone(e.target.value)}
                      placeholder="05XX XXX XX XX"
                      className="w-full h-10 px-3 rounded-xl border border-[#E5E7EB] text-sm focus:outline-none focus:border-[#111111]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#111111] mb-1">
                      Sipariş Numaranız *
                    </label>
                    <input
                      type="text"
                      required
                      value={activateOrderNo}
                      onChange={(e) => setActivateOrderNo(e.target.value)}
                      placeholder="Örn: MSK-100004"
                      className="w-full h-10 px-3 rounded-xl border border-[#E5E7EB] text-sm uppercase focus:outline-none focus:border-[#111111]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-bold text-[#111111] mb-1">
                        Yeni Şifre *
                      </label>
                      <input
                        type="password"
                        required
                        minLength={4}
                        value={activatePassword}
                        onChange={(e) => setActivatePassword(e.target.value)}
                        placeholder="En az 4 karakter"
                        className="w-full h-10 px-3 rounded-xl border border-[#E5E7EB] text-sm focus:outline-none focus:border-[#111111]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#111111] mb-1">
                        Şifre Tekrar *
                      </label>
                      <input
                        type="password"
                        required
                        minLength={4}
                        value={activatePassword2}
                        onChange={(e) => setActivatePassword2(e.target.value)}
                        placeholder="Tekrar girin"
                        className="w-full h-10 px-3 rounded-xl border border-[#E5E7EB] text-sm focus:outline-none focus:border-[#111111]"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={authBusy}
                    className="w-full h-11 rounded-xl bg-[#111111] hover:bg-neutral-800 disabled:opacity-60 text-white text-xs font-extrabold tracking-wide cursor-pointer"
                  >
                    {authBusy ? "KAYDEDİLİYOR..." : "ŞİFRE OLUŞTUR VE GİRİŞ YAP"}
                  </button>
                </form>
              )}
            </div>
          </div>
        ) : (
          /* GİRİŞ YAPMIŞ MÜŞTERİ SİPARİŞ PANELİ */
          <div className="space-y-6">
            {/* Yeni Sipariş Başarı Kartı */}
            {newOrderNo && (
              <div className="p-4 sm:p-5 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-[#15803D] text-white flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div className="flex-1">
                  <div className="text-sm sm:text-base font-extrabold text-[#15803D]">
                    Siparişiniz Başarıyla Oluşturuldu! ({newOrderNo})
                  </div>
                  <p className="text-xs text-emerald-900/80 mt-0.5">
                    Müşteri hesabınız telefon numaranız (<strong>{customer.displayPhone}</strong>) ile otomatik olarak oluşturuldu. Sipariş ve kargo durumunuzu bu ekrandan anlık takip edebilirsiniz.
                  </p>
                </div>
              </div>
            )}

            {/* ŞİFRE OLUŞTURMA KARTI (Şifre henüz belirlenmediyse hemen üstte göster) */}
            {!customer.hasPassword && (
              <div className="p-5 sm:p-6 rounded-2xl bg-white border-2 border-[#111111] shadow-sm space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#111111] text-white flex items-center justify-center shrink-0">
                    <KeyRound className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-extrabold text-[#111111]">
                      Hesabınız İçin Şifre Oluşturun
                    </h2>
                    <p className="text-xs text-[#52525B] mt-0.5 leading-relaxed">
                      Daha sonra sadece telefon numaranız (<strong>{customer.displayPhone}</strong>) ve belirleyeceğiniz şifre ile giriş yaparak tüm siparişlerinizi ve kargo hareketlerinizi takip edebilirsiniz.
                    </p>
                  </div>
                </div>

                {passMsg && (
                  <div
                    className={`p-3 rounded-xl text-xs font-semibold ${
                      passMsg.type === "ok"
                        ? "bg-emerald-50 border border-emerald-200 text-emerald-800"
                        : "bg-rose-50 border border-rose-200 text-rose-700"
                    }`}
                  >
                    {passMsg.text}
                  </div>
                )}

                <form
                  onSubmit={handleSetPassword}
                  className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
                >
                  <div>
                    <label className="block text-xs font-bold text-[#111111] mb-1">
                      Yeni Şifre
                    </label>
                    <input
                      type="password"
                      required
                      minLength={4}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="En az 4 karakter"
                      className="w-full h-11 px-3 rounded-xl border border-[#E5E7EB] text-sm focus:outline-none focus:border-[#111111]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#111111] mb-1">
                      Şifre Tekrar
                    </label>
                    <input
                      type="password"
                      required
                      minLength={4}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Şifrenizi tekrar girin"
                      className="w-full h-11 px-3 rounded-xl border border-[#E5E7EB] text-sm focus:outline-none focus:border-[#111111]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={passBusy}
                    className="h-11 rounded-xl bg-[#111111] hover:bg-neutral-800 disabled:opacity-60 text-white text-xs font-extrabold tracking-wide cursor-pointer"
                  >
                    {passBusy ? "KAYDEDİLİYOR..." : "ŞİFREYİ KAYDET"}
                  </button>
                </form>
              </div>
            )}

            {/* Başarılı şifre mesajı (şifre yeni kaydedildiyse) */}
            {customer.hasPassword && passMsg && (
              <div
                className={`p-3.5 rounded-xl text-xs font-semibold ${
                  passMsg.type === "ok"
                    ? "bg-emerald-50 border border-emerald-200 text-emerald-800"
                    : "bg-rose-50 border border-rose-200 text-rose-700"
                }`}
              >
                {passMsg.text}
              </div>
            )}

            {/* Müşteri Profil Özeti */}
            <div className="p-4 sm:p-5 rounded-2xl bg-white border border-[#E5E7EB] flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-[#F6F6F6] border border-[#E5E7EB] flex items-center justify-center text-[#111111]">
                  <User className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-extrabold text-[#111111]">
                    Merhaba, {customer.fullName}
                  </div>
                  <div className="text-xs text-[#71717A] flex items-center gap-2 mt-0.5">
                    <span>{customer.displayPhone}</span>
                    {customer.hasPassword && (
                      <span className="inline-flex items-center gap-1 text-[#15803D] font-bold">
                        <ShieldCheck className="w-3.5 h-3.5" /> Şifre Aktif
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void loadAccount()}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-[#E5E7EB] text-xs font-bold text-[#111111] hover:bg-[#F6F6F6] cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Durumu Yenile</span>
                </button>
                {customer.hasPassword && (
                  <button
                    type="button"
                    onClick={() => setShowChangePass((v) => !v)}
                    className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-[#E5E7EB] text-xs font-bold text-[#111111] hover:bg-[#F6F6F6] cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>Şifre Değiştir</span>
                  </button>
                )}
              </div>
            </div>

            {/* Şifre Değiştirme Formu */}
            {customer.hasPassword && showChangePass && (
              <form
                onSubmit={handleSetPassword}
                className="p-5 rounded-2xl bg-white border border-[#E5E7EB] grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
              >
                <div>
                  <label className="block text-xs font-bold text-[#111111] mb-1">
                    Mevcut Şifre
                  </label>
                  <input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-[#E5E7EB] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#111111] mb-1">
                    Yeni Şifre
                  </label>
                  <input
                    type="password"
                    required
                    minLength={4}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-[#E5E7EB] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#111111] mb-1">
                    Yeni Şifre Tekrar
                  </label>
                  <input
                    type="password"
                    required
                    minLength={4}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-[#E5E7EB] text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={passBusy}
                  className="h-10 rounded-xl bg-[#111111] text-white text-xs font-extrabold cursor-pointer"
                >
                  {passBusy ? "GÜNCELLENİYOR..." : "GÜNCELLE"}
                </button>
              </form>
            )}

            {/* SİPARİŞLERİM LİSTESİ */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base sm:text-lg font-extrabold text-[#111111] flex items-center gap-2">
                  <Package className="w-5 h-5" />
                  Siparişlerim ({orders.length})
                </h2>
              </div>

              {orders.length === 0 ? (
                <div className="p-10 rounded-2xl bg-white border border-[#E5E7EB] text-center space-y-3">
                  <div className="text-sm font-extrabold text-[#111111]">
                    Henüz siparişiniz bulunmuyor.
                  </div>
                  <Link
                    href="/"
                    className="inline-flex items-center justify-center h-10 px-5 rounded-xl bg-[#111111] text-white text-xs font-extrabold"
                  >
                    ALIŞVERİŞE BAŞLA
                  </Link>
                </div>
              ) : (
                <div className="space-y-4">
                  {orders.map((ord) => {
                    const meta = STATUS_META[ord.status] || STATUS_META.new;
                    const createdLabel = new Date(ord.createdAt).toLocaleString("tr-TR", {
                      day: "2-digit",
                      month: "2-digit",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    });

                    return (
                      <div
                        key={ord.id}
                        className="rounded-2xl bg-white border border-[#E5E7EB] overflow-hidden shadow-xs"
                      >
                        {/* Sipariş Üst Bilgi */}
                        <div className="px-4 sm:px-5 py-3.5 bg-[#FAFAFA] border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                            <span className="text-sm font-extrabold text-[#111111]">
                              #{ord.orderNumber}
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full border text-[11px] font-extrabold ${meta.badgeClass}`}
                            >
                              {ord.shipping.novaStatusLabel || meta.label}
                            </span>
                            <span className="text-[11px] text-[#71717A]">{createdLabel}</span>
                          </div>
                          <div className="text-sm font-extrabold text-[#111111] tabular-nums">
                            {formatTRY(ord.pricing.grandTotalKurus)}
                          </div>
                        </div>

                        <div className="p-4 sm:p-5 space-y-4">
                          {/* Canlı Sipariş İlerleme Çubuğu */}
                          {!meta.isNegative && (
                            <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                              {PROGRESS_STEPS.map((stepLabel, idx) => {
                                const active = idx <= meta.stepIndex;
                                return (
                                  <div key={stepLabel} className="space-y-1">
                                    <div
                                      className={`h-1.5 rounded-full transition ${
                                        active ? "bg-[#15803D]" : "bg-[#E5E7EB]"
                                      }`}
                                    />
                                    <div
                                      className={`text-[10px] sm:text-[11px] font-bold truncate ${
                                        active ? "text-[#111111]" : "text-[#9CA3AF]"
                                      }`}
                                    >
                                      {stepLabel}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {/* Kargo Takip Kutusu */}
                          <div className="p-3 rounded-xl bg-[#F6F6F6] border border-[#E5E7EB] flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-2">
                              <Truck className="w-4 h-4 text-[#15803D] shrink-0" />
                              <div>
                                <span className="font-bold text-[#111111]">
                                  {ord.shipping.carrier || "Şeffaf Kargo"}
                                </span>
                                {ord.shipping.trackingNumber ? (
                                  <span className="ml-2 text-[#52525B]">
                                    Takip No: <strong>{ord.shipping.trackingNumber}</strong>
                                  </span>
                                ) : (
                                  <span className="ml-2 text-[#71717A]">
                                    Kargo takip numarası oluşturulduğunda burada görünecektir.
                                  </span>
                                )}
                              </div>
                            </div>
                            {ord.shipping.trackingUrl && (
                              <a
                                href={ord.shipping.trackingUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#111111] text-white text-[11px] font-extrabold hover:bg-neutral-800"
                              >
                                <span>Kargoyu Takip Et</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>

                          {/* Sipariş Ürünleri */}
                          <div className="divide-y divide-[#F1F1F1]">
                            {ord.items.map((item, idx) => (
                              <div
                                key={`${ord.id}_${item.variantId}_${idx}`}
                                className="py-2.5 flex items-center gap-3"
                              >
                                <div className="relative w-12 h-16 rounded-lg overflow-hidden bg-[#F6F6F6] shrink-0">
                                  <Image
                                    src={item.image || "/products/prod-01.jpg"}
                                    alt={item.title}
                                    fill
                                    sizes="48px"
                                    className="object-cover"
                                  />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="text-xs font-bold text-[#111111] line-clamp-1">
                                    {item.title}
                                  </div>
                                  <div className="text-[11px] text-[#71717A] mt-0.5">
                                    {item.color} • Beden: <strong>{item.size}</strong> • {item.quantity} adet
                                  </div>
                                </div>
                                <div className="text-right tabular-nums shrink-0">
                                  {item.lineSavingsKurus > 0 && (
                                    <div className="text-[10.5px] text-[#71717A] line-through">
                                      {formatTRY(item.lineRegularTotalKurus)}
                                    </div>
                                  )}
                                  <div className="text-xs font-extrabold text-[#111111]">
                                    {formatTRY(item.lineFinalTotalKurus)}
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>

                          {/* Teslimat & Ödeme Özeti */}
                          <div className="pt-3 border-t border-[#E5E7EB] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11.5px] text-[#52525B]">
                            <div className="flex items-start gap-1.5">
                              <MapPin className="w-3.5 h-3.5 text-[#71717A] shrink-0 mt-0.5" />
                              <span>
                                <strong>{ord.customer.fullName}</strong> — {ord.customer.address},{" "}
                                {ord.customer.district} / {ord.customer.city}
                              </span>
                            </div>
                            <div className="font-bold text-[#111111] shrink-0">
                              {PAYMENT_LABELS[ord.paymentMethod] || ord.paymentMethod}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}

export default function CustomerAccountPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F6F6F6] flex items-center justify-center text-sm font-semibold text-[#71717A]">
          Yükleniyor...
        </div>
      }
    >
      <CustomerAccountContent />
    </Suspense>
  );
}
