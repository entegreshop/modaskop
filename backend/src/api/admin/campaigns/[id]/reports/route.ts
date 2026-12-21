import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { DYNAMIC_CAMPAIGN_MODULE } from "../../../../../modules/dynamic-campaign"
import type DynamicCampaignModuleService from "../../../../../modules/dynamic-campaign/service"

/**
 * GET /admin/campaigns/:id/reports
 * Returns real campaign audit logs and product floor protection summary.
 * Never fabricates statistics.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { id } = req.params
  const service = req.scope.resolve<DynamicCampaignModuleService>(
    DYNAMIC_CAMPAIGN_MODULE
  )

  const [products, auditLogs] = await Promise.all([
    service.listDynamicCampaignProducts({ campaign_id: id }),
    service.listDynamicCampaignAuditLogs({ campaign_id: id }),
  ])

  const activeCount = products.filter((p) => p.campaign_enabled).length
  const unlockersCount = products.filter((p) => p.can_unlock_campaign).length
  const invalidMinPriceCount = products.filter(
    (p) => p.minimum_selling_price > p.regular_price
  ).length

  return res.json({
    campaign_id: id,
    summary: {
      total_configured_products: products.length,
      active_campaign_products: activeCount,
      unlock_eligible_products: unlockersCount,
      invalid_min_price_products: invalidMinPriceCount,
    },
    audit_logs: auditLogs.slice(0, 50),
  })
}
