import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { DYNAMIC_CAMPAIGN_MODULE } from "../../../../../modules/dynamic-campaign"
import type DynamicCampaignModuleService from "../../../../../modules/dynamic-campaign/service"

/**
 * POST /admin/campaigns/:id/bulk-update
 * Supports dry_run preview before applying bulk %30/%40/%50/%60/%70 or min price updates.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const { id } = req.params
  const service = req.scope.resolve<DynamicCampaignModuleService>(
    DYNAMIC_CAMPAIGN_MODULE
  )
  const body = (req.body || {}) as {
    product_ids: string[]
    discount_percentage?: number
    minimum_selling_price?: number
    campaign_enabled?: boolean
    dry_run?: boolean
  }

  const existing = await service.listDynamicCampaignProducts({ campaign_id: id })
  const targetSet = new Set(body.product_ids || [])
  const targets = existing.filter((p) => targetSet.has(p.product_id))

  const preview = targets.map((item) => {
    const nextDiscount =
      body.discount_percentage !== undefined
        ? body.discount_percentage
        : item.discount_percentage
    const nextMin =
      body.minimum_selling_price !== undefined
        ? body.minimum_selling_price
        : item.minimum_selling_price

    const before = service.computeProtectedPrice(
      item.regular_price,
      item.minimum_selling_price,
      item.discount_percentage
    )
    const after = service.computeProtectedPrice(
      item.regular_price,
      nextMin,
      nextDiscount
    )

    return {
      id: item.id,
      product_id: item.product_id,
      regular_price: item.regular_price,
      before_final_price: before.final_price,
      after_final_price: after.final_price,
      after_applied_discount: after.applied_discount_percentage,
      floor_protected: after.floor_protected,
      invalid_min_price: nextMin > item.regular_price,
    }
  })

  if (body.dry_run) {
    return res.json({ dry_run: true, count: preview.length, preview })
  }

  const invalid = preview.filter((p) => p.invalid_min_price)
  if (invalid.length > 0) {
    return res.status(400).json({
      error: "Bazı ürünlerde minimum satış fiyatı normal fiyattan yüksek.",
      invalid_product_ids: invalid.map((i) => i.product_id),
    })
  }

  for (const item of targets) {
    await service.updateDynamicCampaignProducts({
      id: item.id,
      ...(body.discount_percentage !== undefined
        ? { discount_percentage: body.discount_percentage }
        : {}),
      ...(body.minimum_selling_price !== undefined
        ? { minimum_selling_price: body.minimum_selling_price }
        : {}),
      ...(body.campaign_enabled !== undefined
        ? { campaign_enabled: body.campaign_enabled }
        : {}),
    })
  }

  await service.createDynamicCampaignAuditLogs({
    campaign_id: id,
    actor: "admin",
    action: "bulk_update",
    summary: `${targets.length} ürün toplu güncellendi`,
    payload: {
      count: targets.length,
      discount_percentage: body.discount_percentage ?? null,
      minimum_selling_price: body.minimum_selling_price ?? null,
    },
  })

  return res.json({ dry_run: false, updated_count: targets.length, preview })
}
