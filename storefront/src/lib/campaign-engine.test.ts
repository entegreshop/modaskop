import { describe, expect, it } from "vitest"
import {
  DEFAULT_CAMPAIGN_CONFIG,
  calculateCartPricing,
  computeProtectedUnitDiscount,
  getRealMaxDiscountPercentage,
  simulateAddToCart,
  simulateRemoveLine,
  type StoreProduct,
} from "./campaign-engine"

function makeProduct(overrides: Partial<StoreProduct> = {}): StoreProduct {
  return {
    id: overrides.id ?? "p-1",
    slug: overrides.slug ?? "test-urun",
    title: overrides.title ?? "Test Ürün",
    category: overrides.category ?? "takim",
    categoryLabel: overrides.categoryLabel ?? "Takım",
    images: ["/products/prod-01.jpg"],
    fabric: "Modal",
    fitInfo: "Oversize",
    description: "Test açıklama",
    regularPriceKurus: overrides.regularPriceKurus ?? 120000,
    minimumSellingPriceKurus:
      overrides.minimumSellingPriceKurus !== undefined
        ? overrides.minimumSellingPriceKurus
        : 40000,
    campaignDiscountPercentage: overrides.campaignDiscountPercentage ?? 50,
    campaignEnabled: overrides.campaignEnabled ?? true,
    canUnlockCampaign: overrides.canUnlockCampaign ?? true,
    canReceiveDiscount: overrides.canReceiveDiscount ?? true,
    variants: overrides.variants ?? [
      { id: "v-1", size: "M", color: "Siyah", colorHex: "#111", sku: "SKU-1", stock: 25 },
    ],
  }
}

describe("MODASKOP Dynamic Campaign Engine — 30 Mandatory Test Scenarios", () => {
  it("01. Tek 1.200 TL ürün: kampanya açılır, kendi 1 adedi tam fiyat kalır", () => {
    const p1 = makeProduct({ id: "p1", regularPriceKurus: 120000 })
    const res = calculateCartPricing([
      { variantId: "v1", product: p1, size: "M", color: "Siyah", quantity: 1 },
    ])
    expect(res.campaignActive).toBe(true)
    expect(res.finalSubtotalKurus).toBe(120000)
    expect(res.totalSavingsKurus).toBe(0)
  })

  it("02. Senaryo 1: 1.200 + 1.200 + 800 TL (%50) -> 2.200 TL toplam, 1.000 TL kazanç", () => {
    const p1 = makeProduct({ id: "p1", regularPriceKurus: 120000, campaignDiscountPercentage: 50 })
    const p2 = makeProduct({ id: "p2", regularPriceKurus: 120000, campaignDiscountPercentage: 50 })
    const p3 = makeProduct({
      id: "p3",
      regularPriceKurus: 80000,
      minimumSellingPriceKurus: 30000,
      campaignDiscountPercentage: 50,
      canUnlockCampaign: false,
    })
    const res = calculateCartPricing([
      { variantId: "v1", product: p1, size: "S", color: "Siyah", quantity: 1 },
      { variantId: "v2", product: p2, size: "M", color: "Mavi", quantity: 1 },
      { variantId: "v3", product: p3, size: "L", color: "Gri", quantity: 1 },
    ])
    expect(res.finalSubtotalKurus).toBe(220000)
    expect(res.totalSavingsKurus).toBe(100000)
  })

  it("03. Senaryo 2: Önce 400 TL eklenir (kilitli), sonra 1.200 TL eklenince 1.400 TL olur", () => {
    const pLow = makeProduct({
      id: "low",
      regularPriceKurus: 40000,
      minimumSellingPriceKurus: 15000,
      campaignDiscountPercentage: 50,
      canUnlockCampaign: false,
    })
    const pHigh = makeProduct({ id: "high", regularPriceKurus: 120000, campaignDiscountPercentage: 50 })
    const step1 = calculateCartPricing([
      { variantId: "v-low", product: pLow, size: "S", color: "Siyah", quantity: 1 },
    ])
    expect(step1.campaignActive).toBe(false)
    expect(step1.finalSubtotalKurus).toBe(40000)

    const step2 = calculateCartPricing([
      { variantId: "v-low", product: pLow, size: "S", color: "Siyah", quantity: 1 },
      { variantId: "v-high", product: pHigh, size: "M", color: "Bej", quantity: 1 },
    ])
    expect(step2.campaignActive).toBe(true)
    expect(step2.finalSubtotalKurus).toBe(140000)
  })

  it("04. Senaryo 3: 1.200 TL takım + 2.500 TL mont -> mont tam fiyat (2.500), takım 600 = 3.100 TL", () => {
    const takim = makeProduct({ id: "takim", regularPriceKurus: 120000, campaignDiscountPercentage: 50 })
    const mont = makeProduct({
      id: "mont",
      regularPriceKurus: 250000,
      minimumSellingPriceKurus: 100000,
      campaignDiscountPercentage: 50,
    })
    const res = calculateCartPricing([
      { variantId: "v-t", product: takim, size: "M", color: "Siyah", quantity: 1 },
      { variantId: "v-m", product: mont, size: "L", color: "Kahve", quantity: 1 },
    ])
    expect(res.unlockerVariantId).toBe("v-m")
    expect(res.finalSubtotalKurus).toBe(310000)
  })

  it("05. Senaryo 4: 3 × 400 TL = 1.200 TL sepet toplamı kampanyayı AÇMAZ", () => {
    const p400 = makeProduct({
      id: "p400",
      regularPriceKurus: 40000,
      minimumSellingPriceKurus: 15000,
      canUnlockCampaign: true,
    })
    const res = calculateCartPricing([
      { variantId: "v400", product: p400, size: "S", color: "Beyaz", quantity: 3 },
    ])
    expect(res.campaignActive).toBe(false)
    expect(res.finalSubtotalKurus).toBe(120000)
  })

  it("06. Senaryo 5: Aynı 1.200 TL üründen 5 adet -> 1 tam (1.200) + 4 indirimli (2.400) = 3.600 TL", () => {
    const p1 = makeProduct({ id: "p1", regularPriceKurus: 120000, campaignDiscountPercentage: 50 })
    const res = calculateCartPricing([
      { variantId: "v1", product: p1, size: "M", color: "Siyah", quantity: 5 },
    ])
    expect(res.finalSubtotalKurus).toBe(360000)
    expect(res.lines[0].fullPriceQty).toBe(1)
    expect(res.lines[0].discountedQty).toBe(4)
  })

  it("07. Senaryo 6: 1.500 + 1.200 + 800 -> 1.500 silinince 1.200 tam fiyat olur, yeni toplam 1.600 TL", () => {
    const p15 = makeProduct({ id: "p15", regularPriceKurus: 150000, minimumSellingPriceKurus: 60000 })
    const p12 = makeProduct({ id: "p12", regularPriceKurus: 120000, minimumSellingPriceKurus: 50000 })
    const p8 = makeProduct({
      id: "p8",
      regularPriceKurus: 80000,
      minimumSellingPriceKurus: 30000,
      canUnlockCampaign: false,
    })
    const items = [
      { variantId: "v15", product: p15, size: "S", color: "Siyah", quantity: 1 },
      { variantId: "v12", product: p12, size: "M", color: "Bej", quantity: 1 },
      { variantId: "v8", product: p8, size: "L", color: "Gri", quantity: 1 },
    ]
    const impact = simulateRemoveLine(items, "v15")
    expect(impact.willCloseCampaign).toBe(false)
    expect(impact.willSwitchUnlocker).toBe(true)
    expect(impact.currentTotalKurus).toBe(250000)
    expect(impact.newTotalKurus).toBe(160000)
  })

  it("08. Senaryo 7: 1.200 + 400 -> 1.200 silinince kampanya kapanır, 400 normal fiyatına döner", () => {
    const p12 = makeProduct({ id: "p12", regularPriceKurus: 120000 })
    const p4 = makeProduct({
      id: "p4",
      regularPriceKurus: 40000,
      minimumSellingPriceKurus: 15000,
      canUnlockCampaign: false,
    })
    const impact = simulateRemoveLine(
      [
        { variantId: "v12", product: p12, size: "M", color: "Siyah", quantity: 1 },
        { variantId: "v4", product: p4, size: "S", color: "Beyaz", quantity: 1 },
      ],
      "v12"
    )
    expect(impact.willCloseCampaign).toBe(true)
    expect(impact.newTotalKurus).toBe(40000)
  })

  it("09. Senaryo 8: Farklı indirim oranları (%50, %40, %30, %60) -> 3.240 TL", () => {
    const p1 = makeProduct({ id: "p1", regularPriceKurus: 150000, minimumSellingPriceKurus: 50000, campaignDiscountPercentage: 50 })
    const p2 = makeProduct({ id: "p2", regularPriceKurus: 120000, minimumSellingPriceKurus: 50000, campaignDiscountPercentage: 40 })
    const p3 = makeProduct({ id: "p3", regularPriceKurus: 100000, minimumSellingPriceKurus: 50000, campaignDiscountPercentage: 30 })
    const p4 = makeProduct({
      id: "p4",
      regularPriceKurus: 80000,
      minimumSellingPriceKurus: 20000,
      campaignDiscountPercentage: 60,
      canUnlockCampaign: false,
    })
    const res = calculateCartPricing([
      { variantId: "v1", product: p1, size: "S", color: "A", quantity: 1 },
      { variantId: "v2", product: p2, size: "M", color: "B", quantity: 1 },
      { variantId: "v3", product: p3, size: "L", color: "C", quantity: 1 },
      { variantId: "v4", product: p4, size: "XL", color: "D", quantity: 1 },
    ])
    expect(res.finalSubtotalKurus).toBe(324000)
  })

  it("10. Senaryo 9: 999,99 TL (99.999 krş) kampanyayı açmaz; 1.000,00 TL (100.000 krş) açar", () => {
    const p999 = makeProduct({ id: "p999", regularPriceKurus: 99999 })
    const p1000 = makeProduct({ id: "p1000", regularPriceKurus: 100000 })
    expect(
      calculateCartPricing([{ variantId: "v1", product: p999, size: "S", color: "A", quantity: 1 }])
        .campaignActive
    ).toBe(false)
    expect(
      calculateCartPricing([{ variantId: "v2", product: p1000, size: "S", color: "A", quantity: 1 }])
        .campaignActive
    ).toBe(true)
  })

  it("11. Senaryo 10: Adet sınırı yok — 20 adet ürün eklendiğinde 19 adet indirim alır", () => {
    const p = makeProduct({ id: "p20", regularPriceKurus: 120000, campaignDiscountPercentage: 50 })
    const res = calculateCartPricing([
      { variantId: "v20", product: p, size: "M", color: "Siyah", quantity: 20 },
    ])
    expect(res.totalQuantity).toBe(20)
    expect(res.lines[0].fullPriceQty).toBe(1)
    expect(res.lines[0].discountedQty).toBe(19)
    expect(res.finalSubtotalKurus).toBe(120000 + 19 * 60000)
  })

  it("12. Minimum satış fiyatı koruması: 1.200 TL %70 = 360 TL ama min 550 TL -> 550 TL uygulanır", () => {
    const p = makeProduct({
      id: "floor",
      regularPriceKurus: 120000,
      minimumSellingPriceKurus: 55000,
      campaignDiscountPercentage: 70,
    })
    const unit = computeProtectedUnitDiscount(p)
    expect(unit.discountedUnitPriceKurus).toBe(55000)
    expect(unit.floorProtected).toBe(true)
  })

  it("13. Minimum satış fiyatı eksik (null) ise indirim uygulanmaz", () => {
    const p = makeProduct({
      id: "null-min",
      regularPriceKurus: 120000,
      minimumSellingPriceKurus: null,
      campaignDiscountPercentage: 50,
    })
    const unit = computeProtectedUnitDiscount(p)
    expect(unit.discountAllowed).toBe(false)
    expect(unit.discountedUnitPriceKurus).toBe(120000)
  })

  it("14. Minimum satış fiyatı normal fiyattan yüksekse indirim engellenir", () => {
    const p = makeProduct({
      id: "bad-min",
      regularPriceKurus: 100000,
      minimumSellingPriceKurus: 120000,
      campaignDiscountPercentage: 50,
    })
    const unit = computeProtectedUnitDiscount(p)
    expect(unit.discountAllowed).toBe(false)
    expect(unit.discountedUnitPriceKurus).toBe(100000)
  })

  it("15. Ürün ekleme sırasından bağımsızlık (A+B+C === C+A+B)", () => {
    const a = makeProduct({ id: "a", regularPriceKurus: 180000, minimumSellingPriceKurus: 80000, campaignDiscountPercentage: 50 })
    const b = makeProduct({ id: "b", regularPriceKurus: 120000, minimumSellingPriceKurus: 50000, campaignDiscountPercentage: 40 })
    const c = makeProduct({ id: "c", regularPriceKurus: 70000, minimumSellingPriceKurus: 25000, campaignDiscountPercentage: 60, canUnlockCampaign: false })
    const r1 = calculateCartPricing([
      { variantId: "va", product: a, size: "S", color: "A", quantity: 1 },
      { variantId: "vb", product: b, size: "M", color: "B", quantity: 1 },
      { variantId: "vc", product: c, size: "L", color: "C", quantity: 1 },
    ])
    const r2 = calculateCartPricing([
      { variantId: "vc", product: c, size: "L", color: "C", quantity: 1 },
      { variantId: "va", product: a, size: "S", color: "A", quantity: 1 },
      { variantId: "vb", product: b, size: "M", color: "B", quantity: 1 },
    ])
    expect(r1.finalSubtotalKurus).toBe(r2.finalSubtotalKurus)
    expect(r1.totalSavingsKurus).toBe(r2.totalSavingsKurus)
  })

  it("16. Eşit en yüksek fiyatta müşteriye en avantajlı seçim (düşük indirimli ürün tam fiyatta kalır)", () => {
    const p30 = makeProduct({ id: "p30", regularPriceKurus: 120000, campaignDiscountPercentage: 30 })
    const p60 = makeProduct({ id: "p60", regularPriceKurus: 120000, campaignDiscountPercentage: 60 })
    const res = calculateCartPricing([
      { variantId: "v60", product: p60, size: "S", color: "A", quantity: 1 },
      { variantId: "v30", product: p30, size: "M", color: "B", quantity: 1 },
    ])
    // p30 tam fiyat (1200), p60 %60 indirim (480) = 1680 TL (müşteri lehine)
    expect(res.unlockerVariantId).toBe("v30")
    expect(res.finalSubtotalKurus).toBe(168000)
  })

  it("17. Eşit fiyat ve eşit indirimde sabit variantId ile kararlı seçim", () => {
    const p1 = makeProduct({ id: "p1", regularPriceKurus: 120000, campaignDiscountPercentage: 50 })
    const p2 = makeProduct({ id: "p2", regularPriceKurus: 120000, campaignDiscountPercentage: 50 })
    const r1 = calculateCartPricing([
      { variantId: "v-b", product: p2, size: "M", color: "B", quantity: 1 },
      { variantId: "v-a", product: p1, size: "S", color: "A", quantity: 1 },
    ])
    const r2 = calculateCartPricing([
      { variantId: "v-a", product: p1, size: "S", color: "A", quantity: 1 },
      { variantId: "v-b", product: p2, size: "M", color: "B", quantity: 1 },
    ])
    expect(r1.unlockerVariantId).toBe(r2.unlockerVariantId)
  })

  it("18. Dinamik fiyat önizlemesi: 1.200 TL sepetteyken 2.500 TL mont eklenirse net etki +1.900 TL", () => {
    const takim = makeProduct({ id: "takim", regularPriceKurus: 120000, campaignDiscountPercentage: 50 })
    const mont = makeProduct({ id: "mont", regularPriceKurus: 250000, minimumSellingPriceKurus: 100000, campaignDiscountPercentage: 50 })
    const sim = simulateAddToCart(
      [{ variantId: "vt", product: takim, size: "M", color: "Siyah", quantity: 1 }],
      mont
    )
    expect(sim.becomesNewUnlocker).toBe(true)
    expect(sim.deltaTotalKurus).toBe(190000)
    expect(sim.previousUnlockerSavingsKurus).toBe(60000)
  })

  it("19. Kampanya dışı ürün (campaignEnabled: false) normal fiyatla kalır", () => {
    const p1 = makeProduct({ id: "p1", regularPriceKurus: 120000 })
    const pOut = makeProduct({
      id: "p-out",
      regularPriceKurus: 90000,
      campaignEnabled: false,
      canUnlockCampaign: false,
      canReceiveDiscount: false,
    })
    const res = calculateCartPricing([
      { variantId: "v1", product: p1, size: "M", color: "Siyah", quantity: 1 },
      { variantId: "v-out", product: pOut, size: "S", color: "Bej", quantity: 1 },
    ])
    expect(res.finalSubtotalKurus).toBe(210000)
  })

  it("20. canUnlockCampaign: false olan 1.500 TL ürün kampanyayı açmaz", () => {
    const p = makeProduct({
      id: "no-unlock",
      regularPriceKurus: 150000,
      canUnlockCampaign: false,
    })
    const res = calculateCartPricing([
      { variantId: "v1", product: p, size: "M", color: "Siyah", quantity: 1 },
    ])
    expect(res.campaignActive).toBe(false)
  })

  it("21. Kampanya pasif (enabled: false) iken hiçbir ürün indirim almaz", () => {
    const p1 = makeProduct({ id: "p1", regularPriceKurus: 120000 })
    const p2 = makeProduct({ id: "p2", regularPriceKurus: 80000 })
    const res = calculateCartPricing(
      [
        { variantId: "v1", product: p1, size: "S", color: "A", quantity: 1 },
        { variantId: "v2", product: p2, size: "M", color: "B", quantity: 1 },
      ],
      { ...DEFAULT_CAMPAIGN_CONFIG, enabled: false }
    )
    expect(res.campaignActive).toBe(false)
    expect(res.finalSubtotalKurus).toBe(200000)
  })

  it("22. Başlangıç tarihi gelecekte olan kampanya açılmaz", () => {
    const p1 = makeProduct({ id: "p1", regularPriceKurus: 120000 })
    const res = calculateCartPricing(
      [{ variantId: "v1", product: p1, size: "S", color: "A", quantity: 2 }],
      { ...DEFAULT_CAMPAIGN_CONFIG, startDate: "2099-01-01T00:00:00Z" }
    )
    expect(res.campaignActive).toBe(false)
  })

  it("23. Bitiş tarihi geçmiş olan kampanya açılmaz", () => {
    const p1 = makeProduct({ id: "p1", regularPriceKurus: 120000 })
    const res = calculateCartPricing(
      [{ variantId: "v1", product: p1, size: "S", color: "A", quantity: 2 }],
      { ...DEFAULT_CAMPAIGN_CONFIG, endDate: "2020-01-01T00:00:00Z" }
    )
    expect(res.campaignActive).toBe(false)
  })

  it("24. Gerçek maksimum indirim oranı yalnızca stoklu ürünlerden hesaplanır", () => {
    const pStocked = makeProduct({
      id: "s1",
      regularPriceKurus: 100000,
      minimumSellingPriceKurus: 50000,
      campaignDiscountPercentage: 50,
      variants: [{ id: "vs1", size: "M", color: "A", colorHex: "#000", sku: "S1", stock: 2 }],
    })
    const pOutOfStock = makeProduct({
      id: "s2",
      regularPriceKurus: 100000,
      minimumSellingPriceKurus: 30000,
      campaignDiscountPercentage: 70,
      variants: [{ id: "vs2", size: "M", color: "A", colorHex: "#000", sku: "S2", stock: 0 }],
    })
    expect(getRealMaxDiscountPercentage([pStocked, pOutOfStock])).toBe(50)
  })

  it("25. Ücretsiz kargo limiti indirim sonrası tutara göre hesaplanır", () => {
    const p1 = makeProduct({ id: "p1", regularPriceKurus: 120000, campaignDiscountPercentage: 50 })
    const p2 = makeProduct({ id: "p2", regularPriceKurus: 120000, campaignDiscountPercentage: 50 })
    // Normal toplam 2.400 TL (> 2.000), ama indirim sonrası 1.800 TL (< 2.000) -> kargo 99 TL
    const res = calculateCartPricing([
      { variantId: "v1", product: p1, size: "S", color: "A", quantity: 1 },
      { variantId: "v2", product: p2, size: "M", color: "B", quantity: 1 },
    ])
    expect(res.finalSubtotalKurus).toBe(180000)
    expect(res.shippingFeeKurus).toBe(9900)
    expect(res.freeShippingRemainingKurus).toBe(20000)
  })

  it("26. İndirim sonrası toplam 2.000 TL ve üzeri ise kargo ücretsiz (0 TL)", () => {
    const p1 = makeProduct({ id: "p1", regularPriceKurus: 150000, campaignDiscountPercentage: 50 })
    const p2 = makeProduct({ id: "p2", regularPriceKurus: 120000, campaignDiscountPercentage: 50 })
    const res = calculateCartPricing([
      { variantId: "v1", product: p1, size: "S", color: "A", quantity: 1 },
      { variantId: "v2", product: p2, size: "M", color: "B", quantity: 1 },
    ])
    expect(res.finalSubtotalKurus).toBe(210000)
    expect(res.shippingFeeKurus).toBe(0)
  })

  it("27. Negatif veya sıfır adetli satırlar güvenli şekilde yok sayılır", () => {
    const p1 = makeProduct({ id: "p1", regularPriceKurus: 120000 })
    const res = calculateCartPricing([
      { variantId: "v1", product: p1, size: "S", color: "A", quantity: 0 },
      { variantId: "v2", product: p1, size: "M", color: "A", quantity: -3 },
    ])
    expect(res.totalQuantity).toBe(0)
    expect(res.finalSubtotalKurus).toBe(0)
  })

  it("28. Boş sepet için tüm toplamlar ve indirimler sıfır döner", () => {
    const res = calculateCartPricing([])
    expect(res.campaignActive).toBe(false)
    expect(res.finalSubtotalKurus).toBe(0)
    expect(res.totalSavingsKurus).toBe(0)
    expect(res.shippingFeeKurus).toBe(0)
  })

  it("29. canReceiveDiscount: false olan ürün kampanya açıkken bile indirim almaz", () => {
    const p1 = makeProduct({ id: "p1", regularPriceKurus: 120000 })
    const pNoDisc = makeProduct({
      id: "p2",
      regularPriceKurus: 100000,
      canReceiveDiscount: false,
    })
    const res = calculateCartPricing([
      { variantId: "v1", product: p1, size: "S", color: "A", quantity: 1 },
      { variantId: "v2", product: pNoDisc, size: "M", color: "B", quantity: 1 },
    ])
    expect(res.campaignActive).toBe(true)
    expect(res.finalSubtotalKurus).toBe(220000)
  })

  it("30. Dinamik minimum başlangıç limiti (1.500 TL) admin tarafından artırıldığında 1.200 TL açmaz", () => {
    const p1200 = makeProduct({ id: "p12", regularPriceKurus: 120000 })
    const res = calculateCartPricing(
      [{ variantId: "v1", product: p1200, size: "S", color: "A", quantity: 2 }],
      { ...DEFAULT_CAMPAIGN_CONFIG, minUnlockPriceKurus: 150000 }
    )
    expect(res.campaignActive).toBe(false)
    expect(res.finalSubtotalKurus).toBe(240000)
  })
})
