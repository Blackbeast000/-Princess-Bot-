import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { join } from "path";
import { config } from "../config.js";

const FILE = join(config.DATA_PATH, "contact-directory.json");
const contacts = new Map();
let loaded = false;

function ensureLoaded() {
  if (loaded) return;
  loaded = true;
  try {
    if (!existsSync(config.DATA_PATH)) mkdirSync(config.DATA_PATH, { recursive: true });
    const rows = JSON.parse(readFileSync(FILE, "utf8"));
    for (const row of Array.isArray(rows) ? rows : []) {
      if (row?.number) contacts.set(String(row.number), row);
    }
  } catch {}
}

function persist() {
  if (!existsSync(config.DATA_PATH)) mkdirSync(config.DATA_PATH, { recursive: true });
  writeFileSync(FILE, JSON.stringify([...contacts.values()]), { mode: 0o600 });
}

function numberFromJid(jid) {
  const value = String(jid || "");
  if (!value.endsWith("@s.whatsapp.net")) return "";
  const number = value.slice(0, value.indexOf("@")).replace(/[^0-9]/g, "");
  return number.length >= 7 ? number : "";
}

function upsert(number, patch = {}) {
  ensureLoaded();
  const clean = String(number || "").replace(/[^0-9]/g, "");
  if (clean.length < 7) return false;
  const previous = contacts.get(clean) || {
    number: clean, name: "", saved: false, chatted: false,
    firstSeen: Date.now(), lastSeen: 0
  };
  contacts.set(clean, { ...previous, ...patch, number: clean });
  return true;
}

export function addSavedContact(contact) {
  const number = numberFromJid(contact?.id || contact?.jid || contact?.phoneNumber);
  if (!number) return false;
  upsert(number, {
    saved: true,
    name: String(contact?.name || contact?.notify || contact?.verifiedName || "").trim().slice(0, 100)
  });
  persist();
  return true;
}

export function addChattedJid(jid, timestamp = Date.now()) {
  const number = numberFromJid(jid);
  if (!number) return false;
  upsert(number, { chatted: true, lastSeen: Math.max(Number(timestamp) || Date.now(), 0) });
  persist();
  return true;
}

export function importHistorySync({ chats = [], contacts: syncedContacts = [], messages = [] } = {}) {
  ensureLoaded();
  for (const contact of syncedContacts) addSavedContact(contact);
  for (const chat of chats) {
    const jid = chat?.id || chat?.jid;
    if (jid) addChattedJid(jid, Number(chat?.conversationTimestamp || chat?.lastMessageRecvTimestamp || 0) * 1000 || Date.now());
  }
  for (const message of messages) {
    const jid = message?.key?.remoteJid;
    if (jid && !message.key?.fromMe) addChattedJid(jid, Number(message.messageTimestamp || 0) * 1000 || Date.now());
    else if (jid && message.key?.fromMe) addChattedJid(jid, Number(message.messageTimestamp || 0) * 1000 || Date.now());
  }
  persist();
  return { chats: chats.length, contacts: syncedContacts.length, messages: messages.length };
}

export function getContactDirectory(filter = "all") {
  ensureLoaded();
  return [...contacts.values()]
    .filter(row => filter === "saved" ? row.saved : filter === "chatted" ? row.chatted : true)
    .sort((a, b) => (b.lastSeen || 0) - (a.lastSeen || 0));
}
