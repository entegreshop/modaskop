import { ALL_CATEGORIES } from "@/data/products";

const CATEGORY_SLUG_BY_KEY: Record<string, string> = {
  unlockers: "indirimleri-acanlar",
  "last-pieces": "son-kalanlar",
  takim: "takimlar",
  jean: "jean",
  pantolon: "pantolon",
  sweatshirt: "sweatshirt",
  polar: "polar",
  tisort: "tisort",
  mont: "mont",
  ceket: "ceket",
  elbise: "elbise",
  "ust-giyim": "ust-giyim",
  "alt-giyim": "alt-giyim",
  "dis-giyim": "dis-giyim",
};

const KEY_BY_SLUG: Record<string, string> = {};
for (const cat of ALL_CATEGORIES) {
  if (cat.key === "all") continue;
  KEY_BY_SLUG[cat.key.toLowerCase()] = cat.key;
  const pretty = CATEGORY_SLUG_BY_KEY[cat.key];
  if (pretty) KEY_BY_SLUG[pretty.toLowerCase()] = cat.key;
}

export function getCategoryUrlSlug(categoryKey: string): string | null {
  if (!categoryKey || categoryKey === "all") return null;
  return CATEGORY_SLUG_BY_KEY[categoryKey] || categoryKey;
}

export function getCategoryPath(categoryKey: string): string {
  const slug = getCategoryUrlSlug(categoryKey);
  return slug ? `/kategori/${slug}` : "/";
}

export function resolveCategoryFromSlug(slug: string): { key: string; label: string; slug: string } | null {
  const normalized = String(slug || "").trim().toLowerCase();
  if (!normalized) return null;
  const key = KEY_BY_SLUG[normalized];
  if (!key) return null;
  const cat = ALL_CATEGORIES.find((c) => c.key === key);
  if (!cat) return null;
  return {
    key: cat.key,
    label: cat.label,
    slug: getCategoryUrlSlug(cat.key) || cat.key,
  };
}
