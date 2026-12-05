import fs from "fs";
import path from "path";
import {
  downloadMediaMessage
} from "@whiskeysockets/baileys";

import {
  registerCommand
} from "../../lib/command.js";

import {
  reply
} from "../../lib/message.js";

import {
  config
} from "../../config.js";


const LIST_FILE =
  path.join(
    config.DATA_PATH,
    "broadcast-list.json"
  );


function loadList() {

  try {

    if (
      !fs.existsSync(
        LIST_FILE
      )
    ) {

      return [];
    }


    const data =
      JSON.parse(
        fs.readFileSync(
          LIST_FILE,
          "utf8"
        )
      );


    return Array.isArray(data)
      ? data
      : [];

  } catch {

    return [];
  }

}


function saveList(list) {

  fs.writeFileSync(
    LIST_FILE,
    JSON.stringify(
      list,
      null,
      2
    )
  );

}


function cleanNumber(value) {

  let number =
    String(value || "")
      .replace(/\D/g, "");


  if (!number) {

    return null;
  }


  if (
    number.startsWith("0") &&
    number.length === 11
  ) {

    number =
      "234" +
      number.slice(1);

  }


  if (
    number.length < 7 ||
    number.length > 15
  ) {

    return null;
  }


  return number;
}


function getQuotedDocument(
  message
) {

  const context =
    message.message
      ?.extendedTextMessage
      ?.contextInfo;


  const quoted =
    context?.quotedMessage;


  if (!quoted) {

    return null;
  }


  const document =
    quoted.documentMessage;


  if (!document) {

    return null;
  }


  return {
    key: {
      remoteJid:
        message.key.remoteJid,

      fromMe:
        false,

      id:
        context.stanzaId,

      participant:
        context.participant
    },

    message: {
      documentMessage:
        document
    }
  };
}


registerCommand(
  {
    name:
      "importbroadcast",

    aliases: [
      "importbc"
    ],

    category:
      "owner",

    ownerOnly:
      true,

    description:
      "Import broadcast numbers from a TXT file"
  },

  async ({
    sock,
    message
  }) => {

    const quoted =
      getQuotedDocument(
        message
      );


    if (!quoted) {

      return reply(
        sock,
        message,
        "❌ Send a TXT file containing one number per line, then reply to it with .importbroadcast"
      );
    }


    try {

      const buffer =
        await downloadMediaMessage(
          quoted,
          "buffer",
          {},
          {
            reuploadRequest:
              sock.updateMediaMessage
          }
        );


      const text =
        buffer.toString(
          "utf8"
        );


      const rawNumbers =
        text.split(
          /\r?\n/
        );


      const imported =
        [];


      let invalid = 0;


      for (
        const raw
        of rawNumbers
      ) {

        const number =
          cleanNumber(
            raw
          );


        if (!number) {

          invalid++;

          continue;
        }


        imported.push(
          number
        );

      }


      const existing =
        loadList();


      const before =
        existing.length;


      const merged =
        [
          ...new Set([
            ...existing,
            ...imported
          ])
        ];


      saveList(
        merged
      );


      const added =
        merged.length -
        before;


      await reply(
        sock,
        message,

        `✅ *BROADCAST IMPORT COMPLETE*

📥 Imported: ${imported.length}
➕ New numbers: ${added}
♻️ Duplicates skipped: ${
          imported.length -
          added
        }
⚠️ Invalid skipped: ${invalid}
📋 Total broadcast list: ${merged.length}`
      );


    } catch (error) {

      console.log(
        "Import broadcast error:",
        error
      );


      await reply(
        sock,
        message,
        `❌ Import failed:\n${
          error?.message ||
          "Unknown error"
        }`
      );

    }

  }
);
