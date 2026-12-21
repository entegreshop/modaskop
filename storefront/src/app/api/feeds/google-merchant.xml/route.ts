import { NextResponse } from "next/server"
import { readDb } from "@/lib/server-db"

export const dynamic = "force-dynamic"

function escXml(str: string): string {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
}

/**
 * GET /api/feeds/google-merchant.xml
 * Google Merchant Center XML Feed.
 * Complies with Google Merchant price parity: publishes public regular selling price only.
 */
export async function GET() {
  const db = readDb()
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://modaskop.com"

  const itemsXml: string[] = []
  for (const product of db.products) {
    const priceStr = `${(product.regularPriceKurus / 100).toFixed(2)} TRY`
    const mainImage = `${baseUrl}${product.images[0] || ""}`

    for (const v of product.variants) {
      const availability = v.stock > 0 ? "in_stock" : "out_of_stock"
      const link = `${baseUrl}/urun/${product.slug}?beden=${encodeURIComponent(v.size)}`
      itemsXml.push(`    <item>
      <g:id>${escXml(v.id)}</g:id>
      <g:item_group_id>${escXml(product.id)}</g:item_group_id>
      <title>${escXml(`${product.title} - ${v.color} / ${v.size}`)}</title>
      <description>${escXml(product.description)}</description>
      <link>${escXml(link)}</link>
      <g:image_link>${escXml(mainImage)}</g:image_link>
      <g:availability>${availability}</g:availability>
      <g:price>${priceStr}</g:price>
      <g:brand>MODASKOP</g:brand>
      <g:condition>new</g:condition>
      <g:size>${escXml(v.size)}</g:size>
      <g:color>${escXml(v.color)}</g:color>
      <g:gender>female</g:gender>
      <g:age_group>adult</g:age_group>
      <g:mpn>${escXml(v.sku)}</g:mpn>
      <g:identifier_exists>no</g:identifier_exists>
    </item>`)
    }
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss xmlns:g="http://base.google.com/ns/1.0" version="2.0">
  <channel>
    <title>MODASKOP Google Merchant Feed</title>
    <link>${escXml(baseUrl)}</link>
    <description>MODASKOP Kadın Giyim Ürün Kataloğu</description>
${itemsXml.join("\n")}
  </channel>
</rss>`

  return new NextResponse(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "no-store",
    },
  })
}
