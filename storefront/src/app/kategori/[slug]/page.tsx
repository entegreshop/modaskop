import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ModaskopStorefront } from "@/components/ModaskopStorefront";
import { resolveCategoryFromSlug } from "@/lib/category-urls";

export const dynamic = "force-dynamic";

export async function generateMetadata(context: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await context.params;
  const category = resolveCategoryFromSlug(slug);
  if (!category) {
    return { title: "Kategori Bulunamadı | MODASKOP" };
  }
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://modaskop.com";
  const canonicalUrl = `${baseUrl}/kategori/${category.slug}`;
  return {
    title: `${category.label} | MODASKOP`,
    description: `MODASKOP ${category.label} koleksiyonunu keşfet. Kampanyalı ürününü seç, diğer fırsat ürünlerinde indirimlerin kilidini anında aç.`,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title: `${category.label} | MODASKOP`,
      description: `MODASKOP ${category.label} fırsat ürünleri. Şeffaf kargo ve kapıda ödeme imkânıyla hemen keşfet.`,
      url: canonicalUrl,
      siteName: "MODASKOP",
      locale: "tr_TR",
      type: "website",
    },
  };
}

export default async function CategoryPage(context: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await context.params;
  const category = resolveCategoryFromSlug(slug);
  if (!category) notFound();

  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://modaskop.com";
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Ana Sayfa", item: baseUrl },
      {
        "@type": "ListItem",
        position: 2,
        name: category.label,
        item: `${baseUrl}/kategori/${category.slug}`,
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <ModaskopStorefront initialCategory={category.key} />
    </>
  );
}
