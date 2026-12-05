import {
  existsSync,
  readFileSync,
  writeFileSync
} from "fs";

import {
  join
} from "path";

import {
  registerCommand
} from "../../lib/command.js";

import {
  reply
} from "../../lib/message.js";

import {
  config
} from "../../config.js";

import { settings } from "../../lib/database.js";


const LIST_FILE =
  join(
    config.DATA_PATH,
    "broadcast-list.json"
  );


function loadList() {
  let stored = [];

  if (existsSync(LIST_FILE)) {
    try {
      const data = JSON.parse(readFileSync(LIST_FILE, "utf8"));
      stored = Array.isArray(data) ? data : [];
    } catch {
      stored = [];
    }
  }

  // Migrate numbers saved by the earlier .addbroadcast handler into
  // the same persistent list used by the real .broadcast command.
  const legacy = Array.isArray(settings.broadcastNumbers)
    ? settings.broadcastNumbers
    : [];

  const merged = [...new Set(
    [...stored, ...legacy]
      .map(value => {
        let number = normalizeNumber(String(value || ""));
        if (number.startsWith("0") && number.length === 11) {
          number = "234" + number.slice(1);
        }
        return number;
      })
      .filter(number => number.length >= 7 && number.length <= 15)
  )];

  if (merged.length !== stored.length || merged.some((number, index) => number !== stored[index])) {
    saveList(merged);
  }

  return merged;
}


function saveList(
  list
) {

  writeFileSync(

    LIST_FILE,

    JSON.stringify(
      list,
      null,
      2
    )

  );
}


function normalizeNumber(
  value = ""
) {

  return value
    .replace(
      /[^0-9]/g,
      ""
    );
}


function sleep(ms) {

  return new Promise(
    resolve =>
      setTimeout(
        resolve,
        ms
      )
  );
}


/* ADD MANY NUMBERS
   Accepts spaces, commas, semicolons, pipes, or new lines.
   The saved recipient list has no fixed count limit.
*/
registerCommand(
  {
    name: "addbroadcast",
    category: "owner",
    ownerOnly: true,
    description: "Add many approved recipients at once"
  },
  async ({ sock, message, text }) => {
    const raw = String(text || "").trim().replace(/^\S+\s*/, "");
    const incoming = [...new Set(
      raw.split(/[\s,;|]+/)
        .map(value => {
          let number = normalizeNumber(value);
          if (number.startsWith("0") && number.length === 11) number = "234" + number.slice(1);
          return number;
        })
        .filter(number => number.length >= 7 && number.length <= 15)
    )];

    if (!incoming.length) {
      return reply(sock, message, "Paste many numbers after the command, separated by spaces, commas, or new lines. Example:\n.addbroadcast +2348012345678, +2348098765432");
    }

    const list = loadList();
    const existing = new Set(list);
    const added = incoming.filter(number => !existing.has(number));
    const merged = [...list, ...added];
    saveList(merged);

    return reply(
      sock,
      message,
      `📒 BROADCAST LIST UPDATED\n\nNumbers detected: ${incoming.length}\nNew numbers added: ${added.length}\nDuplicates skipped: ${incoming.length - added.length}\nTotal saved: ${merged.length}\n\nNo messages were sent.`
    );
  }
);


/* REMOVE NUMBER */

registerCommand(
  {
    name: "removebroadcast",
    aliases: [
      "delbroadcast"
    ],
    category: "owner",
    ownerOnly: true,
    description: "Remove a broadcast recipient"
  },

  async ({
    sock,
    message,
    args
  }) => {

    const number =
      normalizeNumber(
        args[0] || ""
      );


    if (!number) {

      return reply(
        sock,
        message,
        "Usage: .removebroadcast 23480XXXXXXXX"
      );
    }


    let list =
      loadList();


    if (
      !list.includes(number)
    ) {

      return reply(
        sock,
        message,
        "❌ That number is not on the broadcast list."
      );
    }


    list =
      list.filter(
        item =>
          item !== number
      );


    saveList(list);


    await reply(
      sock,
      message,

      `✅ Removed +${number}\n\n📢 Broadcast list: ${list.length}`
    );
  }
);


/* SHOW LIST */
registerCommand(
  {
    name: "broadcastlist",
    aliases: ["bclist"],
    category: "owner",
    ownerOnly: true,
    description: "Show saved broadcast recipients by page"
  },
  async ({ sock, message, args }) => {
    const list = loadList();
    if (!list.length) {
      return reply(sock, message, "📭 Broadcast list is empty.");
    }

    const pageSize = 50;
    const totalPages = Math.ceil(list.length / pageSize);
    const page = Math.max(1, parseInt(args?.[0] || "1", 10) || 1);
    if (page > totalPages) {
      return reply(sock, message, `That page does not exist. Total pages: ${totalPages}`);
    }

    const numbers = list.slice((page - 1) * pageSize, page * pageSize);
    const lines = numbers.map((number, index) => `${(page - 1) * pageSize + index + 1}. +${number}`);
    return reply(
      sock,
      message,
      `📢 BROADCAST LIST\n\n${lines.join("\n")}\n\nPage: ${page}/${totalPages}\nTotal numbers: ${list.length}${page < totalPages ? `\nNext: .broadcastlist ${page + 1}` : ""}`
    );
  }
);


/* CLEAR LIST */

registerCommand(
  {
    name: "clearbroadcast",
    category: "owner",
    ownerOnly: true,
    description: "Clear approved broadcast list"
  },

  async ({
    sock,
    message,
    args
  }) => {

    if (
      (
        args[0] ||
        ""
      ).toLowerCase() !==
      "confirm"
    ) {

      return reply(
        sock,
        message,

`⚠️ This removes everyone from the broadcast list.

Use:
.clearbroadcast confirm`
      );
    }


    saveList([]);


    await reply(
      sock,
      message,
      "✅ Broadcast list cleared."
    );
  }
);


/* SEND BROADCAST — message body only, one execution per WhatsApp message ID */
const processedBroadcastIds = new Set();

registerCommand(
  {
    name: "broadcast",
    aliases: ["bc"],
    category: "owner",
    ownerOnly: true,
    description: "Send plain-text message to approved broadcast recipients"
  },
  async ({ sock, rawSock, message, args }) => {
    const messageId = message?.key?.id;
    if (messageId && processedBroadcastIds.has(messageId)) {
      return;
    }
    if (messageId) {
      processedBroadcastIds.add(messageId);
      if (processedBroadcastIds.size > 5000) {
        const oldest = processedBroadcastIds.values().next().value;
        processedBroadcastIds.delete(oldest);
      }
    }

    // args are parsed by the central command dispatcher after the command word.
    // Therefore recipients get ONLY the user's message, never ".broadcast".
    const body = Array.isArray(args) ? args.join(" ").trim() : "";

    if (!body) {
      return reply(sock, message, "Usage: .broadcast Your message here");
    }

    const list = loadList();
    if (!list.length) {
      return reply(sock, message, "❌ Broadcast list is empty. Add recipients first with .addbroadcast");
    }

    await reply(sock, message, `📢 Starting broadcast to ${list.length} approved recipient(s)...`);

    let sent = 0;
    let failed = 0;

    for (const number of list) {
      try {
        const check = await sock.onWhatsApp(number);
        if (!check?.[0]?.exists) {
          failed++;
          continue;
        }

        await (rawSock || sock).sendMessage(check[0].jid || `${number}@s.whatsapp.net`, { text: body });
        sent++;
      } catch (error) {
        console.log(`Broadcast failed for ${number}:`, error?.message || error);
        failed++;
      }

      await sleep(4000 + Math.floor(Math.random() * 3000));
    }

    await reply(sock, message, `✅ BROADCAST COMPLETE

Sent: ${sent}
Failed: ${failed}
Total: ${list.length}`);
  }
);
