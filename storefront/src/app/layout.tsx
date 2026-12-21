import type { Metadata, Viewport } from "next";
import { readDb } from "@/lib/server-db";
import "./globals.css";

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

function extractMetaContent(raw?: string): string {
  const s = String(raw || "").trim();
  if (!s) return "";
  const m = /content\s*=\s*["']([^"']+)["']/i.exec(s);
  return m ? m[1].trim() : s;
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let integ: ReturnType<typeof readDb>["settings"]["integrations"] | null = null;
  try {
    integ = readDb().settings.integrations;
  } catch {
    integ = null;
  }
  const seEnabled = integ?.searchEnginesEnabled !== false;
  const googleCode = extractMetaContent(integ?.googleVerificationCode);
  const facebookCode = extractMetaContent(integ?.facebookVerificationCode);
  const yandexCode = extractMetaContent(integ?.yandexVerificationCode);
  const bingCode = extractMetaContent(integ?.bingVerificationCode);
  const pinterestCode = extractMetaContent(integ?.pinterestVerificationCode);
  return (
    <html lang="tr">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Manrope:wght@600;700;800&display=swap"
        />
        {seEnabled && googleCode && (
          <meta name="google-site-verification" content={googleCode} />
        )}
        {seEnabled && facebookCode && (
          <meta name="facebook-domain-verification" content={facebookCode} />
        )}
        {seEnabled && yandexCode && (
          <meta name="yandex-verification" content={yandexCode} />
        )}
        {seEnabled && bingCode && (
          <meta name="msvalidate.01" content={bingCode} />
        )}
        {seEnabled && pinterestCode && (
          <meta name="p:domain_verify" content={pinterestCode} />
        )}
      </head>
      <body className="antialiased">{children}</body>
    </html>
  );
}
