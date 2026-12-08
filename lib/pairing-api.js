import http from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const PORT = Number(process.env.PORT || process.env.PAIRING_API_PORT || 3000);
const RATE_LIMIT_MS = 30_000;
const recentRequests = new Map();
let serverInstance = null;
let currentSock = null;
let currentAuthState = null;
let whatsappOnline = false;
const GAMES_FILE = resolve(dirname(fileURLToPath(import.meta.url)), "../games-site/index.html");

function corsHeaders() {
  // This public pairing endpoint uses no cookies or authorization headers.
  // Wildcard CORS avoids a hard failure when the static site domain changes.
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}

function sendJson(res, status, body) {
  res.writeHead(status, {
    ...corsHeaders(),
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  res.end(JSON.stringify(body));
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", chunk => {
      raw += chunk;
      if (raw.length > 8192) {
        reject(new Error("Request body too large"));
        req.destroy();
      }
    });
    req.on("end", () => {
      try { resolve(JSON.parse(raw || "{}")); }
      catch { reject(new Error("Invalid JSON body")); }
    });
    req.on("error", reject);
  });
}

export function startPairingApi(sock, authState) {
  currentSock = sock;
  currentAuthState = authState;
  sock.ev.on("connection.update", update => {
    if (update.connection === "open") whatsappOnline = true;
    if (update.connection === "close") whatsappOnline = false;
  });

  // Keep one HTTP server running while WhatsApp sockets reconnect.
  if (serverInstance) return serverInstance;

  const server = http.createServer(async (req, res) => {
    if (req.method === "OPTIONS") {
      res.writeHead(204, corsHeaders());
      return res.end();
    }

    const url = new URL(req.url || "/", "http://localhost");
    if (req.method === "GET" && url.pathname === "/") {
      return sendJson(res, 200, {
        service: "Princess Bot Pairing API",
        online: true,
        status: "ready",
        endpoints: ["/api/status", "/api/pair"]
      });
    }

    if (req.method === "GET" && url.pathname === "/games") {
      res.writeHead(301, { Location: "/games/", "Cache-Control": "no-store" });
      return res.end();
    }
    if (req.method === "GET" && (url.pathname === "/games/" || url.pathname === "/games/index.html")) {
      try {
        const html = await readFile(GAMES_FILE, "utf8");
        res.writeHead(200, {
          ...corsHeaders(),
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-cache",
          "X-Content-Type-Options": "nosniff"
        });
        return res.end(html);
      } catch (error) {
        console.error("Princess Games page failed to load:", error?.message || error);
        return sendJson(res, 500, { error: "Princess Games is temporarily unavailable." });
      }
    }

    if (req.method === "GET" && url.pathname === "/api/status") {
      return sendJson(res, 200, {
        online: true,
        whatsappConnected: whatsappOnline,
        connectedUsers: whatsappOnline && currentAuthState?.creds?.registered ? 1 : 0,
        botName: process.env.BOT_NAME || "୨୧ ♡ Princess Bot ♡ ୨୧"
      });
    }

    if (req.method === "POST" && url.pathname === "/api/pair") {
      let body;
      try { body = await readJson(req); }
      catch (error) {
        return sendJson(res, 400, { error: error.message });
      }

      const number = String(body.number || "").replace(/\D/g, "");
      if (!/^\d{8,15}$/.test(number)) {
        return sendJson(res, 400, { error: "Enter a valid phone number with country code (8–15 digits)." });
      }

      const now = Date.now();
      const lastRequest = recentRequests.get(number) || 0;
      if (now - lastRequest < RATE_LIMIT_MS) {
        return sendJson(res, 429, { error: "Please wait 30 seconds before requesting another code for this number." });
      }
      recentRequests.set(number, now);

      // This single-socket build only supports the first linked WhatsApp session.
      // Multi-customer session isolation must be added before selling concurrent sessions.
      if (currentAuthState?.creds?.registered) {
        return sendJson(res, 409, {
          error: "This bot server already has a WhatsApp session. Multi-customer pairing is not enabled yet."
        });
      }

      try {
        if (!currentSock || !whatsappOnline) {
          return sendJson(res, 503, { error: "WhatsApp is offline. Please wait for the bot to reconnect, then try again." });
        }
        const code = await currentSock.requestPairingCode(number);
        return sendJson(res, 200, {
          code,
          message: "Enter this pairing code in WhatsApp → Linked Devices → Link a Device."
        });
      } catch (error) {
        console.error("Website pairing request failed:", error?.message || error);
        return sendJson(res, 503, {
          error: "WhatsApp could not generate a pairing code. Wait until the bot reconnects, then try again.",
          detail: String(error?.message || "WhatsApp pairing request failed").slice(0, 180)
        });
      }
    }

    return sendJson(res, 404, { error: "Not found" });
  });

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`♡ Princess pairing API listening on port ${PORT}`);
  });
  serverInstance = server;
  return server;
}
