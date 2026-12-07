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

    const text = `╭━━〔 🎀 𝐑𝐎𝐘𝐀𝐋 𝐌𝐀𝐉𝐄𝐒𝐓𝐘 🎀 〕━━╮
│
│  👒 𝐎𝐅𝐅𝐈𝐂𝐈𝐀𝐋 𝐎𝐖𝐍𝐄𝐑
│
│  📱 Number: +${ownerNumber}
│  💎 Status: Verified owner
│
❝ 𝑨𝒔 𝒚𝒐𝒖 𝒘𝒊𝒔𝒉, 𝒀𝒐𝒖𝒓 𝑴𝒂𝒋𝒆𝒔𝒕𝒚. 🤭 ❞
╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯`;

    await sock.sendMessage(message.key.remoteJid, { text }, { quoted: message });
  }
);
