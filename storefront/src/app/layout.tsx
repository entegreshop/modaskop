import type { Metadata, Viewport } from "next";
import { Inter, Manrope } from "next/font/google";
import "./globals.css";

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-manrope",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "MODASKOP | Kadın Giyim ve Son Beden Fırsatları",
  description:
    "MODASKOP'ta kadın giyim fırsatlarını keşfet. Kampanyalı ürününü seç, diğer fırsat ürünlerinde %70'e varan avantajlı fiyatların kilidini aç.",
  metadataBase: new URL("https://modaskop.com"),
  openGraph: {
    title: "MODASKOP | 1 Ürün Al, Diğerlerinde %70'e Varan İndirimi Kap!",
    description:
      "BİRİNİ SEÇ, İNDİRİMLERİ AÇ! Son beden ve outlet kadın giyim ürünlerinde adet sınırı olmadan indirimleri aç.",
    url: "https://modaskop.com",
    siteName: "MODASKOP",
    locale: "tr_TR",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#FFFFFF",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr" className={`${manrope.variable} ${inter.variable}`}>
      <body className="antialiased">{children}</body>
    </html>
  );
}
