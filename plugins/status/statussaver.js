import { downloadContentFromMessage } from "@whiskeysockets/baileys";
import { registerCommand } from "../../lib/command.js";
import { reply, unwrapMessage, isOwner } from "../../lib/message.js";

async function downloadMedia(message, type) {
  const stream = await downloadContentFromMessage(message, type);

  const chunks = [];

  for await (const chunk of stream) {
    chunks.push(chunk);
  }

  return Buffer.concat(chunks);
}

function getQuotedStatus(message) {
  const msg = unwrapMessage(message.message);

  const context =
    msg?.extendedTextMessage?.contextInfo ||
    msg?.imageMessage?.contextInfo ||
    msg?.videoMessage?.contextInfo;

  if (!context?.quotedMessage) return null;

  // Make sure the quoted message is actually a WhatsApp Status
  if (context.remoteJid !== "status@broadcast") {
    return null;
  }

  return unwrapMessage(context.quotedMessage);
}

async function reactToMessage(sock, message, emoji) {
  await sock.sendMessage(message.key.remoteJid, {
    react: {
      text: emoji,
      key: message.key
    }
  });
}

registerCommand(
  {
    name: "sharp",
    aliases: [],
    category: "status",
    description: "Save a replied WhatsApp Status",
    ownerOnly: true
  },

  async ({ sock, message }) => {
    if (!isOwner(message)) {
      return reply(sock, message, "❌ Owner only.");
    }

    const quoted = getQuotedStatus(message);

    if (!quoted) {
      return reply(
        sock,
        message,
        "❌ Reply directly to a WhatsApp Status with .sharp"
      );
    }

    // Get owner number from Railway
    const ownerNumber = process.env.OWNER_NUMBER;

    if (!ownerNumber) {
      console.error("❌ OWNER_NUMBER is not configured in Railway.");

      return reply(
        sock,
        message,
        "❌ Owner number is not configured."
      );
    }

    // Convert owner number to WhatsApp JID
    const cleanOwnerNumber = ownerNumber.replace(/\D/g, "");
    const ownerJid = `${cleanOwnerNumber}@s.whatsapp.net`;

    try {

      // =========================
      // IMAGE STATUS
      // =========================
      if (quoted.imageMessage) {
        const buffer = await downloadMedia(
          quoted.imageMessage,
          "image"
        );

        await sock.sendMessage(ownerJid, {
          image: buffer,
          caption: "📷 *SHARP STATUS SAVER*\n\n✅ Image status saved successfully."
        });

        // React with 🪄 instead of sending a confirmation
        await reactToMessage(sock, message, "🪄");

        return;
      }

      // =========================
      // VIDEO STATUS
      // =========================
      if (quoted.videoMessage) {
        const buffer = await downloadMedia(
          quoted.videoMessage,
          "video"
        );

        await sock.sendMessage(ownerJid, {
          video: buffer,
          caption: "🎥 *SHARP STATUS SAVER*\n\n✅ Video status saved successfully."
        });

        // React with 🪄 instead of sending a confirmation
        await reactToMessage(sock, message, "🪄");

        return;
      }

      // =========================
      // UNSUPPORTED STATUS
      // =========================
      return reply(
        sock,
        message,
        "❌ This status type isn't supported yet.\n\nSupported: 📷 Image and 🎥 Video"
      );

    } catch (error) {
      console.error("SHARP STATUS SAVER ERROR:", error);

      return reply(
        sock,
        message,
        "❌ I couldn't save this status.\nThe status may have expired or its media may no longer be available."
      );
    }
  }
);
