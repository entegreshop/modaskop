import { NextRequest, NextResponse } from "next/server"
import { readDb } from "@/lib/server-db"
import { computeProtectedUnitDiscount } from "@/lib/campaign-engine"

export const dynamic = "force-dynamic"

function escXml(str: string): string {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params
  const db = readDb()
  const feed = (db.xmlExports || []).find((f) => f.id === id)
  if (!feed) {
    return new NextResponse("XML beslemesi bulunamadı.", { status: 404 })
  }

  const baseUrl = (
    process.env.NEXT_PUBLIC_SITE_URL ||
    `https://${db.settings.storeProfile.domain || "modaskop.com"}`
  ).replace(/\/$/, "")

  let products = [...db.products]

  if (feed.productStatus === "active") {
    products = products.filter((p) => p.isActive !== false)
  } else if (feed.productStatus === "passive") {
    products = products.filter((p) => p.isActive === false)
  }

  if (feed.categories && feed.categories.length > 0) {
    const catSet = new Set(feed.categories)
    products = products.filter((p) => catSet.has(p.category) || catSet.has(p.categoryLabel))
  }

  if (feed.brand && feed.brand.trim()) {
    const b = feed.brand.trim().toLocaleLowerCase("tr-TR")
    products = products.filter((p) => (p.brand || "MODASKOP").toLocaleLowerCase("tr-TR") === b)
  }

  if (feed.hideWithoutImage) {
    products = products.filter((p) => Array.isArray(p.images) && p.images.length > 0)
  }

  if (feed.sortByNewest) {
    products.reverse()
  }

  const marginMult = 1 + (Number(feed.profitMarginPct) || 0) / 100
  const currency = feed.currency || "TRY"

  const itemsXml: string[] = []
  for (const p of products) {
    const totalStock = p.variants.reduce((s, v) => s + v.stock, 0)
    if (feed.stockStatus === "in_stock" && totalStock <= 0) continue
    if (feed.stockStatus === "out_of_stock" && totalStock > 0) continue
    if (totalStock < feed.minStock) continue

    const calc = computeProtectedUnitDiscount(p, db.campaign)
    const rawPriceKurus =
      feed.priceType === "discounted" ? calc.discountedUnitPriceKurus : p.regularPriceKurus
    const finalPrice = ((rawPriceKurus * marginMult) / 100).toFixed(2)
    const salePrice =
      calc.discountedUnitPriceKurus < p.regularPriceKurus
        ? ((calc.discountedUnitPriceKurus * marginMult) / 100).toFixed(2)
        : null

    const title =
      feed.titleMode === "with_brand"
        ? `${p.brand || "MODASKOP"} ${p.title}`
        : p.title
    const desc =
      feed.shortDescMode === "fabric_fit"
        ? `${p.fabric} · ${p.fitInfo}`
        : p.description || `${p.title} - ${p.categoryLabel}`

    const imgUrl = p.images[0]
      ? p.images[0].startsWith("http")
        ? p.images[0]
        : `${baseUrl}${p.images[0]}`
      : ""
    const additionalImages = p.images
      .slice(1, 5)
      .map((img) => (img.startsWith("http") ? img : `${baseUrl}${img}`))

    const availability = totalStock > 0 ? "in stock" : "out of stock"
    const brand = p.brand || db.settings.storeProfile.brandName || "MODASKOP"
    const barcodeTag = feed.includeBarcodes
      ? `\n      <g:gtin>${escXml(p.barcode || p.variants[0]?.sku || p.id)}</g:gtin>\n      <g:mpn>${escXml(p.variants[0]?.sku || p.id)}</g:mpn>`
      : ""

    itemsXml.push(`    <item>
      <g:id>${escXml(p.id)}</g:id>
      <g:title>${escXml(title)}</g:title>
      <g:description>${escXml(desc)}</g:description>
      <g:link>${escXml(`${baseUrl}/urun/${p.slug}`)}</g:link>
      ${imgUrl ? `<g:image_link>${escXml(imgUrl)}</g:image_link>` : ""}
      ${additionalImages.map((u) => `<g:additional_image_link>${escXml(u)}</g:additional_image_link>`).join("\n      ")}
      <g:availability>${availability}</g:availability>
      <g:price>${finalPrice} ${currency}</g:price>${
        salePrice && feed.priceType === "discounted"
          ? `\n      <g:sale_price>${salePrice} ${currency}</g:sale_price>`
          : ""
      }
      <g:condition>new</g:condition>
      <g:brand>${escXml(brand)}</g:brand>
      <g:product_type>${escXml(p.categoryLabel)}</g:product_type>${barcodeTag}
    </item>`)
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss xmlns:g="http://base.google.com/ns/1.0" version="2.0">
  <channel>
    <title>${escXml(`${db.settings.storeProfile.brandName || "MODASKOP"} - ${feed.name}`)}</title>
    <link>${escXml(baseUrl)}</link>
    <description>${escXml(`${feed.name} (${feed.format})`)}</description>
${itemsXml.join("\n")}
  </channel>
</rss>`

  return new NextResponse(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "no-store, max-age=0",
    },
  })
}
