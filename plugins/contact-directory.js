import { registerCommand } from "../lib/command.js";
import { getContactDirectory } from "../lib/contact-directory.js";

const reg = (name, description, handler) =>
  registerCommand({ name, category: "owner", description, ownerOnly: true }, handler);

const frame = body =>
  `╭━━〔 🎀 𝐏𝐑𝐈𝐍𝐂𝐄𝐒𝐒 𝐁𝐎𝐓 🎀 〕━━╮\n${body}\n\n❝ 𝑺𝒐𝒇𝒕 𝒊𝒏 𝒔𝒕𝒚𝒍𝒆, 𝒔𝒕𝒓𝒐𝒏𝒈 𝒊𝒏 𝒑𝒐𝒘𝒆𝒓. ❞\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯`;

reg("chatted", "List phone numbers from previous private WhatsApp chats", async ({ sock, message, args }) => {
  const rows = getContactDirectory("chatted");
  const page = Math.max(1, Number.parseInt(args[0] || "1", 10) || 1);
  const pageSize = 50;
  const start = (page - 1) * pageSize;
  const slice = rows.slice(start, start + pageSize);
  const lines = slice.map((row, i) => (start + i + 1) + ". +" + row.number);
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const body = "📞 PREVIOUS PRIVATE CHATS\n\n" +
    "Unique phone numbers: " + rows.length + "\n" +
    "Page: " + page + "/" + totalPages + "\n\n" +
    (lines.join("\n") || "No previous private-chat numbers have synced yet.") +
    (page < totalPages ? "\n\nNext page: .chatted " + (page + 1) : "") +
    "\n\nOnly direct phone-number chats are listed. Groups and channels are excluded.";
  return sock.sendMessage(message.key.remoteJid, { text: frame(body) }, { quoted: message });
});

reg("savedcontacts", "List saved WhatsApp contact phone numbers", async ({ sock, message, args }) => {
  const rows = getContactDirectory("saved");
  const page = Math.max(1, Number.parseInt(args[0] || "1", 10) || 1);
  const pageSize = 50;
  const start = (page - 1) * pageSize;
  const slice = rows.slice(start, start + pageSize);
  const lines = slice.map((row, i) => (start + i + 1) + ". +" + row.number + (row.name ? " — " + row.name : ""));
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const body = "👥 SAVED WHATSAPP CONTACTS\n\n" +
    "Saved numbers: " + rows.length + "\nPage: " + page + "/" + totalPages + "\n\n" +
    (lines.join("\n") || "No saved contacts have synced yet.") +
    (page < totalPages ? "\n\nNext page: .savedcontacts " + (page + 1) : "");
  return sock.sendMessage(message.key.remoteJid, { text: frame(body) }, { quoted: message });
});

reg("allnumbers", "List unique saved contacts and previous private-chat numbers", async ({ sock, message, args }) => {
  const rows = getContactDirectory("all");
  const page = Math.max(1, Number.parseInt(args[0] || "1", 10) || 1);
  const pageSize = 50;
  const start = (page - 1) * pageSize;
  const slice = rows.slice(start, start + pageSize);
  const lines = slice.map((row, i) => (start + i + 1) + ". +" + row.number +
    (row.saved && row.chatted ? " [saved + chatted]" : row.saved ? " [saved]" : " [chatted]"));
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const body = "📒 WHATSAPP NUMBER DIRECTORY\n\nUnique numbers: " + rows.length +
    "\nPage: " + page + "/" + totalPages + "\n\n" +
    (lines.join("\n") || "No numbers have synced yet.") +
    (page < totalPages ? "\n\nNext page: .allnumbers " + (page + 1) : "");
  return sock.sendMessage(message.key.remoteJid, { text: frame(body) }, { quoted: message });
});
