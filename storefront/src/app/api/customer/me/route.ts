import { NextRequest, NextResponse } from "next/server"
import {
  getCustomerFromRequest,
  getPublicOrdersForCustomer,
  toPublicCustomer,
} from "@/lib/customer-auth"

export const dynamic = "force-dynamic"

export async function GET(req: NextRequest) {
  const customer = getCustomerFromRequest(req)
  if (!customer) {
    return NextResponse.json(
      { authenticated: false, customer: null, orders: [] },
      { headers: { "Cache-Control": "no-store" } }
    )
  }

  const orders = getPublicOrdersForCustomer(customer.phone)
  return NextResponse.json(
    {
      authenticated: true,
      customer: toPublicCustomer(customer),
      orders,
    },
    { headers: { "Cache-Control": "no-store" } }
  )
}
