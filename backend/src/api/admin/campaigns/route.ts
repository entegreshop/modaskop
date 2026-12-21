import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { DYNAMIC_CAMPAIGN_MODULE } from "../../../modules/dynamic-campaign"
import type DynamicCampaignModuleService from "../../../modules/dynamic-campaign/service"

/**
 * GET /admin/campaigns
 * POST /admin/campaigns
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve<DynamicCampaignModuleService>(
    DYNAMIC_CAMPAIGN_MODULE
  )
  const campaigns = await service.listDynamicCampaigns({})
  return res.json({ campaigns })
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve<DynamicCampaignModuleService>(
    DYNAMIC_CAMPAIGN_MODULE
  )
  const body = (req.body || {}) as Record<string, unknown>

  const created = await service.createDynamicCampaigns({
    name: String(body.name || "MODASKOP Dinamik Kampanya"),
    is_active: body.is_active !== false,
    min_unlock_price: Math.max(0, Number(body.min_unlock_price ?? 100000)),
    default_discount_percentage: Math.min(
      90,
      Math.max(0, Number(body.default_discount_percentage ?? 50))
    ),
    max_discount_percentage: Math.min(
      90,
      Math.max(0, Number(body.max_discount_percentage ?? 70))
    ),
    allow_coupon_stacking: Boolean(body.allow_coupon_stacking ?? false),
    animation_enabled: body.animation_enabled !== false,
    description: body.description ? String(body.description) : null,
  })

  await service.createDynamicCampaignAuditLogs({
    campaign_id: created.id,
    actor: "admin",
    action: "campaign_created",
    summary: `Kampanya oluşturuldu: ${created.name}`,
    payload: { min_unlock_price: created.min_unlock_price },
  })

  return res.status(201).json({ campaign: created })
}
