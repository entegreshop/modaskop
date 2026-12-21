import { defineRouteConfig } from "@medusajs/admin-sdk"
import { useEffect, useState } from "react"

interface CampaignItem {
  id: string
  name: string
  is_active: boolean
  min_unlock_price: number
  max_discount_percentage: number
}

/**
 * Medusa Admin Extension Route: /app/modaskop-campaigns
 * Extends Medusa Admin without removing any native Medusa Admin features.
 */
const ModaskopCampaignsPage = () => {
  const [campaigns, setCampaigns] = useState<CampaignItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch("/admin/campaigns", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setCampaigns(d.campaigns || []))
      .catch(() => setCampaigns([]))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div style={{ padding: 24, fontFamily: "Inter, sans-serif" }}>
      <h1 style={{ fontSize: 22, fontWeight: 800, marginBottom: 8 }}>
        MODASKOP Dinamik Kampanya Yönetimi
      </h1>
      <p style={{ color: "#71717A", fontSize: 14, marginBottom: 20 }}>
        1 Ürün Al, Diğerlerinde %70&apos;e Varan İndirimi Kap — Maliyet korumalı kampanya motoru.
      </p>
      {loading ? (
        <p>Yükleniyor...</p>
      ) : campaigns.length === 0 ? (
        <p>Henüz tanımlı kampanya bulunmuyor.</p>
      ) : (
        <div style={{ display: "grid", gap: 12 }}>
          {campaigns.map((c) => (
            <div
              key={c.id}
              style={{
                border: "1px solid #E5E7EB",
                borderRadius: 12,
                padding: 16,
                background: "#FFFFFF",
              }}
            >
              <div style={{ fontWeight: 700 }}>{c.name}</div>
              <div style={{ fontSize: 13, color: "#71717A", marginTop: 4 }}>
                Durum: {c.is_active ? "Aktif" : "Pasif"} • Minimum Başlangıç:{" "}
                {(c.min_unlock_price / 100).toLocaleString("tr-TR")} TL • Maks. İndirim: %
                {c.max_discount_percentage}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export const config = defineRouteConfig({
  label: "MODASKOP Kampanya",
})

export default ModaskopCampaignsPage
