import { NextRequest, NextResponse } from "next/server"
import { readDb, sanitizeProductForStore } from "@/lib/server-db"
import { calculateCartPricing, simulateAddToCart } from "@/lib/campaign-engine"

export const dynamic = "force-dynamic"

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      cartItems?: Array<{ productId: string; variantId: string; quantity: number }>
      candidateProductIds?: string[]
    }
    const db = readDb()
    const productById = new Map(db.products.map((p) => [p.id, p]))

    const mappedCart = (body.cartItems || [])
      .map((item) => {
        const product = productById.get(item.productId)
        if (!product) return null
        const variant = product.variants.find((v) => v.id === item.variantId)
        if (!variant) return null
        return {
          variantId: variant.id,
          product: sanitizeProductForStore(product),
          size: variant.size,
          color: variant.color,
          quantity: Math.max(0, Math.floor(item.quantity || 0)),
        }
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))

    const pricing = calculateCartPricing(mappedCart, db.campaign)
    const quotes: Record<
      string,
      {
        deltaTotalKurus: number
        becomesNewUnlocker: boolean
        previousUnlockerSavingsKurus: number
        effectiveDisplayPriceKurus: number
        discountAppliedOnThisProduct: boolean
      }
    > = {}

    for (const pid of body.candidateProductIds || []) {
      const product = productById.get(pid)
      if (!product) continue
      quotes[pid] = simulateAddToCart(
        mappedCart,
        sanitizeProductForStore(product),
        db.campaign
      )
    }

    return NextResponse.json(
      {
        campaignActive: pricing.campaignActive,
        regularSubtotalKurus: pricing.regularSubtotalKurus,
        finalSubtotalKurus: pricing.finalSubtotalKurus,
        totalSavingsKurus: pricing.totalSavingsKurus,
        quotes,
      },
      { headers: { "Cache-Control": "no-store" } }
    )
  } catch {
    return NextResponse.json(
      { error: "Kampanya fiyat sorgusu işlenemedi." },
      { status: 400 }
    )
  }
}
