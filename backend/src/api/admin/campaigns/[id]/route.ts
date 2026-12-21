import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { DYNAMIC_CAMPAIGN_MODULE } from "../../../../modules/dynamic-campaign"
import type DynamicCampaignModuleService from "../../../../modules/dynamic-campaign/service"

/**
 * POST /admin/campaigns/:id
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const { id } = req.params
  const service = req.scope.resolve<DynamicCampaignModuleService>(
    DYNAMIC_CAMPAIGN_MODULE
  )
  const body = (req.body || {}) as Record<string, unknown>

  const updated = await service.updateDynamicCampaigns({
    id,
    ...(body.name !== undefined ? { name: String(body.name) } : {}),
    ...(body.is_active !== undefined ? { is_active: Boolean(body.is_active) } : {}),
    ...(body.min_unlock_price !== undefined
      ? { min_unlock_price: Math.max(0, Number(body.min_unlock_price)) }
      : {}),
    ...(body.default_discount_percentage !== undefined
      ? { default_discount_percentage: Number(body.default_discount_percentage) }
      : {}),
    ...(body.max_discount_percentage !== undefined
      ? { max_discount_percentage: Number(body.max_discount_percentage) }
      : {}),
    ...(body.allow_coupon_stacking !== undefined
      ? { allow_coupon_stacking: Boolean(body.allow_coupon_stacking) }
      : {}),
    ...(body.animation_enabled !== undefined
      ? { animation_enabled: Boolean(body.animation_enabled) }
      : {}),
  })

  await service.createDynamicCampaignAuditLogs({
    campaign_id: id,
    actor: "admin",
    action: "campaign_updated",
    summary: `Kampanya güncellendi (${id})`,
    payload: body,
  })

  return res.json({ campaign: updated })
}
