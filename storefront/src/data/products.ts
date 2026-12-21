import { StoreProduct } from "@/lib/campaign-engine";
import rawCatalog from "./cizgibutik-products.json";

/**
 * MODASKOP — 145 Gerçek Kadın Giyim Ürünü Kataloğu
 * Fiyatlar kuruş cinsindedir (120000 = 1.200 TL).
 * Maliyet (costPriceKurus) bilgileri istemci (Storefront) paketine dahil edilmez.
 */
export const MOCK_PRODUCTS: StoreProduct[] = (
  rawCatalog as Array<
    StoreProduct & {
      costPriceKurus?: number;
      daysInStock?: number;
      desi?: number;
      brand?: string;
      barcode?: string;
    }
  >
).map(
  ({
    costPriceKurus: _cost,
    daysInStock: _days,
    desi: _desi,
    brand: _brand,
    barcode: _barcode,
    ...publicProduct
  }) => publicProduct
);

export const ALL_CATEGORIES = [
  { key: "all", label: "Tüm Ürünler" },
  { key: "unlockers", label: "İndirimleri Açanlar" },
  { key: "last-pieces", label: "Son Kalanlar" },
  { key: "takim", label: "Takımlar" },
  { key: "jean", label: "Jean" },
  { key: "pantolon", label: "Pantolon" },
  { key: "sweatshirt", label: "Sweatshirt" },
  { key: "polar", label: "Polar" },
  { key: "tisort", label: "Tişört" },
  { key: "mont", label: "Mont" },
  { key: "ceket", label: "Ceket" },
  { key: "elbise", label: "Elbise" },
  { key: "ust-giyim", label: "Üst Giyim" },
  { key: "alt-giyim", label: "Alt Giyim" },
  { key: "dis-giyim", label: "Dış Giyim" },
] as const;

export const ORDERED_SIZES = [
  "XS",
  "S",
  "M",
  "L",
  "XL",
  "XXL",
  "3XL",
  "34",
  "36",
  "38",
  "40",
  "42",
  "44",
  "46",
  "48",
  "STANDART",
] as const;

export const FAQ_ITEMS = [
  {
    q: "1 Ürün Al, Diğerlerinde %70'e Varan İndirim kampanyası nasıl çalışır?",
    a: "Sepetinize 1.000 TL ve üzeri kampanyayı açan herhangi bir ürünü eklediğiniz anda diğer tüm fırsat ürünlerinin indirim kilidi otomatik olarak açılır. Kampanyaya uygun en yüksek fiyatlı ürünün yalnızca 1 adedi normal fiyatıyla hesaplanır, geri kalan tüm fırsat ürünleri kendi indirimli fiyatlarıyla sepete eklenir.",
  },
  {
    q: "Kampanyada maksimum ürün adedi sınırı var mı?",
    a: "Hayır! Stokta mevcut olduğu sürece 2, 3, 5, 10 veya daha fazla ürünü indirimli fiyatlarla sepetinize ekleyebilirsiniz. Ne kadar çok ürün eklerseniz toplam kazancınız o kadar artar.",
  },
  {
    q: "Önce düşük fiyatlı bir ürün eklersem indirim yine açılır mı?",
    a: "Evet! Sistem ekleme sırasından bağımsız çalışır. Önce 450 TL bir ürün ekleyip ardından 1.200 TL uygun bir ürün eklediğinizde kampanya anında aktif olur ve ilk eklediğiniz ürün otomatik indirime girer.",
  },
  {
    q: "Şeffaf kargo ve kapıda ödeme seçeneği var mı?",
    a: "Evet. Üyeliksiz hızlı sipariş formu üzerinden kapıda nakit ödeme, kapıda kredi kartı, online kart veya havale/EFT seçenekleriyle sipariş oluşturabilirsiniz. Şeffaf kargo ile paketinizi teslim alırken kontrol edebilirsiniz.",
  },
  {
    q: "İade ve değişim koşulları nelerdir?",
    a: "Teslim tarihinden itibaren 14 gün içinde kullanılmamış ve etiketi çıkarılmamış ürünlerde kolayca iade veya değişim talebi oluşturabilirsiniz. Kısmi iadelerde sepetin kampanya koşulu korunarak mevzuata uygun hesaplama yapılır.",
  },
];
