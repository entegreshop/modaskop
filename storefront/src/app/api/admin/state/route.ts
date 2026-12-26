import crypto from "node:crypto"
import { NextRequest, NextResponse } from "next/server"
import { getAdminSessionFromRequest } from "@/lib/admin-auth"
import { clearCustomerAccountsAndSessions } from "@/lib/customer-auth"
import { clearLiveVisitors, getLiveVisitorSummary } from "@/lib/live-visitors"
import {
  readDb,
  writeDb,
  type AdminProduct,
  type OrderStatus,
  type StoreSettings,
  type XmlExportFeedRecord,
} from "@/lib/server-db"
import type { CampaignConfig } from "@/lib/campaign-engine"

export const dynamic = "force-dynamic"

export async function GET(req: NextRequest) {
  if (!getAdminSessionFromRequest(req)) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 })
  }
  const db = readDb()
  const liveVisitors = getLiveVisitorSummary(db.events, 30 * 60 * 1000)
  return NextResponse.json(
    { ...db, liveVisitors },
    {
      headers: {
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex, nofollow",
      },
    }
  )
}

export async function POST(req: NextRequest) {
  if (!getAdminSessionFromRequest(req)) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 })
  }
  try {
    const body = (await req.json()) as {
      type:
        | "campaign"
        | "settings"
        | "product"
        | "create_product"
        | "bulk_product_status"
        | "delete_products"
        | "bulk_order_status"
        | "merge_orders"
        | "save_xml_export"
        | "delete_xml_export"
        | "reset_test_data"
      payload: unknown
    }
    const db = readDb()

    if (body.type === "campaign") {
      const next = body.payload as Partial<CampaignConfig>
      db.campaign = { ...db.campaign, ...next }
      db.auditLogs.unshift({
        id: `audit_${crypto.randomUUID().slice(0, 10)}`,
        createdAt: new Date().toISOString(),
        actor: "admin",
        action: "campaign_settings_updated",
        summary: `Kampanya ayarları güncellendi (Min: ${(
          db.campaign.minUnlockPriceKurus / 100
        ).toLocaleString("tr-TR")} TL)`,
      })
      writeDb(db)
      return NextResponse.json({ ok: true, campaign: db.campaign })
    }

    if (body.type === "settings") {
      const next = body.payload as Partial<StoreSettings>
      db.settings = {
        ...db.settings,
        ...next,
        paymentMethods: {
          ...db.settings.paymentMethods,
          ...(next.paymentMethods || {}),
        },
        integrations: {
          ...db.settings.integrations,
          ...(next.integrations || {}),
        },
        storeProfile: {
          ...db.settings.storeProfile,
          ...(next.storeProfile || {}),
        },
        shippingConfig: {
          ...db.settings.shippingConfig,
          ...(next.shippingConfig || {}),
        },
        paymentConfig: {
          ...db.settings.paymentConfig,
          ...(next.paymentConfig || {}),
        },
        erpConfig: {
          ...db.settings.erpConfig,
          ...(next.erpConfig || {}),
        },
        categories: Array.isArray(next.categories)
          ? next.categories
          : db.settings.categories,
      }
      // Sync shipping fees to campaign config & payment methods
      db.settings.shippingFeeKurus = Math.round(
        (db.settings.shippingConfig.standardShippingFee ?? 99) * 100
      )
      db.settings.freeShippingThresholdKurus = Math.round(
        (db.settings.shippingConfig.freeShippingThreshold ?? 2000) * 100
      )
      db.settings.codFeeKurus = Math.round(
        (db.settings.paymentConfig.cashOnDelivery.adjustmentValue ?? 49) * 100
      )
      db.campaign.shippingFeeKurus = db.settings.shippingFeeKurus
      db.campaign.freeShippingThresholdKurus = db.settings.freeShippingThresholdKurus
      db.campaign.codFeeKurus = db.settings.codFeeKurus
      db.settings.paymentMethods = {
        cod_cash: db.settings.paymentConfig.cashOnDelivery.active,
        cod_card: db.settings.paymentConfig.cardOnDelivery.active,
        paytr_online: db.settings.paymentConfig.paytr.active,
        bank_transfer: db.settings.paymentConfig.bankTransfer.active,
      }

      db.auditLogs.unshift({
        id: `audit_${crypto.randomUUID().slice(0, 10)}`,
        createdAt: new Date().toISOString(),
        actor: "admin",
        action: "store_settings_updated",
        summary: "Mağaza, kargo, ödeme, muhasebe ve reklam ayarları kaydedildi.",
      })
      writeDb(db)
      return NextResponse.json({ ok: true, settings: db.settings })
    }

    if (body.type === "product") {
      const patch = body.payload as Partial<AdminProduct> & { id: string }
      const idx = db.products.findIndex((p) => p.id === patch.id)
      if (idx === -1) {
        return NextResponse.json({ error: "Ürün bulunamadı." }, { status: 404 })
      }
      const merged: AdminProduct = { ...db.products[idx], ...patch }
      if (
        merged.minimumSellingPriceKurus !== null &&
        merged.minimumSellingPriceKurus > merged.regularPriceKurus
      ) {
        return NextResponse.json(
          {
            error:
              "Minimum satış fiyatı normal satış fiyatından yüksek olamaz. Kayıt engellendi.",
          },
          { status: 400 }
        )
      }
      db.products[idx] = merged
      db.auditLogs.unshift({
        id: `audit_${crypto.randomUUID().slice(0, 10)}`,
        createdAt: new Date().toISOString(),
        actor: "admin",
        action: "product_updated",
        summary: `${merged.title} güncellendi`,
      })
      writeDb(db)
      return NextResponse.json({ ok: true, product: merged })
    }

    if (body.type === "create_product") {
      const prod = body.payload as AdminProduct
      if (!prod?.title?.trim()) {
        return NextResponse.json({ error: "Ürün adı zorunludur." }, { status: 400 })
      }
      db.products.unshift(prod)
      db.auditLogs.unshift({
        id: `audit_${crypto.randomUUID().slice(0, 10)}`,
        createdAt: new Date().toISOString(),
        actor: "admin",
        action: "product_created",
        summary: `Yeni ürün eklendi: ${prod.title}`,
      })
      writeDb(db)
      return NextResponse.json({ ok: true, product: prod }, { status: 201 })
    }

    if (body.type === "bulk_product_status") {
      const { productIds, isActive } = body.payload as {
        productIds: string[]
        isActive: boolean
      }
      const idSet = new Set(productIds || [])
      let count = 0
      for (const prod of db.products) {
        if (idSet.has(prod.id)) {
          prod.isActive = Boolean(isActive)
          count++
        }
      }
      if (count > 0) {
        db.auditLogs.unshift({
          id: `audit_${crypto.randomUUID().slice(0, 10)}`,
          createdAt: new Date().toISOString(),
          actor: "admin",
          action: isActive ? "products_activated" : "products_deactivated",
          summary: `${count} ürün ${isActive ? "aktif" : "pasif"} yapıldı`,
        })
        writeDb(db)
      }
      return NextResponse.json({ ok: true, updatedCount: count })
    }

    if (body.type === "delete_products") {
      const { productIds } = body.payload as { productIds: string[] }
      const idSet = new Set(productIds || [])
      const before = db.products.length
      db.products = db.products.filter((p) => !idSet.has(p.id))
      const deletedCount = before - db.products.length
      if (deletedCount > 0) {
        db.auditLogs.unshift({
          id: `audit_${crypto.randomUUID().slice(0, 10)}`,
          createdAt: new Date().toISOString(),
          actor: "admin",
          action: "products_deleted",
          summary: `${deletedCount} ürün silindi`,
        })
        writeDb(db)
      }
      return NextResponse.json({ ok: true, deletedCount })
    }

    if (body.type === "bulk_order_status") {
      const { orderIds, status } = body.payload as {
        orderIds: string[]
        status: OrderStatus
      }
      const idSet = new Set(orderIds || [])
      let count = 0
      const now = new Date().toISOString()
      for (const ord of db.orders) {
        if (idSet.has(ord.id)) {
          ord.status = status
          ord.updatedAt = now
          count++
        }
      }
      writeDb(db)
      return NextResponse.json({ ok: true, updatedCount: count })
    }

    if (body.type === "merge_orders") {
      const { orderIds } = body.payload as { orderIds: string[] }
      const uniqueIds = Array.from(new Set(orderIds || []))
      if (uniqueIds.length < 2) {
        return NextResponse.json(
          { error: "Birleştirmek için en az 2 sipariş seçmelisiniz." },
          { status: 400 }
        )
      }
      const targets = uniqueIds
        .map((id) => db.orders.find((o) => o.id === id))
        .filter((o): o is NonNullable<typeof o> => Boolean(o))

      if (targets.length < 2) {
        return NextResponse.json(
          { error: "Seçili siparişlerden en az 2 geçerli sipariş bulunamadı." },
          { status: 404 }
        )
      }

      const closed = targets.find(
        (o) => o.status === "cancelled" || o.status === "delivered" || o.status === "returned"
      )
      if (closed) {
        return NextResponse.json(
          { error: `#${closed.orderNumber} siparişi kapalı durumda olduğu için birleştirilemez.` },
          { status: 400 }
        )
      }

      const primary = targets[0]
      const now = new Date().toISOString()
      const allItems = targets.flatMap((t) => t.items)
      const regularSubtotalKurus = targets.reduce(
        (s, t) => s + t.pricing.regularSubtotalKurus,
        0
      )
      const campaignDiscountKurus = targets.reduce(
        (s, t) => s + t.pricing.campaignDiscountKurus,
        0
      )
      const discountedSubtotalKurus = targets.reduce(
        (s, t) => s + t.pricing.discountedSubtotalKurus,
        0
      )
      const totalCostKurus = targets.reduce((s, t) => s + t.pricing.totalCostKurus, 0)
      const singleShippingFeeKurus =
        discountedSubtotalKurus >= db.settings.freeShippingThresholdKurus
          ? 0
          : Math.min(...targets.map((t) => t.pricing.shippingFeeKurus))
      const singleCodFeeKurus = primary.pricing.codFeeKurus
      const grandTotalKurus = Math.max(
        0,
        discountedSubtotalKurus + singleShippingFeeKurus + singleCodFeeKurus
      )

      const mergedOrderNumber = `MSK-${String(100001 + db.orders.length)}`
      const mergedOrder = {
        ...primary,
        id: `ord_${crypto.randomUUID().slice(0, 12)}`,
        orderNumber: mergedOrderNumber,
        idempotencyKey: `merge_${crypto.randomUUID()}`,
        createdAt: now,
        updatedAt: now,
        status: "approved" as OrderStatus,
        shipping: {
          ...primary.shipping,
          trackingNumber: undefined,
          trackingUrl: undefined,
          shippingFeeKurus: singleShippingFeeKurus,
          codFeeKurus: singleCodFeeKurus,
        },
        pricing: {
          campaignActive: targets.some((t) => t.pricing.campaignActive),
          regularSubtotalKurus,
          campaignDiscountKurus,
          discountedSubtotalKurus,
          shippingFeeKurus: singleShippingFeeKurus,
          codFeeKurus: singleCodFeeKurus,
          grandTotalKurus,
          totalCostKurus,
          estimatedGrossContributionKurus: discountedSubtotalKurus - totalCostKurus,
        },
        items: allItems,
        mergedFrom: targets.map((t) => t.orderNumber),
      }

      const barcodeWarnings = targets
        .filter((t) => t.shipping.trackingNumber)
        .map(
          (t) =>
            `#${t.orderNumber} (${t.shipping.trackingNumber}) barkodunu kargo panelinden iptal etmeyi unutmayın.`
        )

      for (const t of targets) {
        t.status = "cancelled"
        t.updatedAt = now
        t.mergedInto = mergedOrderNumber
      }

      db.orders.unshift(mergedOrder)
      db.auditLogs.unshift({
        id: `audit_${crypto.randomUUID().slice(0, 10)}`,
        createdAt: now,
        actor: "admin",
        action: "orders_merged",
        summary: `${targets.map((t) => "#" + t.orderNumber).join(", ")} siparişleri #${mergedOrderNumber} olarak tek kargoda birleştirildi`,
      })
      writeDb(db)
      return NextResponse.json({
        ok: true,
        order: mergedOrder,
        barcodeWarnings,
      })
    }

    if (body.type === "save_xml_export") {
      const feed = body.payload as Partial<XmlExportFeedRecord>
      if (!feed?.name?.trim()) {
        return NextResponse.json({ error: "XML Adı zorunludur." }, { status: 400 })
      }
      const list = db.xmlExports || []
      const idx = feed.id ? list.findIndex((x) => x.id === feed.id) : -1
      if (idx >= 0) {
        list[idx] = { ...list[idx], ...feed, name: feed.name.trim() }
        db.xmlExports = list
        writeDb(db)
        return NextResponse.json({ ok: true, feed: list[idx] })
      }
      const nextNo = list.reduce((m, x) => Math.max(m, x.no || 0), 0) + 1
      const created: XmlExportFeedRecord = {
        id: crypto.randomUUID(),
        no: nextNo,
        name: feed.name.trim(),
        format: feed.format || "facebook_instagram",
        currency: feed.currency || "TRY",
        language: feed.language || "tr",
        source: feed.source || "all",
        categories: Array.isArray(feed.categories) ? feed.categories : [],
        brand: feed.brand || "",
        tag: feed.tag || "",
        priceType: feed.priceType || "regular",
        productStatus: feed.productStatus || "active",
        titleMode: feed.titleMode || "default",
        shortDescMode: feed.shortDescMode || "default",
        stockStatus: feed.stockStatus || "all",
        minStock: Number.isFinite(Number(feed.minStock)) ? Number(feed.minStock) : -9999,
        includeBarcodes: feed.includeBarcodes !== false,
        profitMarginPct: Number.isFinite(Number(feed.profitMarginPct))
          ? Number(feed.profitMarginPct)
          : 0,
        sortByNewest: Boolean(feed.sortByNewest),
        preferWebp: feed.preferWebp !== false,
        hideWithoutImage: feed.hideWithoutImage !== false,
        createdAt: new Date().toISOString(),
      }
      db.xmlExports = [created, ...list]
      writeDb(db)
      return NextResponse.json({ ok: true, feed: created }, { status: 201 })
    }

    if (body.type === "delete_xml_export") {
      const { id } = body.payload as { id: string }
      db.xmlExports = (db.xmlExports || []).filter((x) => x.id !== id)
      writeDb(db)
      return NextResponse.json({ ok: true })
    }

    if (body.type === "reset_test_data") {
      const removedOrders = db.orders.length
      const removedEvents = db.events.length
      db.orders = []
      db.events = []
      db.auditLogs = [
        {
          id: `audit_${crypto.randomUUID().slice(0, 10)}`,
          createdAt: new Date().toISOString(),
          actor: "admin",
          action: "test_data_reset",
          summary: `Deneme verileri sıfırlandı (${removedOrders} sipariş, ${removedEvents} trafik/olay kaydı silindi).`,
        },
      ]
      writeDb(db)
      clearCustomerAccountsAndSessions()
      clearLiveVisitors()
      return NextResponse.json({
        ok: true,
        removedOrders,
        removedEvents,
      })
    }

    return NextResponse.json({ error: "Geçersiz işlem tipi." }, { status: 400 })
  } catch {
    return NextResponse.json({ error: "İşlem kaydedilemedi." }, { status: 500 })
  }
}
