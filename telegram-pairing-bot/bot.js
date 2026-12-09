import http from "node:http";

const TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const PAIR_API_URL = (process.env.PAIR_API_URL || "").replace(/\/$/, "");
const PORT = Number(process.env.PORT || 10000);
const API_TIMEOUT_MS = 30000;
const perUserCooldown = new Map();
let offset = 0;

if (!TOKEN) throw new Error("Missing TELEGRAM_BOT_TOKEN environment variable");
if (!PAIR_API_URL) throw new Error("Missing PAIR_API_URL environment variable");

const tg = async (method, body = {}) => {
  const response = await fetch(`https://api.telegram.org/bot${TOKEN}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body)
  });
  const data = await response.json();
  if (!data.ok) throw new Error(data.description || `Telegram API ${method} failed`);
  return data.result;
};

const send = (chatId, text, extra = {}) => tg("sendMessage", {
  chat_id: chatId, text, ...extra, disable_web_page_preview: true
});

const normalizeNumber = input => {
  const number = String(input || "").replace(/[+\\s()\\-]/g, "");
  return /^\\d{8,15}$/.test(number) ? number : null;
};

async function handleMessage(message) {
  if (!message?.chat?.id || !message.from || message.from.is_bot) return;
  const chatId = message.chat.id;
  const userId = message.from.id;
  const text = String(message.text || "").trim();

  if (message.chat.type !== "private") {
    await send(chatId, "Please message Princess Pairing Bot privately to protect your number and pairing code.");
    return;
  }

  if (text === "/start" || text === "/help") {
    await send(chatId,
      "୨ৎ PRINCESS BOT — WHATSAPP PAIRING ♡\n\nSend your WhatsApp number with country code (digits only or + allowed).\nExample: +2348012345678\n\nI'll request a pairing code for your own WhatsApp account and return it here. Never share that code with anyone else.\n\nCode window: 90 seconds.");
    return;
  }

  if (text === "/cancel") {
    await send(chatId, "I can't cancel a WhatsApp session remotely yet. If a code is active, wait for its 90-second window to expire before requesting another.");
    return;
  }

  const number = normalizeNumber(text);
  if (!number) {
    await send(chatId, "Please send a valid WhatsApp phone number including country code. Example: +2348012345678");
    return;
  }

  const last = perUserCooldown.get(userId) || 0;
  if (Date.now() - last < 15000) {
    await send(chatId, "Please wait 15 seconds before requesting another code.");
    return;
  }
  perUserCooldown.set(userId, Date.now());

  await send(chatId, "Requesting a fresh pairing code for your number. Please wait…");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
  try {
    const response = await fetch(`${PAIR_API_URL}/api/pair`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ number }),
      signal: controller.signal
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = String(data.error || data.message || "Pairing request failed");
      await send(chatId, error.includes("already") || data.alreadyLinked
        ? "This WhatsApp number has a saved linked session already. If it is yours and you need to reconnect, contact the bot administrator to reset that account safely."
        : `Could not generate a code: ${error}\nPlease wait a little and try again.`);
      return;
    }
    if (data.alreadyLinked) {
      await send(chatId, "This number already has a saved linked Princess Bot session. It won't create a duplicate pairing session.");
      return;
    }
    if (!data.code) {
      await send(chatId, "The pairing service did not return a code. Please try again shortly.");
      return;
    }
    await send(chatId,
      `୨ৎ YOUR PRINCESS PAIRING CODE ♡\n\n${data.code}\n\nOpen WhatsApp → Linked devices → Link a device → Link with phone number, then enter this code.\n\nCode window: ${data.expiresIn || 90} seconds. Keep this code private.`);
  } catch (error) {
    await send(chatId, "Pairing server is temporarily unreachable. Please try again in a moment.");
    console.error("Pairing request failed:", error.message);
  } finally {
    clearTimeout(timeout);
  }
}

const server = http.createServer((req, res) => {
  if (req.method === "GET" && req.url === "/") {
    res.writeHead(200, { "content-type": "application/json" });
    return res.end(JSON.stringify({ service: "Princess Telegram Pairing Bot", status: "running" }));
  }
  res.writeHead(404);
  res.end("Not found");
});
server.listen(PORT, () => console.log("Princess Telegram pairing bot health server listening on", PORT));

async function poll() {
  while (true) {
    try {
      const updates = await tg("getUpdates", { offset, timeout: 25, allowed_updates: ["message"] });
      for (const update of updates) {
        offset = update.update_id + 1;
        handleMessage(update.message).catch(error => console.error("Telegram message handler:", error.message));
      }
    } catch (error) {
      console.error("Telegram polling error:", error.message);
      await new Promise(resolve => setTimeout(resolve, 3000));
    }
  }
}
poll();
