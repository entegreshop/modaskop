import { NextResponse } from "next/server"
import { getPublicStorePayload } from "@/lib/server-db"

export const dynamic = "force-dynamic"

export async function GET() {
  const payload = getPublicStorePayload()
  return NextResponse.json(payload, {
    headers: {
      "Cache-Control": "no-store, max-age=0",
    },
  })
}
