import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { DYNAMIC_CAMPAIGN_MODULE } from "../../../modules/dynamic-campaign"
import type DynamicCampaignModuleService from "../../../modules/dynamic-campaign/service"

/**
 * GET /store/campaign
 * Public active campaign configuration. NEVER returns cost_price or margin data.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve<DynamicCampaignModuleService>(
    DYNAMIC_CAMPAIGN_MODULE
  )
  const [campaign] = await service.listDynamicCampaigns({ is_active: true })

  if (!campaign) {
    return res.json({ campaign: null, active: false })
  }

  const rules = await service.listDynamicCampaignProducts({
    campaign_id: campaign.id,
    campaign_enabled: true,
  })

  // Compute real max discount from actual protected rules
  let realMaxDiscount = 0
  const publicRules = rules.map((r) => {
    const { applied_discount_percentage, final_price } =
      service.computeProtectedPrice(
        r.regular_price,
        r.minimum_selling_price,
        r.discount_percentage
      )
    if (r.can_receive_discount && applied_discount_percentage > realMaxDiscount) {
      realMaxDiscount = applied_discount_percentage
    }
    return {
      product_id: r.product_id,
      variant_id: r.variant_id,
      regular_price: r.regular_price,
      discounted_price: final_price,
      applied_discount_percentage,
      can_unlock_campaign: r.can_unlock_campaign,
      can_receive_discount: r.can_receive_discount,
    }
  })

  res.setHeader("Cache-Control", "no-store")
  return res.json({
    active: true,
    campaign: {
      id: campaign.id,
      name: campaign.name,
      min_unlock_price: campaign.min_unlock_price,
      real_max_discount_percentage: realMaxDiscount,
      start_date: campaign.start_date,
      end_date: campaign.end_date,
      allow_coupon_stacking: campaign.allow_coupon_stacking,
      animation_enabled: campaign.animation_enabled,
      description: campaign.description,
    },
    rules: publicRules,
  })
}
