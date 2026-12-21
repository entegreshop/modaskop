import { model } from "@medusajs/framework/utils";

export const DynamicCampaign = model.define("modaskop_campaign", {
  id: model.id().primaryKey(),
  name: model.text(),
  enabled: model.boolean().default(true),
  start_date: model.dateTime().nullable(),
  end_date: model.dateTime().nullable(),
  min_unlock_price_kurus: model.number().default(100000), // 1.000 TL
  default_discount_percentage: model.number().default(50),
  max_discount_percentage: model.number().default(70),
  allow_coupon_stacking: model.boolean().default(false),
  animation_enabled: model.boolean().default(true),
  description: model.text().nullable(),
  shipping_fee_kurus: model.number().default(9900),
  free_shipping_threshold_kurus: model.number().default(200000),
  cod_fee_kurus: model.number().default(4900),
});

export const DynamicCampaignProduct = model.define("modaskop_campaign_product", {
  id: model.id().primaryKey(),
  campaign_id: model.text(),
  product_id: model.text(),
  variant_id: model.text().nullable(),
  cost_price_kurus: model.number().default(0),
  regular_price_kurus: model.number().default(0),
  minimum_selling_price_kurus: model.number().nullable(),
  campaign_discount_percentage: model.number().default(0),
  campaign_enabled: model.boolean().default(true),
  can_unlock_campaign: model.boolean().default(false),
  can_receive_discount: model.boolean().default(true),
  minimum_profit_amount_kurus: model.number().default(0),
  minimum_profit_percentage: model.number().default(0),
  campaign_start_date: model.dateTime().nullable(),
  campaign_end_date: model.dateTime().nullable(),
});

export const DynamicCampaignAuditLog = model.define("modaskop_campaign_audit_log", {
  id: model.id().primaryKey(),
  campaign_id: model.text(),
  actor: model.text().default("admin"),
  action: model.text(),
  summary: model.text(),
  payload_json: model.json().nullable(),
});
