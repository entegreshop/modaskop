import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { DYNAMIC_CAMPAIGN_MODULE } from "../modules/dynamic-campaign"
import type DynamicCampaignModuleService from "../modules/dynamic-campaign/service"

export interface ApplyDynamicCampaignInput {
  cart_id: string
  items: Array<{
    line_item_id: string
    variant_id: string
    product_id: string
    quantity: number
    unit_price: number
    in_stock: boolean
  }>
}

/**
 * Idempotent step: computes dynamic campaign adjustments for the cart.
 * Only touches adjustments tagged with MODASKOP_DYNAMIC_CAMPAIGN, leaving
 * unrelated Medusa promotion adjustments intact.
 */
const computeCampaignAdjustmentsStep = createStep(
  "compute-modaskop-campaign-adjustments",
  async (input: ApplyDynamicCampaignInput, { container }) => {
    const campaignService = container.resolve<DynamicCampaignModuleService>(
      DYNAMIC_CAMPAIGN_MODULE
    )

    const [activeCampaign] = await campaignService.listDynamicCampaigns({
      is_active: true,
    })

    if (!activeCampaign) {
      return new StepResponse({
        cart_id: input.cart_id,
        unlocked: false,
        campaign_id: null,
        total_discount: 0,
        adjustments: [] as Array<{
          line_item_id: string
          code: string
          amount: number
          description: string
        }>,
      })
    }

    const now = new Date()
    if (activeCampaign.start_date && now < new Date(activeCampaign.start_date)) {
      return new StepResponse({
        cart_id: input.cart_id,
        unlocked: false,
        campaign_id: activeCampaign.id,
        total_discount: 0,
        adjustments: [],
      })
    }
    if (activeCampaign.end_date && now > new Date(activeCampaign.end_date)) {
      return new StepResponse({
        cart_id: input.cart_id,
        unlocked: false,
        campaign_id: activeCampaign.id,
        total_discount: 0,
        adjustments: [],
      })
    }

    const rules = await campaignService.listDynamicCampaignProducts({
      campaign_id: activeCampaign.id,
    })
    const ruleByProduct = new Map(rules.map((r) => [r.product_id, r]))

    const calc = campaignService.calculateCartAdjustments(
      activeCampaign.min_unlock_price,
      input.items.map((item) => {
        const rule = ruleByProduct.get(item.product_id)
        return {
          variant_id: item.variant_id,
          product_id: item.product_id,
          quantity: item.quantity,
          regular_price: item.unit_price,
          minimum_selling_price: rule?.minimum_selling_price ?? null,
          discount_percentage: rule?.discount_percentage ?? 0,
          campaign_enabled: rule?.campaign_enabled ?? false,
          can_unlock_campaign: rule?.can_unlock_campaign ?? false,
          can_receive_discount: rule?.can_receive_discount ?? false,
          in_stock: item.in_stock,
        }
      })
    )

    const adjustments = calc.lines
      .filter((l) => l.line_discount > 0)
      .map((l) => {
        const line = input.items.find((i) => i.variant_id === l.variant_id)
        return {
          line_item_id: line?.line_item_id ?? l.variant_id,
          code: "MODASKOP_DYNAMIC_CAMPAIGN",
          amount: l.line_discount,
          description: `${activeCampaign.name} (%${l.applied_discount_percentage})`,
        }
      })

    return new StepResponse({
      cart_id: input.cart_id,
      unlocked: calc.unlocked,
      campaign_id: activeCampaign.id,
      total_discount: calc.total_discount,
      adjustments,
    })
  }
)

export const applyDynamicCampaignWorkflow = createWorkflow(
  "apply-modaskop-dynamic-campaign",
  (input: ApplyDynamicCampaignInput) => {
    const result = computeCampaignAdjustmentsStep(input)
    return new WorkflowResponse(result)
  }
)
