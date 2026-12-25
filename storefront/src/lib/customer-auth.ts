import fs from "node:fs"
import path from "node:path"
import crypto from "node:crypto"
import type { NextRequest } from "next/server"
import { readDb, type ModaskopOrder } from "@/lib/server-db"

const DATA_DIR = path.join(process.cwd(), "data")
const CUSTOMERS_FILE = path.join(DATA_DIR, "customer-accounts.json")
const CUSTOMER_SESSIONS_FILE = path.join(DATA_DIR, "customer-sessions.json")

export const CUSTOMER_SESSION_COOKIE = "modaskop_customer_session"
export const CUSTOMER_SESSION_TTL_SEC = 30 * 24 * 60 * 60 // 30 days

export interface CustomerAccountRecord {
  id: string
  phone: string // normalized 10-digit TR mobile e.g. "5321234567"
  displayPhone: string
  fullName: string
  email?: string
  city?: string
  district?: string
  address?: string
  salt?: string
  passwordHash?: string
  createdAt: string
  updatedAt: string
}

interface CustomerSessionRecord {
  token: string
  phone: string
  expiresAt: number
}

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true })
  }
}

export function normalizeTurkishPhone(raw?: string): string {
  const digits = String(raw || "").replace(/\D/g, "")
  if (!digits) return ""
  if (digits.startsWith("90") && digits.length >= 12) {
    return digits.slice(2, 12)
  }
  if (digits.startsWith("0") && digits.length >= 11) {
    return digits.slice(1, 11)
  }
  if (digits.length === 10) {
    return digits
  }
  return digits.slice(-10)
}

export function formatDisplayPhone(normalized10: string): string {
  const d = normalizeTurkishPhone(normalized10)
  if (d.length !== 10) return d
  return `0${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6, 8)} ${d.slice(8, 10)}`
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString("hex")
}

function verifyPasswordHash(password: string, salt: string, expectedHash: string): boolean {
  const candidate = hashPassword(password, salt)
  const a = Buffer.from(candidate, "hex")
  const b = Buffer.from(expectedHash, "hex")
  if (a.length !== b.length) return false
  return crypto.timingSafeEqual(a, b)
}

function readCustomers(): CustomerAccountRecord[] {
  ensureDataDir()
  if (!fs.existsSync(CUSTOMERS_FILE)) return []
  try {
    const parsed = JSON.parse(fs.readFileSync(CUSTOMERS_FILE, "utf-8"))
    return Array.isArray(parsed) ? (parsed as CustomerAccountRecord[]) : []
  } catch {
    return []
  }
}

function writeCustomers(list: CustomerAccountRecord[]): void {
  ensureDataDir()
  const tmp = `${CUSTOMERS_FILE}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(list, null, 2), "utf-8")
  fs.renameSync(tmp, CUSTOMERS_FILE)
}

function readSessions(): CustomerSessionRecord[] {
  ensureDataDir()
  if (!fs.existsSync(CUSTOMER_SESSIONS_FILE)) return []
  try {
    const parsed = JSON.parse(fs.readFileSync(CUSTOMER_SESSIONS_FILE, "utf-8"))
    return Array.isArray(parsed) ? (parsed as CustomerSessionRecord[]) : []
  } catch {
    return []
  }
}

function writeSessions(sessions: CustomerSessionRecord[]): void {
  ensureDataDir()
  const tmp = `${CUSTOMER_SESSIONS_FILE}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(sessions, null, 2), "utf-8")
  fs.renameSync(tmp, CUSTOMER_SESSIONS_FILE)
}

export function toPublicCustomer(acc: CustomerAccountRecord) {
  return {
    id: acc.id,
    phone: acc.phone,
    displayPhone: acc.displayPhone || formatDisplayPhone(acc.phone),
    fullName: acc.fullName,
    email: acc.email || "",
    city: acc.city || "",
    district: acc.district || "",
    address: acc.address || "",
    hasPassword: Boolean(acc.passwordHash && acc.salt),
    createdAt: acc.createdAt,
  }
}

export function upsertCustomerFromOrder(customer: {
  fullName: string
  phone: string
  email?: string
  city?: string
  district?: string
  address?: string
}): CustomerAccountRecord | null {
  const norm = normalizeTurkishPhone(customer.phone)
  if (!norm || norm.length < 10) return null

  const now = new Date().toISOString()
  const list = readCustomers()
  const idx = list.findIndex((c) => c.phone === norm)

  if (idx >= 0) {
    const existing = list[idx]
    const updated: CustomerAccountRecord = {
      ...existing,
      displayPhone: formatDisplayPhone(norm),
      fullName: customer.fullName?.trim() || existing.fullName,
      email: customer.email?.trim() || existing.email,
      city: customer.city?.trim() || existing.city,
      district: customer.district?.trim() || existing.district,
      address: customer.address?.trim() || existing.address,
      updatedAt: now,
    }
    list[idx] = updated
    writeCustomers(list)
    return updated
  }

  const created: CustomerAccountRecord = {
    id: `cust_${crypto.randomUUID().slice(0, 10)}`,
    phone: norm,
    displayPhone: formatDisplayPhone(norm),
    fullName: customer.fullName?.trim() || "Müşteri",
    email: customer.email?.trim() || undefined,
    city: customer.city?.trim() || undefined,
    district: customer.district?.trim() || undefined,
    address: customer.address?.trim() || undefined,
    createdAt: now,
    updatedAt: now,
  }
  list.unshift(created)
  writeCustomers(list)
  return created
}

export function createCustomerSession(phoneNormalized: string): string {
  const now = Date.now()
  const sessions = readSessions().filter((s) => s.expiresAt > now)
  const token = crypto.randomBytes(32).toString("hex")
  sessions.push({
    token,
    phone: phoneNormalized,
    expiresAt: now + CUSTOMER_SESSION_TTL_SEC * 1000,
  })
  writeSessions(sessions.slice(-500))
  return token
}

export function destroyCustomerSession(token: string | undefined): void {
  if (!token) return
  const sessions = readSessions().filter((s) => s.token !== token)
  writeSessions(sessions)
}

export function getCustomerFromRequest(req: NextRequest): CustomerAccountRecord | null {
  const token = req.cookies.get(CUSTOMER_SESSION_COOKIE)?.value
  if (!token) return null
  const now = Date.now()
  const session = readSessions().find((s) => s.token === token && s.expiresAt > now)
  if (!session) return null
  const acc = readCustomers().find((c) => c.phone === session.phone)
  return acc || null
}

export function verifyCustomerLogin(
  phoneRaw: string,
  password: string
): {
  ok: boolean
  customer?: CustomerAccountRecord
  needsPassword?: boolean
  error?: string
} {
  const norm = normalizeTurkishPhone(phoneRaw)
  if (!norm || norm.length < 10) {
    return { ok: false, error: "Geçerli bir cep telefonu numarası girin (05XX XXX XX XX)." }
  }

  const list = readCustomers()
  const acc = list.find((c) => c.phone === norm)

  if (!acc) {
    // Check if they have legacy orders created before auto-account feature
    const db = readDb()
    const legacyOrder = db.orders.find((o) => normalizeTurkishPhone(o.customer.phone) === norm)
    if (legacyOrder) {
      return {
        ok: false,
        needsPassword: true,
        error:
          "Bu telefon numarasıyla kayıtlı siparişiniz var ancak henüz şifre oluşturmamışsınız. 'Şifre Oluştur' sekmesinden sipariş numaranızla şifrenizi belirleyebilirsiniz.",
      }
    }
    return {
      ok: false,
      error: "Bu telefon numarası ile kayıtlı bir hesap veya sipariş bulunamadı.",
    }
  }

  if (!acc.passwordHash || !acc.salt) {
    return {
      ok: false,
      needsPassword: true,
      error:
        "Hesabınız için henüz şifre belirlenmemiş. 'Şifre Oluştur' sekmesinden sipariş numaranızla şifre oluşturabilirsiniz.",
    }
  }

  if (!verifyPasswordHash(password, acc.salt, acc.passwordHash)) {
    return { ok: false, error: "Telefon numarası veya şifre hatalı." }
  }

  return { ok: true, customer: acc }
}

export function setCustomerPasswordForPhone(params: {
  phoneNormalized: string
  newPassword: string
  currentPassword?: string
}): { ok: boolean; customer?: CustomerAccountRecord; error?: string } {
  const trimmed = params.newPassword.trim()
  if (trimmed.length < 4) {
    return { ok: false, error: "Şifre en az 4 karakter olmalıdır." }
  }
  const list = readCustomers()
  const idx = list.findIndex((c) => c.phone === params.phoneNormalized)
  if (idx === -1) {
    return { ok: false, error: "Müşteri hesabı bulunamadı." }
  }

  const acc = list[idx]
  if (acc.passwordHash && acc.salt) {
    if (!params.currentPassword || !verifyPasswordHash(params.currentPassword, acc.salt, acc.passwordHash)) {
      return { ok: false, error: "Mevcut şifreniz hatalı." }
    }
  }

  const salt = crypto.randomBytes(16).toString("hex")
  const updated: CustomerAccountRecord = {
    ...acc,
    salt,
    passwordHash: hashPassword(trimmed, salt),
    updatedAt: new Date().toISOString(),
  }
  list[idx] = updated
  writeCustomers(list)
  return { ok: true, customer: updated }
}

export function activateCustomerWithOrderNumber(params: {
  phoneRaw: string
  orderNumber: string
  newPassword: string
}): { ok: boolean; customer?: CustomerAccountRecord; error?: string } {
  const norm = normalizeTurkishPhone(params.phoneRaw)
  if (!norm || norm.length < 10) {
    return { ok: false, error: "Geçerli bir cep telefonu numarası girin." }
  }
  const trimmedOrderNo = params.orderNumber.trim().toUpperCase()
  if (!trimmedOrderNo) {
    return { ok: false, error: "Sipariş numaranızı girin (ör. MSK-100001)." }
  }
  const trimmedPass = params.newPassword.trim()
  if (trimmedPass.length < 4) {
    return { ok: false, error: "Şifre en az 4 karakter olmalıdır." }
  }

  const db = readDb()
  const matchedOrder = db.orders.find(
    (o) =>
      normalizeTurkishPhone(o.customer.phone) === norm &&
      (o.orderNumber || "").trim().toUpperCase() === trimmedOrderNo
  )
  if (!matchedOrder) {
    return {
      ok: false,
      error: "Bu telefon numarası ile eşleşen bir sipariş numarası bulunamadı.",
    }
  }

  const acc = upsertCustomerFromOrder(matchedOrder.customer)
  if (!acc) {
    return { ok: false, error: "Hesap oluşturulamadı." }
  }

  const list = readCustomers()
  const idx = list.findIndex((c) => c.phone === norm)
  if (idx === -1) {
    return { ok: false, error: "Hesap bulunamadı." }
  }

  const salt = crypto.randomBytes(16).toString("hex")
  const updated: CustomerAccountRecord = {
    ...list[idx],
    salt,
    passwordHash: hashPassword(trimmedPass, salt),
    updatedAt: new Date().toISOString(),
  }
  list[idx] = updated
  writeCustomers(list)
  return { ok: true, customer: updated }
}

export function clearCustomerAccountsAndSessions(): void {
  writeCustomers([])
  writeSessions([])
}

export function getPublicOrdersForCustomer(phoneNormalized: string) {
  const db = readDb()
  return db.orders
    .filter((o: ModaskopOrder) => normalizeTurkishPhone(o.customer.phone) === phoneNormalized)
    .map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      createdAt: o.createdAt,
      updatedAt: o.updatedAt,
      status: o.status,
      paymentMethod: o.paymentMethod,
      paymentStatus: o.paymentStatus,
      customer: {
        fullName: o.customer.fullName,
        phone: o.customer.phone,
        city: o.customer.city,
        district: o.customer.district,
        address: o.customer.address,
      },
      shipping: {
        carrier: o.shipping.carrier,
        trackingNumber: o.shipping.trackingNumber || "",
        trackingUrl: o.shipping.trackingUrl || "",
        transparentPackage: o.shipping.transparentPackage,
        shippingFeeKurus: o.shipping.shippingFeeKurus,
        codFeeKurus: o.shipping.codFeeKurus,
        novaStatusLabel: o.shipping.novaStatusLabel || "",
        novaCategory: o.shipping.novaCategory || undefined,
        novaCarrierBranch: o.shipping.novaCarrierBranch || "",
      },
      pricing: {
        campaignActive: o.pricing.campaignActive,
        regularSubtotalKurus: o.pricing.regularSubtotalKurus,
        campaignDiscountKurus: o.pricing.campaignDiscountKurus,
        discountedSubtotalKurus: o.pricing.discountedSubtotalKurus,
        shippingFeeKurus: o.pricing.shippingFeeKurus,
        codFeeKurus: o.pricing.codFeeKurus,
        grandTotalKurus: o.pricing.grandTotalKurus,
      },
      items: o.items.map(({ costPriceKurus: _hidden, ...publicItem }) => publicItem),
    }))
}
