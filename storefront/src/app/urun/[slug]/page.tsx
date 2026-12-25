import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { readDb, sanitizeProductForStore } from "@/lib/server-db"
import { formatTRY } from "@/lib/format"
import { ModaskopStorefront } from "@/components/ModaskopStorefront"

export const dynamic = "force-dynamic"

export async function generateMetadata(context: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await context.params
  const db = readDb()
  const product = db.products.find((p) => p.slug === slug && p.isActive !== false)
  if (!product) {
    return { title: "Ürün Bulunamadı | MODASKOP" }
  }
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://modaskop.com"
  return {
    title: `${product.title} | MODASKOP`,
    description: `${product.description} ${formatTRY(product.regularPriceKurus)} normal satış fiyatıyla MODASKOP'ta.`,
    alternates: { canonical: `${baseUrl}/urun/${product.slug}` },
    openGraph: {
      title: `${product.title} | MODASKOP`,
      description: product.description,
      images: product.images[0]
        ? [product.images[0].startsWith("http") ? product.images[0] : `${baseUrl}${product.images[0]}`]
        : [],
    },
  }
}

export default async function ProductSeoPage(context: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await context.params
  const db = readDb()
  const raw = db.products.find((p) => p.slug === slug && p.isActive !== false)
  if (!raw) notFound()

  const product = sanitizeProductForStore(raw)
  const inStockVariants = product.variants.filter((v) => v.stock > 0)
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://modaskop.com"

  // Product JSON-LD uses PUBLIC regular price ONLY (never conditional unlock price)
  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    image: product.images.map((i) => (i.startsWith("http") ? i : `${baseUrl}${i}`)),
    description: product.description,
    sku: product.variants[0]?.sku || product.id,
    brand: { "@type": "Brand", name: "MODASKOP" },
    offers: {
      "@type": "Offer",
      url: `${baseUrl}/urun/${product.slug}`,
      priceCurrency: "TRY",
      price: (product.regularPriceKurus / 100).toFixed(2),
      availability:
        inStockVariants.length > 0
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
    },
  }

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Ana Sayfa", item: baseUrl },
      {
        "@type": "ListItem",
        position: 2,
        name: product.categoryLabel,
        item: `${baseUrl}/?kategori=${product.category}`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: product.title,
        item: `${baseUrl}/urun/${product.slug}`,
      },
    ],
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <ModaskopStorefront initialProductId={product.id} />
    </>
  )
}
