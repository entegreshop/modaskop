import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { DYNAMIC_CAMPAIGN_MODULE } from "../../../../modules/dynamic-campaign"
import type DynamicCampaignModuleService from "../../../../modules/dynamic-campaign/service"

/**
 * POST /store/campaign/preview
 * Evaluates a cart payload server-side and returns exact protected totals.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve<DynamicCampaignModuleService>(
    DYNAMIC_CAMPAIGN_MODULE
  )
  const [campaign] = await service.listDynamicCampaigns({ is_active: true })
  const body = (req.body || {}) as {
    items?: Array<{
      variant_id: string
      product_id: string
      quantity: number
      regular_price: number
      in_stock?: boolean
    }>
  }

  if (!campaign) {
    return res.status(200).json({ unlocked: false, total_discount: 0, lines: [] })
  }

  const rules = await service.listDynamicCampaignProducts({
    campaign_id: campaign.id,
  })
  const ruleMap = new Map(rules.map((r) => [r.product_id, r]))

  const result = service.calculateCartAdjustments(
    campaign.min_unlock_price,
    (body.items || []).map((item) => {
      const rule = ruleMap.get(item.product_id)
      return {
        variant_id: item.variant_id,
        product_id: item.product_id,
        quantity: Math.max(0, Math.floor(item.quantity || 0)),
        regular_price: item.regular_price,
        minimum_selling_price: rule?.minimum_selling_price ?? null,
        discount_percentage: rule?.discount_percentage ?? 0,
        campaign_enabled: rule?.campaign_enabled ?? false,
        can_unlock_campaign: rule?.can_unlock_campaign ?? false,
        can_receive_discount: rule?.can_receive_discount ?? false,
        in_stock: item.in_stock !== false,
      }
    })
  )

  res.setHeader("Cache-Control", "no-store")
  return res.json(result)
}
