import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { DYNAMIC_CAMPAIGN_MODULE } from "../../../../modules/dynamic-campaign"
import type DynamicCampaignModuleService from "../../../../modules/dynamic-campaign/service"

/**
 * GET /store/campaign/status
 * Lightweight status endpoint for sticky bar & storefront hydration.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve<DynamicCampaignModuleService>(
    DYNAMIC_CAMPAIGN_MODULE
  )
  const [campaign] = await service.listDynamicCampaigns({ is_active: true })

  res.setHeader("Cache-Control", "no-store")
  return res.json({
    active: Boolean(campaign),
    campaign_id: campaign?.id ?? null,
    min_unlock_price: campaign?.min_unlock_price ?? 100000,
    animation_enabled: campaign?.animation_enabled ?? true,
  })
}
