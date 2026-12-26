import type { Metadata } from "next"
import { readDb } from "@/lib/server-db"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "MODASKOP Yönetim Paneli",
  robots: {
    index: false,
    follow: false,
  },
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  let ga4Id = ""
  let googleAdsId = ""
  try {
    const integ = readDb().settings.integrations
    ga4Id = String(integ?.ga4MeasurementId || "").trim()
    googleAdsId = String(integ?.googleAdsConversionId || "").trim()
  } catch {
    // ignore
  }

  return (
    <>
      {(ga4Id || googleAdsId) && (
        <script
          id="modaskop-admin-ga-disable"
          dangerouslySetInnerHTML={{
            __html: `${ga4Id ? `window[${JSON.stringify(`ga-disable-${ga4Id}`)}]=true;` : ""}${
              googleAdsId ? `window[${JSON.stringify(`ga-disable-${googleAdsId}`)}]=true;` : ""
            }`,
          }}
        />
      )}
      {children}
    </>
  )
}
