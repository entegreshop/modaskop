import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { DYNAMIC_CAMPAIGN_MODULE } from "../../../../../modules/dynamic-campaign"
import type DynamicCampaignModuleService from "../../../../../modules/dynamic-campaign/service"

/**
 * GET /admin/campaigns/:id/products
 * POST /admin/campaigns/:id/products
 * Enforces minimum_selling_price validation before persisting.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { id } = req.params
  const service = req.scope.resolve<DynamicCampaignModuleService>(
    DYNAMIC_CAMPAIGN_MODULE
  )
  const products = await service.listDynamicCampaignProducts({ campaign_id: id })
  return res.json({ products })
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const { id } = req.params
  const service = req.scope.resolve<DynamicCampaignModuleService>(
    DYNAMIC_CAMPAIGN_MODULE
  )
  const body = (req.body || {}) as {
    product_id: string
    variant_id?: string | null
    cost_price: number
    regular_price: number
    minimum_selling_price: number
    discount_percentage: number
    campaign_enabled?: boolean
    can_unlock_campaign?: boolean
    can_receive_discount?: boolean
  }

  if (body.minimum_selling_price > body.regular_price) {
    return res.status(400).json({
      error:
        "Minimum satış fiyatı normal satış fiyatından yüksek olamaz. Kampanyaya dahil edilmesi engellendi.",
    })
  }

  const created = await service.createDynamicCampaignProducts({
    campaign_id: id,
    product_id: body.product_id,
    variant_id: body.variant_id ?? null,
    cost_price: Math.max(0, Math.round(body.cost_price)),
    regular_price: Math.max(0, Math.round(body.regular_price)),
    minimum_selling_price: Math.max(0, Math.round(body.minimum_selling_price)),
    discount_percentage: Math.min(90, Math.max(0, Math.round(body.discount_percentage))),
    campaign_enabled: body.campaign_enabled !== false,
    can_unlock_campaign: Boolean(body.can_unlock_campaign),
    can_receive_discount: body.can_receive_discount !== false,
  })

  await service.createDynamicCampaignAuditLogs({
    campaign_id: id,
    actor: "admin",
    action: "product_rule_saved",
    summary: `Ürün kampanya kuralı kaydedildi: ${body.product_id} (%${body.discount_percentage})`,
    payload: { product_id: body.product_id, discount_percentage: body.discount_percentage },
  })

  return res.status(201).json({ product: created })
}
