import http from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const PORT = Number(process.env.PORT || process.env.PAIRING_API_PORT || 3000);
const SITE_ORIGIN = process.env.PAIRING_SITE_ORIGIN || "*";
const RATE_LIMIT_MS = 30_000;
const recentRequests = new Map();
const GAMES_FILE = resolve(dirname(fileURLToPath(import.meta.url)), "../games-site/index.html");

function sendJson(res, status, body, origin = "*") {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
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
  let whatsappOnline = false;
  sock.ev.on("connection.update", update => {
    if (update.connection === "open") whatsappOnline = true;
    if (update.connection === "close") whatsappOnline = false;
  });

  const server = http.createServer(async (req, res) => {
    const origin = SITE_ORIGIN === "*" ? "*" : SITE_ORIGIN;
    if (req.method === "OPTIONS") {
      res.writeHead(204, {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Max-Age": "86400"
      });
      return res.end();
    }

    const url = new URL(req.url || "/", "http://localhost");
    if (req.method === "GET" && url.pathname === "/games") {
      res.writeHead(301, { Location: "/games/", "Cache-Control": "no-store" });
      return res.end();
    }
    if (req.method === "GET" && (url.pathname === "/games/" || url.pathname === "/games/index.html")) {
      try {
        const html = await readFile(GAMES_FILE, "utf8");
        res.writeHead(200, {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-cache",
          "X-Content-Type-Options": "nosniff"
        });
        return res.end(html);
      } catch (error) {
        console.error("Princess Games page failed to load:", error?.message || error);
        return sendJson(res, 500, { error: "Princess Games is temporarily unavailable." }, origin);
      }
    }

    if (req.method === "GET" && url.pathname === "/api/status") {
      return sendJson(res, 200, {
        online: true,
        whatsappConnected: whatsappOnline || Boolean(authState.creds.registered),
        connectedUsers: authState.creds.registered ? 1 : 0,
        botName: process.env.BOT_NAME || "୨୧ ♡ Princess Bot ♡ ୨୧"
      }, origin);
    }

    if (req.method === "POST" && url.pathname === "/api/pair") {
      let body;
      try { body = await readJson(req); }
      catch (error) {
        return sendJson(res, 400, { error: error.message }, origin);
      }

      const number = String(body.number || "").replace(/\D/g, "");
      if (!/^\d{8,15}$/.test(number)) {
        return sendJson(res, 400, { error: "Enter a valid phone number with country code (8–15 digits)." }, origin);
      }

      const now = Date.now();
      const lastRequest = recentRequests.get(number) || 0;
      if (now - lastRequest < RATE_LIMIT_MS) {
        return sendJson(res, 429, { error: "Please wait 30 seconds before requesting another code for this number." }, origin);
      }
      recentRequests.set(number, now);

      if (authState.creds.registered) {
        return sendJson(res, 409, {
          error: "Princess Bot is already linked to WhatsApp. To pair a different number, first reset the saved WhatsApp session on Railway."
        }, origin);
      }

      try {
        const code = await sock.requestPairingCode(number);
        return sendJson(res, 200, {
          code,
          message: "Enter this pairing code in WhatsApp → Linked Devices → Link a Device."
        }, origin);
      } catch (error) {
        console.error("Website pairing request failed:", error?.message || error);
        return sendJson(res, 500, { error: "WhatsApp could not create a pairing code right now. Check Railway logs and try again." }, origin);
      }
    }

    return sendJson(res, 404, { error: "Not found" }, origin);
  });

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`♡ Princess pairing API listening on port ${PORT}`);
  });
  return server;
}
