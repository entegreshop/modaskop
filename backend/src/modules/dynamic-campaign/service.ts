import { MedusaService } from "@medusajs/framework/utils";
import {
  DynamicCampaign,
  DynamicCampaignAuditLog,
  DynamicCampaignProduct,
} from "./models/campaign";

export interface CartQuoteLineInput {
  variant_id: string;
  product_id: string;
  quantity: number;
  regular_price_kurus: number;
  minimum_selling_price_kurus: number | null;
  campaign_discount_percentage: number;
  campaign_enabled: boolean;
  can_unlock_campaign: boolean;
  can_receive_discount: boolean;
}

class DynamicCampaignModuleService extends MedusaService({
  DynamicCampaign,
  DynamicCampaignProduct,
  DynamicCampaignAuditLog,
}) {
  /**
   * Minimum satış fiyatı korumalı birim indirim hesabı (Bölüm 12).
   * Maliyet verisi döndürülmez; Store API güvenlidir.
   */
  computeProtectedPrice(
    line: Pick<
      CartQuoteLineInput,
      | "regular_price_kurus"
      | "minimum_selling_price_kurus"
      | "campaign_discount_percentage"
      | "campaign_enabled"
      | "can_receive_discount"
      | "can_unlock_campaign"
    >,
    minUnlockPriceKurus: number,
    campaignEnabled: boolean
  ) {
    const regular = Math.max(0, Math.round(line.regular_price_kurus));
    const canUnlock =
      campaignEnabled &&
      line.campaign_enabled &&
      line.can_unlock_campaign &&
      regular >= minUnlockPriceKurus;

    const minSell = line.minimum_selling_price_kurus;
    const validMin =
      typeof minSell === "number" && Number.isFinite(minSell) && minSell > 0 && minSell <= regular;

    if (
      !campaignEnabled ||
      !line.campaign_enabled ||
      !line.can_receive_discount ||
      !validMin ||
      line.campaign_discount_percentage <= 0
    ) {
      return {
        regular_price_kurus: regular,
        discounted_price_kurus: regular,
        effective_discount_pct: 0,
        discount_allowed: false,
        can_unlock: canUnlock,
      };
    }

    const rawDiscounted = Math.round(
      regular * (1 - Math.min(90, Math.max(0, line.campaign_discount_percentage)) / 100)
    );
    const finalPrice = Math.min(regular, Math.max(rawDiscounted, Math.round(minSell)));
    const pct = regular > 0 ? Math.round(((regular - finalPrice) / regular) * 100) : 0;

    return {
      regular_price_kurus: regular,
      discounted_price_kurus: finalPrice,
      effective_discount_pct: pct,
      discount_allowed: finalPrice < regular,
      can_unlock: canUnlock,
    };
  }

  /**
   * Deterministik, sıradan bağımsız dinamik sepet kampanya hesaplayıcı (Bölüm 10 & 11).
   */
  calculateCartAdjustments(
    items: CartQuoteLineInput[],
    minUnlockPriceKurus = 100000,
    campaignEnabled = true
  ) {
    const valid = items.filter((i) => i.quantity > 0);
    const candidates = valid
      .map((item) => ({
        item,
        calc: this.computeProtectedPrice(item, minUnlockPriceKurus, campaignEnabled),
      }))
      .filter((x) => x.calc.can_unlock);

    let unlockerVariantId: string | null = null;
    if (candidates.length > 0) {
      const maxPrice = Math.max(...candidates.map((c) => c.calc.regular_price_kurus));
      const top = candidates
        .filter((c) => c.calc.regular_price_kurus === maxPrice)
        .sort((a, b) => {
          const lossA = a.calc.regular_price_kurus - a.calc.discounted_price_kurus;
          const lossB = b.calc.regular_price_kurus - b.calc.discounted_price_kurus;
          if (lossA !== lossB) return lossA - lossB;
          return a.item.variant_id.localeCompare(b.item.variant_id);
        });
      unlockerVariantId = top[0].item.variant_id;
    }

    const active = unlockerVariantId !== null;
    let regularSubtotal = 0;
    let finalSubtotal = 0;

    const adjustments = valid.map((item) => {
      const qty = Math.floor(item.quantity);
      const calc = this.computeProtectedPrice(item, minUnlockPriceKurus, campaignEnabled);
      const isUnlocker = active && item.variant_id === unlockerVariantId;
      const fullQty = active && calc.discount_allowed ? (isUnlocker ? 1 : 0) : qty;
      const discQty = Math.max(0, qty - fullQty);
      const lineRegular = calc.regular_price_kurus * qty;
      const lineFinal = fullQty * calc.regular_price_kurus + discQty * calc.discounted_price_kurus;
      const discountAmount = Math.max(0, lineRegular - lineFinal);

      regularSubtotal += lineRegular;
      finalSubtotal += lineFinal;

      return {
        variant_id: item.variant_id,
        product_id: item.product_id,
        quantity: qty,
        full_price_qty: fullQty,
        discounted_qty: discQty,
        is_unlocker: isUnlocker,
        regular_unit_price_kurus: calc.regular_price_kurus,
        discounted_unit_price_kurus: calc.discounted_price_kurus,
        adjustment_amount_kurus: discountAmount,
        line_final_total_kurus: lineFinal,
      };
    });

    return {
      campaign_active: active,
      unlocker_variant_id: unlockerVariantId,
      regular_subtotal_kurus: regularSubtotal,
      final_subtotal_kurus: finalSubtotal,
      total_savings_kurus: Math.max(0, regularSubtotal - finalSubtotal),
      adjustments,
    };
  }
}

export default DynamicCampaignModuleService;
