/**
 * MODASKOP — Hassas kuruş tabanlı TRY para birimi formatlayıcı.
 * Tüm tutarlar kuruş (integer) cinsinden hesaplanır; ör: 120000 = 1.200 TL, 129990 = 1.299,90 TL
 */

export function formatTRY(kurus: number): string {
  const safe = Math.max(0, Math.round(kurus));
  const tl = safe / 100;
  const hasDecimals = safe % 100 !== 0;
  const formatted = tl.toLocaleString("tr-TR", {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  });
  return `${formatted} TL`;
}

export function tlToKurus(tl: number): number {
  return Math.round(tl * 100);
}

export function kurusToTl(kurus: number): number {
  return Math.round(kurus) / 100;
}
