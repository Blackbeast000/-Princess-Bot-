import {
  registerCommand
} from "../../lib/command.js";

import {
  isOwner,
  normalizeNumber,
  reply,
  unwrapMessage
} from "../../lib/message.js";

import {
  config
} from "../../config.js";

import {
  settings,
  saveSettings
} from "../../lib/database.js";


function getContext(
  message
) {

  const msg =
    unwrapMessage(
      message.message
    );


  for (
    const value of Object.values(msg)
  ) {

    if (
      value &&
      typeof value === "object" &&
      value.contextInfo
    ) {

      return value.contextInfo;
    }

  }

  return null;
}


async function resolveTarget(
  sock,
  message,
  args = []
) {

  const context =
    getContext(message);


  const mention =
    context
      ?.mentionedJid
      ?.[0];


  if (mention) {

    return mention;
  }


  if (
    context?.participant
  ) {

    return context.participant;
  }


  const number =
    (args[0] || "")
      .replace(
        /[^0-9]/g,
        ""
      );


  if (
    number.length < 7
  ) {

    return null;
  }


  try {

    const result =
      await sock.onWhatsApp(
        number
      );


    return (
      result?.[0]?.jid ||
      `${number}@s.whatsapp.net`
    );

  } catch {

    return `${number}@s.whatsapp.net`;
  }
}


function save() {

  saveSettings(
    settings
  );
}


registerCommand(
  {
    name: "public",
    category: "owner",
    ownerOnly: true
  },

  async ({
    sock,
    message
  }) => {

    settings.mode =
      "public";

    save();


    await reply(
      sock,
      message,
      "Yes, Your Majesty 🤭\n\n🌍 𝐏𝐑𝐈𝐍𝐂𝐄𝐒𝐒 𝐁𝐎𝐓 𝐈𝐒 𝐍𝐎𝐖 𝐏𝐔𝐁𝐋𝐈𝐂 ! 🎀"
    );
  }
);


registerCommand(
  {
    name: "private",
    aliases: ["self"],
    category: "owner",
    ownerOnly: true
  },

  async ({
    sock,
    message
  }) => {

    settings.mode =
      "private";

    save();


    await reply(
      sock,
      message,
      "As you wish, Your Majesty 🤭\n\n🔒 𝐏𝐑𝐈𝐍𝐂𝐄𝐒𝐒 𝐁𝐎𝐓 𝐈𝐒 𝐍𝐎𝐖 𝐏𝐑𝐈𝐕𝐀𝐓𝐄 ! 🎀"
    );
  }
);


registerCommand(
  {
    name: "setprefix",
    category: "owner",
    ownerOnly: true
  },

  async ({
    sock,
    message,
    args
  }) => {

    const prefix =
      args[0];


    if (
      !prefix ||
      prefix.length > 3 ||
      /\s/.test(prefix)
    ) {

      return reply(
        sock,
        message,
        "Usage: .setprefix !"
      );
    }


    settings.prefix =
      prefix;

    config.PREFIX =
      prefix;

    save();


    await reply(
      sock,
      message,
      `🎀 𝐏𝐑𝐄𝐅𝐈𝐗 𝐂𝐇𝐀𝐍𝐆𝐄𝐃 !\n\n👒 New prefix: ${prefix}`
    );
  }
);


registerCommand(
  {
    name: "setname",
    category: "owner",
    ownerOnly: true,
    description: "Change the bot display name everywhere"
  },
  async ({ sock, message, args }) => {
    const name = args.join(" ").trim();
    if (!name) return reply(sock, message, "🎀 Usage: .setname Princess Bot");
    settings.botName = name;
    config.BOT_NAME = name;
    save();
    await sock.updateProfileName(name).catch(error => {
      console.log("WhatsApp profile name update failed:", error?.message || error);
    });
    return reply(sock, message, "🎀 𝐁𝐎𝐓 𝐍𝐀𝐌𝐄 𝐔𝐏𝐃𝐀𝐓𝐄𝐃 !\n\nNew name: " + name + "\nThe new name is saved and will remain after restart.");
  }
);

registerCommand(
  {
    name: "setbio",
    category: "owner",
    ownerOnly: true
  },

  async ({
    sock,
    message,
    args
  }) => {

    const bio =
      args.join(" ").trim();


    if (!bio) {

      return reply(
        sock,
        message,
        "Usage: .setbio your new bio"
      );
    }


    await sock.updateProfileStatus(
      bio
    );


    await reply(
      sock,
      message,
      "A new little description for your Princess 💌\n\n╭━━〔 🦋 ʙɪᴏ ᴜᴘᴅᴀᴛᴇᴅ 〕━━╮\n│ 💗 Bio : "+bio+"\n│ 🧺 Status : Saved\n╰━━━━━━━━━━━━━━━━━━━━╯"
    );
  }
);


registerCommand(
  {
    name: "block",
    category: "owner",
    ownerOnly: true
  },

  async ({
    sock,
    message,
    args
  }) => {

    const target =
      await resolveTarget(
        sock,
        message,
        args
      );


    if (!target) {

      return reply(
        sock,
        message,
        "💌 Please reply, mention the member, or provide their number."
      );
    }


    await sock.updateBlockStatus(
      target,
      "block"
    );


    await reply(
      sock,
      message,
      "That contact has been blocked 🚫\n\n╭━━〔 💌 ᴄᴏɴᴛᴀᴄᴛ ʙʟᴏᴄᴋᴇᴅ 〕━━╮\n│ 👒 Number : "+normalizeNumber(target)+"\n│ 🧺 Status : Blocked\n╰━━━━━━━━━━━━━━━━━━━━╯"
    );
  }
);


registerCommand(
  {
    name: "unblock",
    category: "owner",
    ownerOnly: true
  },

  async ({
    sock,
    message,
    args
  }) => {

    const target =
      await resolveTarget(
        sock,
        message,
        args
      );


    if (!target) {

      return reply(
        sock,
        message,
        "❌ Reply, mention, or provide a number."
      );
    }


    await sock.updateBlockStatus(
      target,
      "unblock"
    );


    await reply(
      sock,
      message,
      "The contact has been welcomed back 💗\n\n╭━━〔 🦋 ᴄᴏɴᴛᴀᴄᴛ ᴜɴʙʟᴏᴄᴋᴇᴅ 〕━━╮\n│ 💌 Number : "+normalizeNumber(target)+"\n│ 🎀 Status : Unblocked\n╰━━━━━━━━━━━━━━━━━━━━╯"
    );
  }
);


registerCommand(
  {
    name: "blocklist",
    category: "owner",
    ownerOnly: true
  },

  async ({
    sock,
    message
  }) => {

    const list =
      await sock.fetchBlocklist();


    if (!list.length) {

      return reply(
        sock,
        message,
        "🎀 The blocklist is empty, Your Majesty."
      );
    }


    const text =
      list
        .map(
          (
            jid,
            index
          ) =>
            `${index + 1}. +${normalizeNumber(jid)}`
        )
        .join("\n");


    await reply(
      sock,
      message,

`🚫 *BLOCKLIST*

${text}`
    );
  }
);


function addToggle(
  name,
  key,
  label
) {

  registerCommand(
    {
      name,
      category: "owner",
      ownerOnly: true
    },

    async ({
      sock,
      message,
      args
    }) => {

      const value =
        (
          args[0] ||
          ""
        ).toLowerCase();


      if (
        value !== "on" &&
        value !== "off"
      ) {

        return reply(
          sock,
          message,
          `Usage: .${name} on/off`
        );
      }


      settings[key] =
        value === "on";


      if (
        name === "autotyping" &&
        settings[key]
      ) {

        settings.autoRecording =
          false;
      }


      if (
        name === "autorecording" &&
        settings[key]
      ) {

        settings.autoTyping =
          false;
      }


      save();


      await reply(
        sock,
        message,

        `${name==="autoread"?"Message reading settings updated 💌":name==="autotyping"?"A little typing magic has been updated 🤭":"Recording presence settings updated 💗"}\n\n╭━━〔 ${name==="autoread"?"👀 ᴀᴜᴛᴏ ʀᴇᴀᴅ":name==="autotyping"?"🎀 ᴀᴜᴛᴏ ᴛʏᴘɪɴɢ":"🎙️ ᴀᴜᴛᴏ ʀᴇᴄᴏʀᴅɪɴɢ"} 〕━━╮\n│ 💌 Status : ${value.toUpperCase()}\n╰━━━━━━━━━━━━━━━━━━━━━━╯`
      );
    }
  );
}


addToggle(
  "autoread",
  "autoRead",
  "👁️ Auto Read"
);


addToggle(
  "autotyping",
  "autoTyping",
  "⌨️ Auto Typing"
);


addToggle(
  "autorecording",
  "autoRecording",
  "🎙️ Auto Recording"
);


addToggle(
  "autoreactmsg",
  "autoReactMsg",
  "💖 Auto Message React"
);


registerCommand(
  {
    name: "settings",
    category: "owner",
    ownerOnly: true
  },

  async ({
    sock,
    message
  }) => {

    await reply(
      sock,
      message,

`⚙️ *Princess Bot SETTINGS*

Mode: ${settings.mode}
Prefix: ${settings.prefix || config.PREFIX}

Status View: ${settings.autoViewStatus ? "ON" : "OFF"}
Status React: ${settings.autoReactStatus ? "ON" : "OFF"}
Status Emoji: ${settings.statusEmoji}

Auto Read: ${settings.autoRead ? "ON" : "OFF"}
Auto Typing: ${settings.autoTyping ? "ON" : "OFF"}
Auto Recording: ${settings.autoRecording ? "ON" : "OFF"}
Message React: ${settings.autoReactMsg ? "ON" : "OFF"}`
    );
  }
);


registerCommand(
  {
    name: "config",
    category: "owner",
    ownerOnly: true
  },

  async ({
    sock,
    message
  }) => {

    await reply(
      sock,
      message,

`🧩 *SAFE CONFIG*

Bot: ${config.BOT_NAME}
Version: ${config.VERSION}
Mode: ${settings.mode}
Prefix: ${settings.prefix || config.PREFIX}
Session: Connected credentials are hidden 🔐`
    );
  }
);


registerCommand(
  {
    name: "restart",
    category: "owner",
    ownerOnly: true
  },

  async ({
    sock,
    message
  }) => {

    await reply(
      sock,
      message,
      "As you wish, Your Majesty 🤭\n\n🔄 𝐏𝐑𝐈𝐍𝐂𝐄𝐒𝐒 𝐁𝐎𝐓 𝐈𝐒 𝐑𝐄𝐒𝐓𝐀𝐑𝐓𝐈𝐍𝐆 ..."
    );


    setTimeout(
      () => {
        process.exit(1);
      },
      1200
    );
  }
);
