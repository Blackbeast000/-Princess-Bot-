import http from "node:http";
import { readFile, mkdir, readdir, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve, join } from "node:path";
import { createClient } from "./client.js";

const PORT = Number(process.env.PORT || process.env.PAIRING_API_PORT || 3000);
const RATE_LIMIT_MS = 30_000;
const PAIRING_CODE_TTL_MS = 30_000;
const pairingTimers = new Map();
const MAX_SESSIONS = Math.max(1, Number(process.env.MAX_WHATSAPP_SESSIONS || 100));
const recentRequests = new Map();
const sessions = new Map();
let serverInstance = null;
const GAMES_FILE = resolve(dirname(fileURLToPath(import.meta.url)), "../games-site/index.html");
const SESSION_ROOT = process.env.SESSIONS_PATH || "/var/data/whatsapp-sessions";

function corsHeaders() {
  return { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400", Vary: "Origin" };
}
function sendJson(res, status, body) {
  res.writeHead(status, { ...corsHeaders(), "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
}
function readJson(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", chunk => {
      raw += chunk;
      if (raw.length > 8192) { reject(new Error("Request body too large")); req.destroy(); }
    });
    req.on("end", () => { try { resolve(JSON.parse(raw || "{}")); } catch { reject(new Error("Invalid JSON body")); } });
    req.on("error", reject);
  });
}
function sessionPath(number) { return join(SESSION_ROOT, number); }
async function startSession(number) {
  const existing = sessions.get(number);
  if (existing?.sock) return existing;
  await mkdir(SESSION_ROOT, { recursive: true });
  const client = await createClient(sessionPath(number));
  const session = { number, sock: client.sock, state: client.state, online: false, connecting: true, pairingAttempt: true, startedAt: Date.now() };
  sessions.set(number, session);
  client.sock.ev.on("connection.update", update => {
    if (update.connection === "connecting") { session.connecting = true; session.online = false; }
    if (update.connection === "open") { session.connecting = false; session.online = true; session.pairingAttempt = false; clearTimeout(pairingTimers.get(number)); pairingTimers.delete(number); recentRequests.delete(number); console.log("WhatsApp session online:", number); }
    if (update.connection === "close") { session.connecting = false; session.online = false; }
  });
  client.sock.ev.on("messages.upsert", async event => {
    if (event.requestId || !["notify", "append"].includes(event.type)) return;
    for (const message of event.messages || []) {
      if (!message?.message || message.key?.remoteJid === "status@broadcast") continue;
      try {
        const core = await import("../index.js");
        await core.processSessionMessage(client.sock, message);
      } catch (error) {
        console.error("Per-account message handling failed:", number, error?.message || error);
      }
    }
  });
  return session;
}
async function restoreSessions() {
  const resetMarker = "/var/data/.princess-session-reset-v1";
  if (process.env.RESET_SESSIONS_ONCE === "true") {
    const markerExists = await readFile(resetMarker, "utf8").then(() => true).catch(() => false);
    if (!markerExists) {
      console.warn("RESET_SESSIONS_ONCE enabled: clearing all saved Princess WhatsApp sessions for a clean start.");
      await rm(SESSION_ROOT, { recursive: true, force: true });
      await rm(process.env.SESSION_PATH || "/var/data/auth_info", { recursive: true, force: true });
      await mkdir(dirname(resetMarker), { recursive: true });
      await import("node:fs/promises").then(({ writeFile }) => writeFile(resetMarker, new Date().toISOString(), "utf8"));
      console.log("All old WhatsApp auth folders cleared. New accounts can pair fresh.");
    } else {
      console.log("One-time session reset already completed; keeping newly paired accounts.");
    }
  }
  await mkdir(SESSION_ROOT, { recursive: true });
  const dirs = await readdir(SESSION_ROOT, { withFileTypes: true }).catch(() => []);
  for (const entry of dirs) {
    if (!entry.isDirectory() || !/^\d{8,15}$/.test(entry.name)) continue;
    if (sessions.size >= MAX_SESSIONS) break;
    try {
      const session = await startSession(entry.name);
      if (!session.state.creds.registered) sessions.delete(entry.name);
      else console.log("Restored saved WhatsApp session:", entry.name);
    } catch (error) { console.error("Could not restore session:", entry.name, error?.message || error); }
  }
}
export function startPairingApi() {
  if (serverInstance) return serverInstance;
  const server = http.createServer(async (req, res) => {
    if (req.method === "OPTIONS") { res.writeHead(204, corsHeaders()); return res.end(); }
    const url = new URL(req.url || "/", "http://localhost");
    if (req.method === "GET" && url.pathname === "/") return sendJson(res, 200, { service: "Princess Bot Multi-Account Pairing API", online: true, status: "ready", maxAccounts: MAX_SESSIONS, endpoints: ["/api/status", "/api/pair"] });
    if (req.method === "GET" && url.pathname === "/games") { res.writeHead(301, { Location: "/games/", "Cache-Control": "no-store" }); return res.end(); }
    if (req.method === "GET" && (url.pathname === "/games/" || url.pathname === "/games/index.html")) {
      try {
        const html = await readFile(GAMES_FILE, "utf8");
        res.writeHead(200, { ...corsHeaders(), "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache", "X-Content-Type-Options": "nosniff" });
        return res.end(html);
      } catch (error) { console.error("Princess Games page failed:", error?.message || error); return sendJson(res, 500, { error: "Princess Games is temporarily unavailable." }); }
    }
    if (req.method === "GET" && url.pathname === "/api/status") {
      const connectedUsers = [...sessions.values()].filter(s => s.online && s.state.creds.registered).length;
      return sendJson(res, 200, { online: true, whatsappConnected: connectedUsers > 0, whatsappConnecting: [...sessions.values()].some(s => s.connecting), connectedUsers, maxAccounts: MAX_SESSIONS, botName: process.env.BOT_NAME || "୨୧ ♡ Princess Bot ♡ ୨୧" });
    }
    if (req.method === "POST" && url.pathname === "/api/pair") {
      let body; try { body = await readJson(req); } catch (error) { return sendJson(res, 400, { error: error.message }); }
      const number = String(body.number || "").replace(/\D/g, "");
      if (!/^\d{8,15}$/.test(number)) return sendJson(res, 400, { error: "Enter a valid phone number with country code (8–15 digits)." });
      const now = Date.now(), lastRequest = recentRequests.get(number) || 0;
      const pending = sessions.get(number);
      if (pending && !pending.state.creds.registered && now - (pending.startedAt || lastRequest) < PAIRING_CODE_TTL_MS) return sendJson(res, 409, { error: "A pairing code is already active. Wait for its 30-second expiry, then request a fresh one." });
      if (now - lastRequest < RATE_LIMIT_MS && pending?.state.creds.registered) return sendJson(res, 429, { error: "This number is already paired. Reconnect its saved session instead of requesting another code." });
      recentRequests.set(number, now);
      if (!sessions.has(number) && sessions.size >= MAX_SESSIONS) return sendJson(res, 429, { error: "Princess Bot is at its 100-account limit right now. Please try later." });
      try {
        const session = await startSession(number);
        if (session.state.creds.registered) return sendJson(res, 409, { error: "This number is already paired. Its saved session is reconnecting; don't request another code." });
        const code = await session.sock.requestPairingCode(number);
        clearTimeout(pairingTimers.get(number));
        const expiryTimer = setTimeout(async () => {
          const current = sessions.get(number);
          if (current === session && current.pairingAttempt && !current.online) {
            sessions.delete(number); recentRequests.delete(number); pairingTimers.delete(number);
            try { current.sock.end(new Error("Pairing code expired after 30 seconds")); } catch {}
            try { await rm(sessionPath(number), { recursive: true, force: true }); } catch (error) { console.error("Expired pairing cleanup failed:", number, error?.message || error); }
            console.log("Expired uncompleted pairing request; cleared for retry:", number);
          }
        }, PAIRING_CODE_TTL_MS);
        expiryTimer.unref?.(); pairingTimers.set(number, expiryTimer);
        return sendJson(res, 200, { code, account: number, expiresIn: 30, message: "Enter this code in WhatsApp → Linked Devices → Link with phone number within 30 seconds. If it expires, request a fresh code." });
      } catch (error) {
        console.error("Pairing request failed for account:", number, error?.message || error);
        return sendJson(res, 503, { error: "Could not generate a pairing code. Try again shortly.", detail: String(error?.message || "Pairing request failed").slice(0, 180) });
      }
    }
    return sendJson(res, 404, { error: "Not found" });
  });
  server.listen(PORT, "0.0.0.0", () => console.log("Princess multi-account pairing API listening on port", PORT, "limit", MAX_SESSIONS));
  serverInstance = server;
  restoreSessions().catch(error => console.error("Session restore error:", error?.message || error));
  return server;
}
