import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { DYNAMIC_CAMPAIGN_MODULE } from "../../../../modules/dynamic-campaign"
import type DynamicCampaignModuleService from "../../../../modules/dynamic-campaign/service"

/**
 * POST /store/campaign/quotes
 * Batch price simulation for a list of candidate products given the current cart.
 * Avoids N+1 API calls on product grids.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve<DynamicCampaignModuleService>(
    DYNAMIC_CAMPAIGN_MODULE
  )
  const [campaign] = await service.listDynamicCampaigns({ is_active: true })
  const body = (req.body || {}) as {
    cart_items?: Array<{
      variant_id: string
      product_id: string
      quantity: number
      regular_price: number
    }>
    candidate_product_ids?: string[]
  }

  if (!campaign) {
    return res.json({ quotes: {} })
  }

  const rules = await service.listDynamicCampaignProducts({
    campaign_id: campaign.id,
  })
  const ruleMap = new Map(rules.map((r) => [r.product_id, r]))

  const baseCart = (body.cart_items || []).map((item) => {
    const rule = ruleMap.get(item.product_id)
    return {
      variant_id: item.variant_id,
      product_id: item.product_id,
      quantity: item.quantity,
      regular_price: item.regular_price,
      minimum_selling_price: rule?.minimum_selling_price ?? null,
      discount_percentage: rule?.discount_percentage ?? 0,
      campaign_enabled: rule?.campaign_enabled ?? false,
      can_unlock_campaign: rule?.can_unlock_campaign ?? false,
      can_receive_discount: rule?.can_receive_discount ?? false,
      in_stock: true,
    }
  })

  const before = service.calculateCartAdjustments(campaign.min_unlock_price, baseCart)
  const quotes: Record<
    string,
    {
      cart_delta: number
      becomes_anchor: boolean
      new_unlocked: boolean
      new_total_discount: number
    }
  > = {}

  for (const pid of body.candidate_product_ids || []) {
    const rule = ruleMap.get(pid)
    if (!rule) continue
    const after = service.calculateCartAdjustments(campaign.min_unlock_price, [
      ...baseCart,
      {
        variant_id: `sim-${pid}`,
        product_id: pid,
        quantity: 1,
        regular_price: rule.regular_price,
        minimum_selling_price: rule.minimum_selling_price,
        discount_percentage: rule.discount_percentage,
        campaign_enabled: rule.campaign_enabled,
        can_unlock_campaign: rule.can_unlock_campaign,
        can_receive_discount: rule.can_receive_discount,
        in_stock: true,
      },
    ])
    quotes[pid] = {
      cart_delta: after.final_subtotal - before.final_subtotal,
      becomes_anchor: after.anchor_variant_id === `sim-${pid}`,
      new_unlocked: after.unlocked,
      new_total_discount: after.total_discount,
    }
  }

  res.setHeader("Cache-Control", "no-store")
  return res.json({ unlocked: before.unlocked, quotes })
}
