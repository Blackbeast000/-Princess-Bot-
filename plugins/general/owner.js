import { registerCommand } from "../../lib/command.js";
import { config } from "../../config.js";

registerCommand(
  {
    name: "owner",
    category: "general",
    description: "Show the official Princess bot owner"
  },
  async ({ sock, message }) => {
    const ownerNumber = String(config.OWNER_NUMBER || "2347053098253").replace(/[^0-9]/g, "");

    const text = `╭━━〔 ♛ 𝐏𝐑𝐈𝐍𝐂𝐄 〕━━╮
           🛸Bot owner
🪼 Name: Princess Bot Owner
📱 Number: ${ownerNumber}
💎 Status: Official Owner

      🥀 𓉳 𝐏𝐫𝐢𝐧𝐜𝐞 🥀
╰━━━━━━━━━━━━━━╯`;

    await sock.sendMessage(message.key.remoteJid, { text }, { quoted: message });
  }
);
