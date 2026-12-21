/**
 * MODASKOP — Dynamic Campaign Engine (v1.0)
 *
 * Kurallar (Bölüm 10, 11, 12):
 * 1. Tüm fiyatlar kuruş (integer) cinsinden hesaplanır (1.000 TL = 100.000 kuruş).
 * 2. Minimum kampanya başlatma birim fiyatı: varsayılan 100.000 kuruş (1.000 TL).
 *    Sepet toplamı değil, tekil ürün normal birim fiyatı baz alınır (Senaryo 4 & 9).
 * 3. Kampanyayı başlatmaya uygun en yüksek normal birim fiyatlı ürünün YALNIZCA 1 ADEDİ
 *    normal fiyatıyla hesaplanır.
 * 4. Eşit en yüksek normal fiyatlı birden fazla uygun ürün varsa, müşteriye en avantajlı
 *    toplam fiyatı sağlayan seçim (en düşük indirim kaybına sahip ürün tam fiyatta bırakılır),
 *    eşitlik sürerse sabit variantId sırası ile kararlı (deterministic) seçim yapılır.
 * 5. Kalan tüm kampanya kapsamındaki ve indirim alabilen adetlere kendi tanımlanan
 *    indirim oranları uygulanır; ancak minimum satış fiyatı koruması (MAX(discounted, minPrice))
 *    her zaman korunur. Minimum satış fiyatı eksik veya normal fiyattan büyükse indirim uygulanmaz.
 * 6. Adet sınırı yoktur (2, 3, 5, 10, 20+ ürün stok elverdiğince).
 */

export interface CampaignConfig {
  id: string;
  name: string;
  enabled: boolean;
  minUnlockPriceKurus: number; // 100000 = 1.000 TL
  startDate?: string;
  endDate?: string;
  shippingFeeKurus: number; // 9900 = 99 TL
  freeShippingThresholdKurus: number; // 200000 = 2.000 TL (indirim sonrası ürün toplamı)
  codFeeKurus: number; // 4900 = 49 TL (kapıda ödeme ek hizmet bedeli)
}

export const DEFAULT_CAMPAIGN_CONFIG: CampaignConfig = {
  id: "modaskop-unlock-v1",
  name: "1 Ürün Al, Diğerlerinde %70'e Varan İndirimi Kap",
  enabled: true,
  minUnlockPriceKurus: 100000, // 1.000 TL
  shippingFeeKurus: 9900, // 99 TL
  freeShippingThresholdKurus: 200000, // 2.000 TL
  codFeeKurus: 4900, // 49 TL
};

export interface ProductVariant {
  id: string;
  size: string;
  color: string;
  colorHex?: string;
  sku: string;
  stock: number;
}

export interface StoreProduct {
  id: string;
  slug: string;
  groupHandle?: string;
  colorName?: string;
  title: string;
  category:
    | "takim"
    | "jean"
    | "pantolon"
    | "sweatshirt"
    | "polar"
    | "tisort"
    | "mont"
    | "ceket"
    | "elbise"
    | "ust-giyim"
    | "alt-giyim"
    | "dis-giyim";
  categoryLabel: string;
  images: string[];
  videos?: string[];
  fabric: string;
  fitInfo: string;
  description: string;
  regularPriceKurus: number;
  minimumSellingPriceKurus: number | null; // Koruma: eksikse indirim uygulanmaz
  campaignDiscountPercentage: number; // 0-70
  campaignEnabled: boolean;
  canUnlockCampaign: boolean;
  canReceiveDiscount: boolean;
  isNew?: boolean;
  salesRank?: number;
  variants: ProductVariant[];
}

export interface CartInputItem {
  variantId: string;
  product: StoreProduct;
  size: string;
  color: string;
  quantity: number;
}

export interface PricedLineItem {
  variantId: string;
  productId: string;
  title: string;
  image: string;
  size: string;
  color: string;
  quantity: number;
  regularUnitPriceKurus: number;
  discountedUnitPriceKurus: number;
  effectiveDiscountPct: number;
  fullPriceQty: number; // Kampanyayı açan 1 adet bu satırdaysa 1, değilse 0
  discountedQty: number;
  isUnlockerLine: boolean;
  lineRegularTotalKurus: number;
  lineFinalTotalKurus: number;
  lineSavingsKurus: number;
}

export interface CartPricingResult {
  campaignActive: boolean;
  unlockerVariantId: string | null;
  unlockerRegularPriceKurus: number;
  totalQuantity: number;
  regularSubtotalKurus: number;
  finalSubtotalKurus: number;
  totalSavingsKurus: number;
  shippingFeeKurus: number;
  freeShippingRemainingKurus: number;
  lines: PricedLineItem[];
}

export interface ProductDiscountPreview {
  regularPriceKurus: number;
  discountedUnitPriceKurus: number;
  effectiveDiscountPct: number;
  discountAllowed: boolean;
  canUnlock: boolean;
  floorProtected: boolean;
}

/**
 * Tek bir ürünün minimum satış fiyatı koruması altında geçerli indirimli birim fiyatını hesaplar.
 */
export function computeProtectedUnitDiscount(
  product: Pick<
    StoreProduct,
    | "regularPriceKurus"
    | "minimumSellingPriceKurus"
    | "campaignDiscountPercentage"
    | "campaignEnabled"
    | "canReceiveDiscount"
    | "canUnlockCampaign"
  >,
  config: CampaignConfig = DEFAULT_CAMPAIGN_CONFIG
): ProductDiscountPreview {
  const regular = Math.max(0, Math.round(product.regularPriceKurus));
  const canUnlock =
    config.enabled &&
    product.campaignEnabled &&
    product.canUnlockCampaign &&
    regular >= config.minUnlockPriceKurus;

  const minSell = product.minimumSellingPriceKurus;
  const hasValidMinPrice =
    typeof minSell === "number" &&
    Number.isFinite(minSell) &&
    minSell > 0 &&
    minSell <= regular;

  if (
    !config.enabled ||
    !product.campaignEnabled ||
    !product.canReceiveDiscount ||
    !hasValidMinPrice ||
    product.campaignDiscountPercentage <= 0
  ) {
    return {
      regularPriceKurus: regular,
      discountedUnitPriceKurus: regular,
      effectiveDiscountPct: 0,
      discountAllowed: false,
      canUnlock,
      floorProtected: false,
    };
  }

  const rawDiscounted = Math.round(
    regular * (1 - Math.min(90, Math.max(0, product.campaignDiscountPercentage)) / 100)
  );
  const protectedPrice = Math.min(regular, Math.max(rawDiscounted, Math.round(minSell)));
  const floorProtected = rawDiscounted < Math.round(minSell);
  const effectivePct =
    regular > 0 ? Math.round(((regular - protectedPrice) / regular) * 100) : 0;

  return {
    regularPriceKurus: regular,
    discountedUnitPriceKurus: protectedPrice,
    effectiveDiscountPct: effectivePct,
    discountAllowed: protectedPrice < regular,
    canUnlock,
    floorProtected,
  };
}

/**
 * Sepetteki tüm satırları MODASKOP dinamik kampanya kurallarıyla fiyatlandırır.
 */
export function calculateCartPricing(
  items: CartInputItem[],
  config: CampaignConfig = DEFAULT_CAMPAIGN_CONFIG,
  now: Date = new Date()
): CartPricingResult {
  const validItems = items.filter((it) => it.quantity > 0);

  // Tarih aralığı kontrolü
  let withinDateWindow = config.enabled;
  if (withinDateWindow && config.startDate && now < new Date(config.startDate)) {
    withinDateWindow = false;
  }
  if (withinDateWindow && config.endDate && now > new Date(config.endDate)) {
    withinDateWindow = false;
  }

  const activeConfig: CampaignConfig = { ...config, enabled: withinDateWindow };

  // Kampanyayı başlatmaya uygun adayları bul
  const eligibleUnlockers = validItems
    .map((it) => ({
      item: it,
      preview: computeProtectedUnitDiscount(it.product, activeConfig),
    }))
    .filter((x) => x.preview.canUnlock);

  let unlockerVariantId: string | null = null;
  let unlockerRegularPriceKurus = 0;

  if (eligibleUnlockers.length > 0) {
    // En yüksek normal birim fiyat
    const maxRegular = Math.max(
      ...eligibleUnlockers.map((x) => x.preview.regularPriceKurus)
    );
    const topCandidates = eligibleUnlockers.filter(
      (x) => x.preview.regularPriceKurus === maxRegular
    );

    // Eşit fiyatlılarda müşteri için en avantajlı seçim:
    // Tam fiyatta bırakıldığında en AZ indirim kaybına yol açan (yani birim indirimi en küçük olan) ürün seçilir.
    // Eşitlik sürerse variantId alfabetik sırası ile deterministik seçim yapılır.
    topCandidates.sort((a, b) => {
      const lossA = a.preview.regularPriceKurus - a.preview.discountedUnitPriceKurus;
      const lossB = b.preview.regularPriceKurus - b.preview.discountedUnitPriceKurus;
      if (lossA !== lossB) return lossA - lossB;
      return a.item.variantId.localeCompare(b.item.variantId);
    });

    unlockerVariantId = topCandidates[0].item.variantId;
    unlockerRegularPriceKurus = maxRegular;
  }

  const campaignActive = unlockerVariantId !== null;
  let totalQuantity = 0;
  let regularSubtotalKurus = 0;
  let finalSubtotalKurus = 0;

  const lines: PricedLineItem[] = validItems.map((it) => {
    const qty = Math.max(0, Math.floor(it.quantity));
    const preview = computeProtectedUnitDiscount(it.product, activeConfig);
    const isUnlockerLine = campaignActive && it.variantId === unlockerVariantId;

    let fullPriceQty = qty;
    let discountedQty = 0;

    if (campaignActive && preview.discountAllowed) {
      if (isUnlockerLine) {
        fullPriceQty = 1;
        discountedQty = Math.max(0, qty - 1);
      } else {
        fullPriceQty = 0;
        discountedQty = qty;
      }
    }

    const lineRegularTotalKurus = preview.regularPriceKurus * qty;
    const lineFinalTotalKurus =
      fullPriceQty * preview.regularPriceKurus +
      discountedQty * preview.discountedUnitPriceKurus;
    const lineSavingsKurus = Math.max(0, lineRegularTotalKurus - lineFinalTotalKurus);

    totalQuantity += qty;
    regularSubtotalKurus += lineRegularTotalKurus;
    finalSubtotalKurus += lineFinalTotalKurus;

    return {
      variantId: it.variantId,
      productId: it.product.id,
      title: it.product.title,
      image: it.product.images[0] || "",
      size: it.size,
      color: it.color,
      quantity: qty,
      regularUnitPriceKurus: preview.regularPriceKurus,
      discountedUnitPriceKurus: preview.discountedUnitPriceKurus,
      effectiveDiscountPct: preview.effectiveDiscountPct,
      fullPriceQty,
      discountedQty,
      isUnlockerLine,
      lineRegularTotalKurus,
      lineFinalTotalKurus,
      lineSavingsKurus,
    };
  });

  const totalSavingsKurus = Math.max(0, regularSubtotalKurus - finalSubtotalKurus);
  const shippingFeeKurus =
    totalQuantity === 0
      ? 0
      : finalSubtotalKurus >= config.freeShippingThresholdKurus
        ? 0
        : config.shippingFeeKurus;
  const freeShippingRemainingKurus =
    totalQuantity === 0
      ? config.freeShippingThresholdKurus
      : Math.max(0, config.freeShippingThresholdKurus - finalSubtotalKurus);

  return {
    campaignActive,
    unlockerVariantId,
    unlockerRegularPriceKurus,
    totalQuantity,
    regularSubtotalKurus,
    finalSubtotalKurus,
    totalSavingsKurus,
    shippingFeeKurus,
    freeShippingRemainingKurus,
    lines,
  };
}

export interface AddToCartImpactPreview {
  deltaTotalKurus: number; // Sepete eklendiğinde ödenecek toplama net etki
  becomesNewUnlocker: boolean; // Mevcut tam fiyatlı üründen pahalıysa true
  previousUnlockerSavingsKurus: number; // Eski tam fiyatlı ürünün gireceği indirim tutarı
  effectiveDisplayPriceKurus: number;
  discountAppliedOnThisProduct: boolean;
}

/**
 * Bir ürünü sepete eklemenin gerçek sepet toplamına etkisini simüle eder (Bölüm 15: Dinamik Fiyat Önizlemesi).
 * Örn: Sepette 1.200 TL ürün varken 2.500 TL mont eklendiğinde mont tam fiyat olur,
 * 1.200 TL ürün 600 TL indirime girer, sepete net etki +1.900 TL olur.
 */
export function simulateAddToCart(
  currentItems: CartInputItem[],
  product: StoreProduct,
  config: CampaignConfig = DEFAULT_CAMPAIGN_CONFIG
): AddToCartImpactPreview {
  const before = calculateCartPricing(currentItems, config);
  const simVariantId = `__sim_${product.id}`;
  const after = calculateCartPricing(
    [
      ...currentItems,
      {
        variantId: simVariantId,
        product,
        size: product.variants[0]?.size || "M",
        color: product.variants[0]?.color || "Standart",
        quantity: 1,
      },
    ],
    config
  );

  const deltaTotalKurus = after.finalSubtotalKurus - before.finalSubtotalKurus;
  const simLine = after.lines.find((l) => l.variantId === simVariantId);
  const becomesNewUnlocker =
    before.campaignActive &&
    after.unlockerVariantId === simVariantId &&
    product.regularPriceKurus > before.unlockerRegularPriceKurus;

  let previousUnlockerSavingsKurus = 0;
  if (becomesNewUnlocker && before.unlockerVariantId) {
    const prevLineBefore = before.lines.find((l) => l.variantId === before.unlockerVariantId);
    const prevLineAfter = after.lines.find((l) => l.variantId === before.unlockerVariantId);
    if (prevLineBefore && prevLineAfter) {
      previousUnlockerSavingsKurus = Math.max(
        0,
        prevLineBefore.lineFinalTotalKurus - prevLineAfter.lineFinalTotalKurus
      );
    }
  }

  return {
    deltaTotalKurus,
    becomesNewUnlocker,
    previousUnlockerSavingsKurus,
    effectiveDisplayPriceKurus: simLine ? simLine.lineFinalTotalKurus : product.regularPriceKurus,
    discountAppliedOnThisProduct: Boolean(simLine && simLine.discountedQty > 0),
  };
}

export interface RemoveImpactPreview {
  willCloseCampaign: boolean;
  willSwitchUnlocker: boolean;
  currentTotalKurus: number;
  newTotalKurus: number;
  lostSavingsKurus: number;
}

/**
 * Sepetten bir satırı tamamen çıkarmanın kampanyaya etkisini hesaplar (Bölüm 21).
 */
export function simulateRemoveLine(
  currentItems: CartInputItem[],
  variantId: string,
  config: CampaignConfig = DEFAULT_CAMPAIGN_CONFIG
): RemoveImpactPreview {
  const before = calculateCartPricing(currentItems, config);
  const nextItems = currentItems.filter((it) => it.variantId !== variantId);
  const after = calculateCartPricing(nextItems, config);

  return {
    willCloseCampaign: before.campaignActive && !after.campaignActive && after.totalQuantity > 0,
    willSwitchUnlocker:
      before.campaignActive &&
      after.campaignActive &&
      before.unlockerVariantId === variantId &&
      after.unlockerVariantId !== variantId,
    currentTotalKurus: before.finalSubtotalKurus,
    newTotalKurus: after.finalSubtotalKurus,
    lostSavingsKurus: Math.max(0, before.totalSavingsKurus - after.totalSavingsKurus),
  };
}

/**
 * Mevcut gerçek stoklu ürünlerden elde edilebilecek gerçek maksimum indirim oranını hesaplar (Bölüm 7).
 */
export function getRealMaxDiscountPercentage(
  products: StoreProduct[],
  config: CampaignConfig = DEFAULT_CAMPAIGN_CONFIG
): number {
  let maxPct = 0;
  for (const p of products) {
    const hasStock = p.variants.some((v) => v.stock > 0);
    if (!hasStock) continue;
    const preview = computeProtectedUnitDiscount(p, config);
    if (preview.discountAllowed && preview.effectiveDiscountPct > maxPct) {
      maxPct = preview.effectiveDiscountPct;
    }
  }
  return maxPct;
}
