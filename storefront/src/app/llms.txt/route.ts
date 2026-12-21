import { NextResponse } from "next/server"
import { readDb } from "@/lib/server-db"

export const dynamic = "force-dynamic"

export async function GET() {
  const db = readDb()
  const integ = db.settings.integrations
  const sp = db.settings.storeProfile
  const defaultContent = `# ${sp.brandName || "MODASKOP"}\n\n> ${sp.brandSlogan || ""}\n\n- Web: https://${sp.domain || "modaskop.com"}\n`
  const content =
    integ.llmsTxtEnabled !== false && integ.llmsTxtContent
      ? integ.llmsTxtContent
      : defaultContent
  return new NextResponse(content, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  })
}
