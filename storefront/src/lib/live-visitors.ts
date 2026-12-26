import type { ModaskopDbState } from "@/lib/server-db"

export interface LiveVisitorSummary {
  count: number
  mobile: number
  desktop: number
  windowMinutes: number
}

interface LiveVisitorRecord {
  lastSeen: number
  device: "mobile" | "desktop"
}

const DEFAULT_WINDOW_MS = 30 * 60 * 1000 // 30 minutes (matches GA4 Realtime)

const globalStore = globalThis as typeof globalThis & {
  __mskLiveVisitors?: Map<string, LiveVisitorRecord>
}

function getStore(): Map<string, LiveVisitorRecord> {
  if (!globalStore.__mskLiveVisitors) {
    globalStore.__mskLiveVisitors = new Map()
  }
  return globalStore.__mskLiveVisitors
}

export function recordLiveVisitor(sessionId: string, device: "mobile" | "desktop"): void {
  const sid = String(sessionId || "").trim().slice(0, 80)
  if (!sid) return
  const store = getStore()
  const now = Date.now()
  store.set(sid, {
    lastSeen: now,
    device: device === "mobile" ? "mobile" : "desktop",
  })

  // Periodically prune entries older than the 30-minute window
  if (store.size > 200) {
    const cutoff = now - DEFAULT_WINDOW_MS
    for (const [key, val] of store.entries()) {
      if (val.lastSeen < cutoff) store.delete(key)
    }
  }
}

export function clearLiveVisitors(): void {
  getStore().clear()
}

export function getLiveVisitorSummary(
  events: ModaskopDbState["events"],
  windowMs: number = DEFAULT_WINDOW_MS
): LiveVisitorSummary {
  const now = Date.now()
  const cutoff = now - windowMs
  const activeSessionDevice = new Map<string, "mobile" | "desktop">()

  // 1. In-memory live heartbeats (zero disk bloat, kept alive while tabs stay open)
  const store = getStore()
  for (const [sid, info] of store.entries()) {
    if (info.lastSeen >= cutoff) {
      activeSessionDevice.set(sid, info.device)
    } else {
      store.delete(sid)
    }
  }

  // 2. Fallback / merge with persisted events (survives server restarts)
  for (const ev of events) {
    const ts = new Date(ev.createdAt).getTime()
    if (!Number.isFinite(ts) || ts < cutoff) continue
    const sid = ev.sessionId || ev.eventId || ev.id
    if (!activeSessionDevice.has(sid)) {
      activeSessionDevice.set(sid, ev.device === "mobile" ? "mobile" : "desktop")
    }
  }

  let mobile = 0
  let desktop = 0
  for (const dev of activeSessionDevice.values()) {
    if (dev === "mobile") mobile += 1
    else desktop += 1
  }

  return {
    count: activeSessionDevice.size,
    mobile,
    desktop,
    windowMinutes: Math.round(windowMs / 60000),
  }
}
