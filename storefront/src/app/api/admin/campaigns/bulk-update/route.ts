import { NextRequest, NextResponse } from "next/server"
import { previewOrApplyBulkUpdate } from "@/lib/server-db"

export const dynamic = "force-dynamic"

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      productIds: string[]
      discountPercentage?: number
      minimumSellingPriceKurus?: number
      campaignEnabled?: boolean
      dryRun?: boolean
    }

    const result = previewOrApplyBulkUpdate(body)
    return NextResponse.json(result, {
      status: result.ok ? 200 : 400,
      headers: { "X-Robots-Tag": "noindex, nofollow" },
    })
  } catch {
    return NextResponse.json({ error: "Toplu işlem başarısız." }, { status: 400 })
  }
}
