import fs from "node:fs"
import path from "node:path"
import crypto from "node:crypto"
import type { NextRequest } from "next/server"

const DATA_DIR = path.join(process.cwd(), "data")
const AUTH_FILE = path.join(DATA_DIR, "admin-auth.json")
const SESSIONS_FILE = path.join(DATA_DIR, "admin-sessions.json")

export const ADMIN_SESSION_COOKIE = "modaskop_admin_session"
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000 // 7 days

interface AdminAuthRecord {
  name: string
  email: string
  salt: string
  passwordHash: string
  updatedAt: string
}

interface SessionRecord {
  token: string
  email: string
  expiresAt: number
}

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true })
  }
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString("hex")
}

function createAuthRecord(email: string, password: string, name = "MODASKOP Yönetici"): AdminAuthRecord {
  const salt = crypto.randomBytes(16).toString("hex")
  return {
    name: name.trim() || "MODASKOP Yönetici",
    email: email.trim().toLowerCase(),
    salt,
    passwordHash: hashPassword(password, salt),
    updatedAt: new Date().toISOString(),
  }
}

export function readAdminAuth(): AdminAuthRecord {
  ensureDataDir()
  if (!fs.existsSync(AUTH_FILE)) {
    const initial = createAuthRecord("modaskop@gmail.com", "12345")
    fs.writeFileSync(AUTH_FILE, JSON.stringify(initial, null, 2), "utf-8")
    return initial
  }
  try {
    const raw = fs.readFileSync(AUTH_FILE, "utf-8")
    const parsed = JSON.parse(raw) as Partial<AdminAuthRecord>
    if (parsed.email && parsed.salt && parsed.passwordHash) {
      return {
        name: parsed.name || "MODASKOP Yönetici",
        email: parsed.email,
        salt: parsed.salt,
        passwordHash: parsed.passwordHash,
        updatedAt: parsed.updatedAt || new Date().toISOString(),
      }
    }
  } catch {
    // fall through to recreate
  }
  const fallback = createAuthRecord("modaskop@gmail.com", "12345")
  fs.writeFileSync(AUTH_FILE, JSON.stringify(fallback, null, 2), "utf-8")
  return fallback
}

export function writeAdminAuth(record: AdminAuthRecord): void {
  ensureDataDir()
  const tmp = `${AUTH_FILE}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(record, null, 2), "utf-8")
  fs.renameSync(tmp, AUTH_FILE)
}

export function verifyAdminCredentials(email: string, password: string): boolean {
  const rec = readAdminAuth()
  if (email.trim().toLowerCase() !== rec.email.trim().toLowerCase()) {
    return false
  }
  const candidate = hashPassword(password, rec.salt)
  const a = Buffer.from(candidate, "hex")
  const b = Buffer.from(rec.passwordHash, "hex")
  if (a.length !== b.length) return false
  return crypto.timingSafeEqual(a, b)
}

export function updateAdminCredentials(params: {
  currentPassword: string
  newPassword: string
  newEmail?: string
  newName?: string
}): { ok: boolean; error?: string; email?: string; name?: string } {
  const rec = readAdminAuth()
  if (!verifyAdminCredentials(rec.email, params.currentPassword)) {
    return { ok: false, error: "Mevcut şifre hatalı." }
  }
  const trimmedPass = params.newPassword.trim()
  if (trimmedPass.length < 4) {
    return { ok: false, error: "Yeni şifre en az 4 karakter olmalıdır." }
  }
  const nextEmail = (params.newEmail || rec.email).trim().toLowerCase()
  if (!nextEmail || !nextEmail.includes("@")) {
    return { ok: false, error: "Geçerli bir e-posta adresi girin." }
  }
  const nextName = (params.newName || rec.name || "MODASKOP Yönetici").trim()
  const updated = createAuthRecord(nextEmail, trimmedPass, nextName)
  writeAdminAuth(updated)
  return { ok: true, email: updated.email, name: updated.name }
}

function readSessions(): SessionRecord[] {
  ensureDataDir()
  if (!fs.existsSync(SESSIONS_FILE)) return []
  try {
    const raw = fs.readFileSync(SESSIONS_FILE, "utf-8")
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    const now = Date.now()
    return parsed.filter(
      (s): s is SessionRecord =>
        Boolean(s && typeof s.token === "string" && typeof s.expiresAt === "number" && s.expiresAt > now)
    )
  } catch {
    return []
  }
}

function writeSessions(sessions: SessionRecord[]): void {
  ensureDataDir()
  const tmp = `${SESSIONS_FILE}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(sessions, null, 2), "utf-8")
  fs.renameSync(tmp, SESSIONS_FILE)
}

export function createAdminSession(email: string): SessionRecord {
  const sessions = readSessions()
  const session: SessionRecord = {
    token: crypto.randomBytes(32).toString("hex"),
    email: email.trim().toLowerCase(),
    expiresAt: Date.now() + SESSION_TTL_MS,
  }
  sessions.push(session)
  writeSessions(sessions.slice(-30))
  return session
}

export function destroyAdminSession(token: string | undefined): void {
  if (!token) return
  const sessions = readSessions().filter((s) => s.token !== token)
  writeSessions(sessions)
}

export function getAdminSessionFromRequest(req: NextRequest): SessionRecord | null {
  const token = req.cookies.get(ADMIN_SESSION_COOKIE)?.value
  if (!token) return null
  const sessions = readSessions()
  return sessions.find((s) => s.token === token) || null
}
