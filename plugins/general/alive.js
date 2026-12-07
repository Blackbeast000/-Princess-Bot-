import { registerCommand } from "../../lib/command.js";
import { reply } from "../../lib/message.js";
import { config } from "../../config.js";
import { settings } from "../../lib/database.js";

const quotes = [
  "She was born to shine, not to fit in. 👑",
  "Her crown is quiet, but her power is loud. ✨",
  "Be the woman who chooses herself every day. 🌷",
  "Soft heart, strong mind, fearless soul. 💗",
  "She blooms beautifully in her own time. 🌸",
  "Elegance is confidence wearing a smile. 🎀",
  "Never dim your light to make others comfortable. 🦋",
  "She carries sunshine wherever she goes. ☀️",
  "Grace in her heart, fire in her spirit. 🔥",
  "Pretty mind, peaceful soul, powerful dreams. 💕",
  "She is her own kind of magic. 🪄",
  "Be soft, but never be small. 🌷",
  "Her dreams deserve her courage. 💫",
  "She turned her pain into petals. 🌹",
  "Confidence is her favorite accessory. 👒",
  "She is not everyone's cup of tea, and that's okay. 🍵",
  "Keep glowing, even when nobody is watching. ✨",
  "She knows her worth and wears it well. 💎",
  "Bloom where your heart feels free. 🌼",
  "Be a little wild and a lot wonderful. 🏝️",
  "Her peace is more precious than approval. 🕊️",
  "She writes her own fairytale. 📖",
  "Beauty begins when she believes in herself. 💗",
  "She is made of courage and little miracles. 🌟",
  "Let your confidence speak before you do. 🎀",
  "She deserves the love she gives so freely. 💞",
  "Growing through what she goes through. 🌱",
  "Her standards are high because her self-love is higher. 👑",
  "She is a masterpiece in progress. 🎨",
  "Choose joy, choose growth, choose yourself. 🦋",
  "She shines without asking permission. ✨",
  "May her life be as lovely as her heart. 🌷",
  "She is both the calm and the storm. 🌊",
  "Make your own sunshine, princess. ☀️",
  "Her story is still becoming beautiful. 📚",
  "She wears kindness like a crown. 💒",
  "She is proof that softness is strength. 🌸",
  "Don't chase the spotlight; become the glow. 💫",
  "She makes ordinary days feel magical. 🪻",
  "She is allowed to outgrow every old version of herself. 🌱",
  "Her smile is sweet, her boundaries are strong. 💗",
  "She dreams in colors nobody else can see. 🎨",
  "Be unforgettable for your kindness and courage. 🌹",
  "She doesn't compete; she creates her own lane. 🛤️",
  "Let your heart stay beautiful and your standards stay firm. 👒",
  "She is a blessing, not an option. 💎",
  "Every new day is another chance to bloom. 🌼",
  "Her future is brighter than her fears. 🌟",
  "She chooses peace over proving a point. 🕊️",
  "She is the luxury of being truly herself. 🎀",
  "Never apologize for becoming your best self. 💕",
  "She can be gentle and still move mountains. ⛰️",
  "Her magic starts with believing. 🪄",
  "She is worthy on her quiet days too. 🌷",
  "Let them meet the woman you worked hard to become. 👑",
  "She keeps her sparkle and protects her peace. ✨",
  "Her heart is gold, her spirit is free. 🦋",
  "She turns setbacks into stepping stones. 🌈",
  "She is a rare flower in a world of copies. 🌺",
  "Pretty is nice; powerful is better. 💗",
  "She will always be enough, exactly as she is. 🥹"
];

function getRuntime() {
  const seconds = Math.floor(process.uptime());
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  return [days ? `${days}d` : "", hours ? `${hours}h` : "", minutes ? `${minutes}m` : "", `${secs}s`]
    .filter(Boolean).join(" ");
}

registerCommand(
  {
    name: "alive",
    category: "general",
    description: "Check whether Princess Bot is online"
  },
  async ({ sock, message }) => {
    const quote = quotes[Math.floor(Math.random() * quotes.length)];
    const owner = settings.ownerName || settings.ownerNumber || config.OWNER_NUMBER || "Your Majesty";
    const text = settings.aliveText || `Yes, Your Majesty 🤭

🍧 𝐈'𝐦 𝐚𝐰𝐚𝐤𝐞 & 𝐨𝐧𝐥𝐢𝐧𝐞 ! 🪻

❝ 𝑺𝒉𝒆 𝒘𝒂𝒔 𝒃𝒐𝒓𝒏 𝒕𝒐 𝒔𝒉𝒊𝒏𝒆, 𝒏𝒐𝒕 𝒕𝒐 𝒇𝒊𝒕 𝒊𝒏. 👑 ❞

╭━━〔 💒 ᴘʀɪɴᴄᴇss ʙᴏᴛ ᴏɴʟɪɴᴇ 💒 〕━━╮
│ 🎀 ʙᴏᴛ : ${config.BOT_NAME}
│ 👑 ᴏᴡɴᴇʀ : ${owner}
│ 💗 ᴍᴏᴅᴇ : ${settings.mode || config.MODE}
│ 🦋 ᴘʀᴇғɪx : ${config.PREFIX}
│ ⏳ ᴜᴘᴛɪᴍᴇ : ${getRuntime()}
╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯

❝ ${quote} ❞`;

    if (settings.aliveImage) {
      await sock.sendMessage(
        message.key.remoteJid,
        { image: { url: settings.aliveImage }, caption: text },
        { quoted: message }
      );
    } else {
      await reply(sock, message, text);
    }
  }
);
