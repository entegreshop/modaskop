import { NextRequest, NextResponse } from "next/server"
import { createOrderAtomic, type CreateOrderInput } from "@/lib/server-db"
import { sendModaskopMetaCapi } from "@/lib/meta-capi"

export const dynamic = "force-dynamic"

interface OrderRequestBody extends CreateOrderInput {
  eventId?: string
  eventSourceUrl?: string
  externalId?: string
  fbp?: string
  fbc?: string
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as OrderRequestBody

    if (!body?.customer?.fullName?.trim() || !body?.customer?.phone?.trim()) {
      return NextResponse.json(
        { error: "Ad soyad ve telefon alanları zorunludur." },
        { status: 400 }
      )
    }
    if (!body?.customer?.city?.trim() || !body?.customer?.district?.trim()) {
      return NextResponse.json(
        { error: "İl ve ilçe seçimi zorunludur." },
        { status: 400 }
      )
    }
    if (!body?.customer?.address?.trim() || body.customer.address.trim().length < 8) {
      return NextResponse.json(
        { error: "Lütfen açık teslimat adresini eksiksiz giriniz." },
        { status: 400 }
      )
    }

    const result = createOrderAtomic(body)
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status })
    }

    const purchaseEventId = String(
      body.eventId || `msk_pur_${result.order?.id || body.idempotencyKey}`
    )

    // Authoritative Server-Side Meta Conversions API Purchase (only on fresh non-duplicate orders)
    if (result.order && !result.duplicate) {
      const ord = result.order
      const totalItems = ord.items.reduce((sum, item) => sum + item.quantity, 0) || 1
      void sendModaskopMetaCapi(req, {
        eventName: "Purchase",
        eventId: purchaseEventId,
        eventSourceUrl: body.eventSourceUrl || "https://modaskop.com/tesekkurler",
        externalId: body.externalId,
        fbp: body.fbp,
        fbc: body.fbc,
        customerName: ord.customer.fullName,
        customerPhone: ord.customer.phone,
        customerEmail: ord.customer.email,
        city: ord.customer.city,
        valueKurus: ord.pricing.grandTotalKurus,
        contentIds: ord.items.map((i) => i.productId),
        contents: ord.items.map((i) => ({
          id: i.productId,
          quantity: i.quantity,
          item_price: Number((i.lineFinalTotalKurus / Math.max(1, i.quantity) / 100).toFixed(2)),
        })),
        numItems: totalItems,
        orderId: ord.orderNumber || ord.id,
      })
    }

    // Never leak internal cost or gross contribution to public storefront response
    const safeOrder = result.order
      ? {
          id: result.order.id,
          orderNumber: result.order.orderNumber,
          status: result.order.status,
          paymentMethod: result.order.paymentMethod,
          paymentStatus: result.order.paymentStatus,
          createdAt: result.order.createdAt,
          pricing: {
            campaignActive: result.order.pricing.campaignActive,
            regularSubtotalKurus: result.order.pricing.regularSubtotalKurus,
            campaignDiscountKurus: result.order.pricing.campaignDiscountKurus,
            discountedSubtotalKurus: result.order.pricing.discountedSubtotalKurus,
            shippingFeeKurus: result.order.pricing.shippingFeeKurus,
            codFeeKurus: result.order.pricing.codFeeKurus,
            grandTotalKurus: result.order.pricing.grandTotalKurus,
          },
          items: result.order.items.map(
            ({ costPriceKurus: _hidden, ...publicItem }) => publicItem
          ),
        }
      : null

    return NextResponse.json(
      {
        order: safeOrder,
        eventId: purchaseEventId,
        duplicate: Boolean(result.duplicate),
        paytrMode:
          body.paymentMethod === "paytr_online"
            ? process.env.PAYTR_MERCHANT_ID
              ? "live"
              : "test_sandbox"
            : null,
      },
      { status: result.status, headers: { "Cache-Control": "no-store" } }
    )
  } catch {
    return NextResponse.json(
      { error: "Sipariş oluşturma sırasında beklenmeyen bir hata oluştu." },
      { status: 500 }
    )
  }
}
