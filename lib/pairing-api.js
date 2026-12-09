import http from "node:http";
import { mkdir, readdir, rm, readFile, writeFile, rename } from "node:fs/promises";
import { resolve, join } from "node:path";
import { createClient } from "./client.js";

const PORT = Number(process.env.PORT || process.env.PAIRING_API_PORT || 10000);
const CODE_TTL_MS = 90_000;
const REQUEST_TIMEOUT_MS = 25_000;
const MAX_SESSIONS = Math.max(1, Number(process.env.MAX_WHATSAPP_SESSIONS || 100));
const SESSION_ROOT = process.env.SESSIONS_PATH || "/var/data/whatsapp-sessions";
const LINKED_FILE = join(SESSION_ROOT, "linked-accounts.json");
const pending = new Map();
const linked = new Map();
let serverInstance;

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const accountPath = number => join(SESSION_ROOT, number);

function headers() {
  return { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400", Vary: "Origin" };
}
function send(res, status, data) {
  res.writeHead(status, { ...headers(), "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(data));
}
function readBody(req) {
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
async function saveLinkedList() {
  const numbers = [...linked.keys()];
  const temp = LINKED_FILE + ".tmp";
  await writeFile(temp, JSON.stringify(numbers, null, 2), "utf8");
  await rename(temp, LINKED_FILE);
}
async function removeAccount(number, session = null) {
  const current = pending.get(number) || linked.get(number);
  if (session && current && current !== session) return;
  pending.delete(number);
  linked.delete(number);
  if (session?.timer) clearTimeout(session.timer);
  try { current?.sock?.end(new Error("Pairing attempt reset")); } catch {}
  await rm(accountPath(number), { recursive: true, force: true }).catch(() => {});
  await saveLinkedList().catch(() => {});
}
function attachAccount(number, client, isPending, existingSession = null) {
  const session = existingSession || { number, sock: client.sock, state: client.state, online: false, closed: false, linked: !isPending, timer: null, createdAt: Date.now() };
  session.sock = client.sock;
  session.state = client.state;
  session.closed = false;
  const map = isPending ? pending : linked;
  map.set(number, session);
  client.sock.ev.on("connection.update", async update => {
    if (update.isNewLogin) {
      session.online = false;
      session.linked = true;
      if (session.timer) clearTimeout(session.timer);
      session.timer = null;
      pending.delete(number);
      linked.set(number, session);
      await saveLinkedList().catch(error => console.error("New-login index save failed:", error.message));
      console.log("WhatsApp pairing accepted; reconnecting registered session:", number);
    }
    if (update.connection === "open") {
      session.online = true;
      session.closed = false;
      session.linked = true;
      if (session.timer) clearTimeout(session.timer);
      session.timer = null;
      pending.delete(number);
      linked.set(number, session);
      await saveLinkedList().catch(error => console.error("Linked account index save failed:", error.message));
      console.log("Princess WhatsApp account linked and saved:", number);
    }
    if (update.connection === "close") {
      session.online = false;
      session.closed = true;
      const code = update.lastDisconnect?.error?.output?.statusCode;
      console.warn("Account socket closed:", number, code || "unknown");
      if (code === 515 && session.linked && !session.reconnecting) {
        session.reconnecting = true;
        console.log("WhatsApp restartRequired (515); reconnecting with saved credentials:", number);
        try {
          const nextClient = await createClient(accountPath(number));
          attachAccount(number, nextClient, false, session);
          session.reconnecting = false;
        } catch (error) {
          session.reconnecting = false;
          console.error("Reconnect after pairing failed:", number, error?.message || error);
        }
      }
      if (code === 401 && linked.get(number) === session) {
        await removeAccount(number, session);
        console.warn("Logged-out linked account cleared for fresh pairing:", number);
      }
    }
  });
  client.sock.ev.on("messages.upsert", async event => {
    if (event.requestId || !["notify", "append"].includes(event.type)) return;
    for (const message of event.messages || []) {
      if (!message?.message || message.key?.remoteJid === "status@broadcast") continue;
      try {
        const core = await import("../index.js");
        await core.processSessionMessage(client.sock, message, number);
      } catch (error) {
        console.error("Per-account message handling failed:", number, error?.message || error);
      }
    }
  });
  return session;
}
async function restoreLinkedAccounts() {
  await mkdir(SESSION_ROOT, { recursive: true });
  // API-only hosting has no single-owner socket; remove the abandoned legacy auth folder.
  await rm(process.env.SESSION_PATH || "/var/data/auth_info", { recursive: true, force: true }).catch(() => {});
  let saved = [];
  try { saved = JSON.parse(await readFile(LINKED_FILE, "utf8")); } catch {}
  const valid = new Set(saved.filter(number => /^\d{8,15}$/.test(String(number))));
  const entries = await readdir(SESSION_ROOT, { withFileTypes: true }).catch(() => []);
  // Anything not in the successful-link index is a failed/abandoned attempt; remove it.
  for (const entry of entries) {
    if (entry.isDirectory() && /^\d{8,15}$/.test(entry.name) && !valid.has(entry.name)) {
      await rm(accountPath(entry.name), { recursive: true, force: true });
      console.log("Removed abandoned pairing auth folder:", entry.name);
    }
  }
  for (const number of valid) {
    if (linked.size >= MAX_SESSIONS) break;
    try {
      const client = await createClient(accountPath(number));
      if (!client.state.creds.registered) {
        await rm(accountPath(number), { recursive: true, force: true });
        valid.delete(number);
        continue;
      }
      attachAccount(number, client, false);
      console.log("Restoring successfully linked account:", number);
    } catch (error) {
      console.error("Could not restore linked account:", number, error?.message || error);
    }
  }
  await saveLinkedList();
}
async function requestPairCode(number) {
  if (linked.has(number)) {
    const session = linked.get(number);
    if (session?.state?.creds?.registered) {
      return { alreadyLinked: true, online: Boolean(session.online) };
    }
  }
  if (pending.has(number)) {
    const active = pending.get(number);
    if (Date.now() - active.createdAt < CODE_TTL_MS) throw new Error("A code is already active for this number. Wait 90 seconds or let it expire, then request again.");
    await removeAccount(number, active);
  }
  if (linked.size >= MAX_SESSIONS) throw new Error("Princess Bot has reached its multi-account capacity. Try again later.");
  // Every request starts with a brand-new temporary auth directory for that phone.
  await rm(accountPath(number), { recursive: true, force: true });
  const client = await createClient(accountPath(number));
  if (client.state.creds.registered) {
    try { client.sock.end(new Error("Stale credentials before pairing")); } catch {}
    await rm(accountPath(number), { recursive: true, force: true });
    throw new Error("Old unlinked credentials were cleared. Please submit the number again for a fresh code.");
  }
  const session = attachAccount(number, client, true);
  // Baileys needs its WebSocket handshake underway before it can issue a pairing code.
  await sleep(1800);
  if (session.closed) {
    await removeAccount(number, session);
    throw new Error("WhatsApp closed the temporary connection before a code could be issued. Please retry once.");
  }
  const code = await Promise.race([
    client.sock.requestPairingCode(number),
    sleep(REQUEST_TIMEOUT_MS).then(() => { throw new Error("WhatsApp pairing timed out. The temporary session was cleared; you may request a new code."); })
  ]);
  session.createdAt = Date.now();
  session.timer = setTimeout(() => {
    if (pending.get(number) === session && !session.online) {
      console.log("Pairing code expired without WhatsApp link; deleting temporary auth:", number);
      removeAccount(number, session).catch(error => console.error("Expired auth cleanup error:", error.message));
    }
  }, CODE_TTL_MS);
  session.timer.unref?.();
  return { code, expiresIn: 90 };
}

export function startPairingApi() {
  if (serverInstance) return serverInstance;
  const server = http.createServer(async (req, res) => {
    if (req.method === "OPTIONS") { res.writeHead(204, headers()); return res.end(); }
    const url = new URL(req.url || "/", "http://localhost");
    if (req.method === "GET" && url.pathname === "/") return send(res, 200, { service: "Princess Bot Pairing API", online: true, status: "ready", maxAccounts: MAX_SESSIONS });
    if (req.method === "GET" && url.pathname === "/api/status") {
      const onlineCount = [...linked.values()].filter(session => session.online && session.state.creds.registered).length;
      return send(res, 200, { online: true, whatsappConnected: onlineCount > 0, connectedUsers: onlineCount, maxAccounts: MAX_SESSIONS, botName: process.env.BOT_NAME || "୨ৎ Princess Bot ♡" });
    }
    if (req.method === "POST" && url.pathname === "/api/pair") {
      let body;
      try { body = await readBody(req); } catch (error) { return send(res, 400, { error: error.message }); }
      const number = String(body.number || "").replace(/\D/g, "");
      if (!/^\d{8,15}$/.test(number)) return send(res, 400, { error: "Enter a valid phone number with country code (8–15 digits)." });
      if (pending.has(number) && Date.now() - pending.get(number).createdAt < CODE_TTL_MS) {
        return send(res, 409, { error: "A pairing code is active. If you did not link it, wait for the 90-second expiry and request a fresh code." });
      }
      try {
        const result = await requestPairCode(number);
        if (result.alreadyLinked) return send(res, 409, { error: result.online ? "This WhatsApp number is already linked and online." : "This WhatsApp number is linked; the saved bot session is reconnecting." });
        return send(res, 200, { code: result.code, account: number, expiresIn: result.expiresIn, message: "Enter the code in WhatsApp → Linked Devices → Link with phone number within 90 seconds. If you do not link it, the temporary session is deleted and you can request another code." });
      } catch (error) {
        console.error("Pair code generation failed:", number, error?.message || error);
        await removeAccount(number).catch(() => {});
        const reason = String(error?.message || error?.data?.text || "").toLowerCase();
        if (reason.includes("rate-overlimit") || reason.includes("429")) {
          return send(res, 429, { error: "WhatsApp has temporarily rate-limited pairing for this number (rate-overlimit). This is a WhatsApp-side limit, not a website input problem. Stop requesting codes for this number and wait at least 30 minutes before trying once again. Repeated attempts can extend the restriction. Other numbers may still pair normally." });
        }
        return send(res, 503, { error: error?.message || "Pairing code generation failed. The failed temporary session has been cleared; you can request a new code." });
      }
    }
    return send(res, 404, { error: "Not found" });
  });
  server.listen(PORT, "0.0.0.0", () => console.log("Princess clean multi-account pairing API listening on", PORT, "max", MAX_SESSIONS));
  serverInstance = server;
  restoreLinkedAccounts().catch(error => console.error("Linked-session restore failed:", error?.message || error));
  return server;
}
