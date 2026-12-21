"use client";

import React, { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, LockOpen, Sparkles, X } from "lucide-react";
import { useShopStore } from "@/store/useShopStore";

export function UnlockCelebrationModal() {
  const show = useShopStore((s) => s.showUnlockCelebration);
  const dismiss = useShopStore((s) => s.dismissUnlockCelebration);

  useEffect(() => {
    if (!show) return;
    const t = setTimeout(() => dismiss(), 3200);
    return () => clearTimeout(t);
  }, [show, dismiss]);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={dismiss}
        >
          <motion.div
            initial={{ scale: 0.88, opacity: 0, y: 12 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.92, opacity: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 24 }}
            className="bg-white rounded-3xl max-w-sm w-full p-6 text-center shadow-2xl border border-emerald-200 relative overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={dismiss}
              aria-label="Kapat"
              className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full hover:bg-[#F6F6F6] flex items-center justify-center text-[#71717A]"
            >
              <X className="w-4 h-4" />
            </button>

            <motion.div
              initial={{ rotate: -18, scale: 0.7 }}
              animate={{ rotate: 0, scale: 1 }}
              transition={{ type: "spring", stiffness: 280, damping: 16 }}
              className="w-16 h-16 mx-auto rounded-2xl bg-[#15803D] text-white flex items-center justify-center shadow-lg mb-4"
            >
              <LockOpen className="w-8 h-8" />
            </motion.div>

            <div className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-50 text-[#15803D] text-[11px] font-extrabold mb-2">
              <CheckCircle2 className="w-3.5 h-3.5" />
              KİLİT AÇILDI
              <Sparkles className="w-3.5 h-3.5" />
            </div>

            <h2 className="text-xl font-extrabold text-[#111111]">
              TEBRİKLER!
              <span className="block text-[#15803D]">İNDİRİMLERİN AÇILDI!</span>
            </h2>

            <p className="text-xs sm:text-sm text-[#71717A] mt-2 leading-relaxed">
              Artık fırsat ürünlerini indirimli fiyatlarla sepetine ekleyebilirsin. Adet sınırı
              yok!
            </p>

            <button
              type="button"
              onClick={dismiss}
              className="mt-5 w-full h-11 rounded-xl bg-[#111111] hover:bg-neutral-800 text-white text-xs font-extrabold tracking-wide transition"
            >
              İNDİRİMLİ ALIŞVERİŞE DEVAM ET
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
