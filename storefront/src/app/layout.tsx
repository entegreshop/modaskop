import type { Metadata, Viewport } from "next";
import { readDb } from "@/lib/server-db";
import "./globals.css";

export const dynamic = "force-dynamic";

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

  const metaPixelId =
    integ?.metaPixelEnabled !== false
      ? String(integ?.metaPixelId || process.env.META_PIXEL_ID || "")
          .replace(/[^\d]/g, "")
          .trim()
      : "";
  const ga4Id =
    integ?.ga4Enabled !== false ? String(integ?.ga4MeasurementId || "").trim() : "";
  const googleAdsId =
    integ?.googleAdsEnabled !== false ? String(integ?.googleAdsConversionId || "").trim() : "";
  const gtmId = integ?.gtmEnabled !== false ? String(integ?.gtmId || "").trim() : "";
  const gtagPrimaryId = ga4Id || googleAdsId;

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

        {/* Meta Pixel — never load on /admin */}
        {metaPixelId && (
          <script
            id="modaskop-meta-pixel"
            dangerouslySetInnerHTML={{
              __html: `if(window.location.pathname.indexOf('/admin')!==0){!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');(function(){var eid='';try{eid=localStorage.getItem('msk_ext_id')||'';if(!eid){eid='msk_u_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,10);localStorage.setItem('msk_ext_id',eid);}document.cookie='msk_ext_id='+encodeURIComponent(eid)+';path=/;max-age=31536000;SameSite=Lax';var sp=new URLSearchParams(window.location.search);var fbclid=sp.get('fbclid');if(fbclid){var fbcVal='fb.1.'+Date.now()+'.'+fbclid;document.cookie='_fbc='+encodeURIComponent(fbcVal)+';path=/;max-age=7776000;SameSite=Lax';localStorage.setItem('msk_fbc',fbcVal);}}catch(e){}window.__mskExtId=eid;window.__mskPvEventId='msk_pv_'+Date.now()+'_'+Math.random().toString(36).slice(2,8);fbq('set','autoConfig',false,'${metaPixelId}');fbq('init','${metaPixelId}',eid?{external_id:eid}:{});fbq('track','PageView',{},{eventID:window.__mskPvEventId});})();}`,
            }}
          />
        )}

        {/* Google Tag Manager — never load on /admin */}
        {gtmId && (
          <script
            id="modaskop-gtm"
            dangerouslySetInnerHTML={{
              __html: `if(window.location.pathname.indexOf('/admin')!==0){(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer',${JSON.stringify(gtmId)});}`,
            }}
          />
        )}

        {/* GA4 / Google Ads gtag.js — never load on /admin + official ga-disable opt-out */}
        {gtagPrimaryId && (
          <script
            id="modaskop-gtag"
            dangerouslySetInnerHTML={{
              __html: `if(window.location.pathname.indexOf('/admin')===0){${
                ga4Id ? `window[${JSON.stringify(`ga-disable-${ga4Id}`)}]=true;` : ""
              }${googleAdsId ? `window[${JSON.stringify(`ga-disable-${googleAdsId}`)}]=true;` : ""}}else{(function(){var s=document.createElement('script');s.async=true;s.src=${JSON.stringify(
                `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gtagPrimaryId)}`
              )};document.head.appendChild(s);window.dataLayer=window.dataLayer||[];function gtag(){window.dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());${
                ga4Id ? `gtag('config',${JSON.stringify(ga4Id)});` : ""
              }${googleAdsId ? `gtag('config',${JSON.stringify(googleAdsId)});` : ""}})();}`,
            }}
          />
        )}
      </head>
      <body className="antialiased">
        {metaPixelId && (
          <noscript>
            <img
              height="1"
              width="1"
              style={{ display: "none" }}
              alt=""
              src={`https://www.facebook.com/tr?id=${metaPixelId}&ev=PageView&noscript=1`}
            />
          </noscript>
        )}
        {children}
      </body>
    </html>
  );
}
