import type { Metadata } from "next"
import Link from "next/link"
import Image from "next/image"
import { notFound } from "next/navigation"
import { ArrowLeft, CheckCircle2, Lock, ShieldCheck, Truck } from "lucide-react"
import { readDb, sanitizeProductForStore } from "@/lib/server-db"
import { computeProtectedUnitDiscount } from "@/lib/campaign-engine"
import { formatTRY } from "@/lib/format"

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
  const preview = computeProtectedUnitDiscount(product, db.campaign)
  const inStockVariants = product.variants.filter((v) => v.stock > 0)
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://modaskop.com"
  const colorSiblings = product.groupHandle
    ? db.products.filter((p) => p.groupHandle === product.groupHandle && p.isActive !== false)
    : [raw]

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
    <div className="min-h-screen bg-white text-[#111111]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      <header className="border-b border-[#E5E7EB] bg-white">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link
            href="/"
            className="text-xs font-bold flex items-center gap-1.5 text-[#111111] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            Tüm Fırsatlara Dön
          </Link>
          <Link href="/" className="font-extrabold tracking-[0.2em] text-base">
            MODASKOP
          </Link>
          <span className="text-xs text-[#71717A]">{product.categoryLabel}</span>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8 grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="grid grid-cols-2 gap-2">
          {product.images.map((img, i) => (
            <div
              key={img + i}
              className="relative aspect-[3/4] rounded-2xl overflow-hidden bg-[#F6F6F6] border border-[#E5E7EB]"
            >
              <Image
                src={img}
                alt={`${product.title} - Görsel ${i + 1}`}
                fill
                sizes="(max-width: 768px) 50vw, 25vw"
                className="object-cover"
              />
            </div>
          ))}
          {(product.videos || []).map((vid, i) => (
            <div
              key={vid + i}
              className="relative aspect-[3/4] rounded-2xl overflow-hidden bg-black border border-[#E5E7EB]"
            >
              <video
                src={vid}
                controls
                muted
                playsInline
                className="w-full h-full object-cover"
              />
            </div>
          ))}
        </div>

        <div className="space-y-5">
          <div>
            <div className="text-xs font-bold text-[#71717A] uppercase tracking-wider">
              MODASKOP • {product.categoryLabel}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold mt-1">{product.title}</h1>
          </div>

          <div className="p-4 rounded-2xl bg-[#F6F6F6] border border-[#E5E7EB] space-y-2">
            <div className="text-xs text-[#71717A] font-semibold">Normal Satış Fiyatı</div>
            <div className="text-3xl font-extrabold tabular-nums">
              {formatTRY(product.regularPriceKurus)}
            </div>
            {preview.discountAllowed && preview.effectiveDiscountPct > 0 && (
              <div className="flex items-center gap-2 text-xs font-bold text-[#B45309] pt-1">
                <Lock className="w-3.5 h-3.5" />
                Kampanya açıldığında ek ürün fiyatı:{" "}
                <span className="text-[#15803D]">
                  {formatTRY(preview.discountedUnitPriceKurus)} (-%{preview.effectiveDiscountPct})
                </span>
              </div>
            )}
          </div>

          {colorSiblings.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-extrabold uppercase tracking-wide">
                RENK:{" "}
                <span className="font-semibold text-[#71717A]">
                  {(product.colorName || product.variants[0]?.color || "Standart").toLocaleUpperCase("tr-TR")}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {colorSiblings.map((sib) => {
                  const isCurrent = sib.slug === product.slug
                  const label = (
                    sib.colorName ||
                    sib.variants[0]?.color ||
                    "Standart"
                  ).toLocaleUpperCase("tr-TR")
                  return (
                    <Link
                      key={sib.id}
                      href={`/urun/${sib.slug}`}
                      className={`w-[66px] p-1 rounded-lg bg-white flex flex-col items-center gap-1 transition ${
                        isCurrent
                          ? "border-2 border-[#111111]"
                          : "border border-[#E5E7EB] hover:border-[#111111]"
                      }`}
                    >
                      <div className="relative w-full aspect-[3/4] rounded-md overflow-hidden bg-[#F6F6F6]">
                        {sib.images[0] && (
                          <Image
                            src={sib.images[0]}
                            alt={label}
                            fill
                            sizes="66px"
                            className="object-cover"
                          />
                        )}
                      </div>
                      <span
                        className={`text-[9.5px] font-bold text-center leading-tight line-clamp-1 w-full ${
                          isCurrent ? "text-[#111111]" : "text-[#71717A]"
                        }`}
                      >
                        {label}
                      </span>
                    </Link>
                  )
                })}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <div className="text-xs font-extrabold">Mevcut Bedenler ve Gerçek Stok</div>
            <div className="flex flex-wrap gap-2">
              {product.variants.map((v) => (
                <span
                  key={v.id}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                    v.stock > 0
                      ? "border-[#111111] bg-white text-[#111111]"
                      : "border-[#E5E7EB] bg-[#F6F6F6] text-[#71717A] line-through"
                  }`}
                >
                  {v.size} {v.stock > 0 ? `(${v.stock} adet)` : "(Tükendi)"}
                </span>
              ))}
            </div>
          </div>

          <p className="text-sm text-[#71717A] leading-relaxed">{product.description}</p>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="p-3 rounded-xl bg-[#F6F6F6]">
              <div className="font-bold">Kumaş</div>
              <div className="text-[#71717A] mt-0.5">{product.fabric}</div>
            </div>
            <div className="p-3 rounded-xl bg-[#F6F6F6]">
              <div className="font-bold">Kalıp</div>
              <div className="text-[#71717A] mt-0.5">{product.fitInfo}</div>
            </div>
          </div>

          <Link
            href="/"
            className="w-full h-12 rounded-xl bg-[#111111] text-white text-xs font-extrabold flex items-center justify-center gap-2 hover:bg-neutral-800 transition"
          >
            MAĞAZADA HIZLI SEPETE EKLE &amp; İNDİRİMLERİ AÇ
          </Link>

          <div className="grid grid-cols-3 gap-2 pt-2 text-[11px] text-[#71717A]">
            <div className="flex items-center gap-1.5">
              <Truck className="w-4 h-4 text-[#111111]" />
              Şeffaf Kargo
            </div>
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#111111]" />
              Kapıda Ödeme
            </div>
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-[#111111]" />
              14 Gün İade
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
