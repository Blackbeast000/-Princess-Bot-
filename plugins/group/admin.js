import {
  registerCommand
} from "../../lib/command.js";

import {
  normalizeNumber,
  reply,
  unwrapMessage
} from "../../lib/message.js";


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


function participants(
  metadata
) {

  return (
    metadata?.participants ||
    []
  );
}


registerCommand(
  {
    name: "groupinfo",
    category: "group",
    groupOnly: true,
    description: "Show group information"
  },

  async ({
    sock,
    message,
    groupMetadata
  }) => {

    const meta =
      groupMetadata ||
      await sock.groupMetadata(
        message.key.remoteJid
      );


    const admins =
      participants(meta)
        .filter(
          p => p.admin
        );


    await reply(
      sock,
      message,

`╭━━〔 💒 𝐑𝐎𝐘𝐀𝐋 𝐂𝐎𝐔𝐑𝐓 𝐈𝐍𝐅𝐎 💒 〕━━╮

📛 Name:
${meta.subject}

👤 Members:
${meta.participants.length}

👑 Admins:
${admins.length}

🆔 JID:
${meta.id}

📝 Description:
${meta.desc || "None"}`
    );
  }
);


registerCommand(
  {
    name: "group",
    category: "group",
    groupOnly: true,
    adminOnly: true,
    botAdminOnly: true,
    description: "Open or close group"
  },

  async ({
    sock,
    message,
    args
  }) => {

    const option =
      (
        args[0] || ""
      ).toLowerCase();


    if (
      option === "open"
    ) {

      await sock.groupSettingUpdate(
        message.key.remoteJid,
        "not_announcement"
      );


      return reply(
        sock,
        message,
        "Yes, Your Majesty 🤭\n\n🔓 𝐓𝐇𝐄 𝐑𝐎𝐘𝐀𝐋 𝐂𝐎𝐔𝐑𝐓 𝐈𝐒 𝐎𝐏𝐄𝐍 ! 🎀"
      );
    }


    if (
      option === "close"
    ) {

      await sock.groupSettingUpdate(
        message.key.remoteJid,
        "announcement"
      );


      return reply(
        sock,
        message,
        "As you wish, Your Majesty 🤭\n\n🔒 𝐓𝐇𝐄 𝐑𝐎𝐘𝐀𝐋 𝐂𝐎𝐔𝐑𝐓 𝐈𝐒 𝐂𝐋𝐎𝐒𝐄𝐃 ! 🎀"
      );
    }


    await reply(
      sock,
      message,

`.group open
.group close`
    );
  }
);


registerCommand(
  {
    name: "link",
    aliases: ["grouplink"],
    category: "group",
    groupOnly: true,
    adminOnly: true,
    botAdminOnly: true,
    description: "Get group invite link"
  },

  async ({
    sock,
    message
  }) => {

    const code =
      await sock.groupInviteCode(
        message.key.remoteJid
      );


    await reply(
      sock,
      message,

      `💒 𝐆𝐑𝐎𝐔𝐏 𝐈𝐍𝐕𝐈𝐓𝐄 𝐋𝐈𝐍𝐊 💌\n\nhttps://chat.whatsapp.com/${code}`
    );
  }
);


registerCommand(
  {
    name: "revoke",
    category: "group",
    groupOnly: true,
    adminOnly: true,
    botAdminOnly: true,
    description: "Reset group invite link"
  },

  async ({
    sock,
    message
  }) => {

    await sock.groupRevokeInvite(
      message.key.remoteJid
    );


    await reply(
      sock,
      message,
      "The old invitation has been retired 👒"
    );
  }
);


registerCommand(
  {
    name: "invite",
    category: "group",
    groupOnly: true,
    adminOnly: true,
    botAdminOnly: true,
    description: "Send group invite to user"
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


    const code =
      await sock.groupInviteCode(
        message.key.remoteJid
      );


    await sock.sendMessage(
      target,

      {
        text:
          `You have been invited to a WhatsApp group:\n\nhttps://chat.whatsapp.com/${code}`
      }
    );


    await reply(
      sock,
      message,
      "✅ Invitation sent."
    );
  }
);


registerCommand(
  {
    name: "members",
    category: "group",
    groupOnly: true,
    description: "Show group members"
  },

  async ({
    sock,
    message,
    groupMetadata
  }) => {

    const meta =
      groupMetadata ||
      await sock.groupMetadata(
        message.key.remoteJid
      );


    const people =
      participants(meta);


    const lines =
      people
        .slice(0, 150)
        .map(
          (
            participant,
            index
          ) =>
            `${index + 1}. @${normalizeNumber(participant.id)}`
        );


    await sock.sendMessage(
      message.key.remoteJid,

      {
        text:
`👥 *GROUP MEMBERS (${people.length})*

${lines.join("\n")}`,

        mentions:
          people
            .slice(0, 150)
            .map(
              p => p.id
            )
      },

      {
        quoted: message
      }
    );
  }
);


registerCommand(
  {
    name: "admins",
    category: "group",
    groupOnly: true,
    description: "Show group admins"
  },

  async ({
    sock,
    message,
    groupMetadata
  }) => {

    const meta =
      groupMetadata ||
      await sock.groupMetadata(
        message.key.remoteJid
      );


    const admins =
      participants(meta)
        .filter(
          p => p.admin
        );


    const text =
      admins
        .map(
          (
            admin,
            index
          ) =>
            `${index + 1}. @${normalizeNumber(admin.id)}`
        )
        .join("\n");


    await sock.sendMessage(
      message.key.remoteJid,

      {
        text:
`👑 *GROUP ADMINS*

${text}`,

        mentions:
          admins.map(
            admin => admin.id
          )
      },

      {
        quoted: message
      }
    );
  }
);


async function participantAction(
  action,
  success,
  context
) {

  const {
    sock,
    message,
    args
  } =
    context;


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

      "❌ Reply, mention, or provide a WhatsApp number."
    );
  }


  await sock.groupParticipantsUpdate(
    message.key.remoteJid,
    [target],
    action
  );


  await reply(
    sock,
    message,
    success
  );
}


registerCommand(
  {
    name: "add",
    category: "group",
    groupOnly: true,
    adminOnly: true,
    botAdminOnly: true
  },

  context =>
    participantAction(
      "add",
      "Welcome to the royal garden 💒🤭\n\n╭━━〔 🎀 ɴᴇᴡ ᴍᴇᴍʙᴇʀ ᴀᴅᴅᴇᴅ 🎀 〕━━╮\n│ 👒 ᴀᴄᴛɪᴏɴ : ᴀᴅᴅᴇᴅ\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯\n❝ 𝑬𝒗𝒆𝒓𝒚 𝒏𝒆𝒘 𝒇𝒂𝒄𝒆 𝒃𝒓𝒊𝒏𝒈𝒔 𝒂 𝒏𝒆𝒘 𝒔𝒕𝒐𝒓𝒚. 💗❞",
      context
    )
);


registerCommand(
  {
    name: "kick",
    aliases: ["remove"],
    category: "group",
    groupOnly: true,
    adminOnly: true,
    botAdminOnly: true
  },

  context =>
    participantAction(
      "remove",
      "A little royal goodbye for you 🤭💌\n\n╭━━〔 💒 ᴍᴇᴍʙᴇʀ ʀᴇᴍᴏᴠᴇᴅ 💒 〕━━╮\n│ 🧺 ᴀᴄᴛɪᴏɴ : ᴋɪᴄᴋᴇᴅ ᴏᴜᴛ\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯\n❝ 𝑵𝒐 𝒅𝒓𝒂𝒎𝒂, 𝒋𝒖𝒔𝒕 𝒂 𝒍𝒊𝒕𝒕𝒍𝒆 𝒓𝒐𝒚𝒂𝒍 𝒅𝒆𝒄𝒊𝒔𝒊𝒐𝒏. 🎀❞",
      context
    )
);


registerCommand(
  {
    name: "promote",
    category: "group",
    groupOnly: true,
    adminOnly: true,
    botAdminOnly: true
  },

  context =>
    participantAction(
      "promote",
      "Someone just received a royal badge 👑💌\n\n╭━━〔 👑 ɴᴇᴡ ᴀᴅᴍɪɴ ᴀᴘᴘᴏɪɴᴛᴍᴇɴᴛ 👑 〕━━╮\n│ 🎀 ʀᴏʟᴇ : ɢʀᴏᴜᴘ ᴀᴅᴍɪɴ\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯\n❝ 𝑨 𝒄𝒓𝒐𝒘𝒏 𝒊𝒔 𝒂 𝒓𝒆𝒔𝒑𝒐𝒏𝒔𝒊𝒃𝒊𝒍𝒊𝒕𝒚, 𝒏𝒐𝒕 𝒋𝒖𝒔𝒕 𝒂 𝒋𝒆𝒘𝒆𝒍. 👑❞",
      context
    )
);


registerCommand(
  {
    name: "demote",
    category: "group",
    groupOnly: true,
    adminOnly: true,
    botAdminOnly: true
  },

  context =>
    participantAction(
      "demote",
      "The royal badge has been returned 💒🥲\n\n╭━━〔 👒 ᴀᴅᴍɪɴ ʀᴏʟᴇ ʀᴇᴍᴏᴠᴇᴅ 👒 〕━━╮\n│ 🧺 ɴᴇᴡ ʀᴏʟᴇ : ᴍᴇᴍʙᴇʀ\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯\n❝ 𝑺𝒐𝒎𝒆 𝒓𝒐𝒍𝒆𝒔 𝒄𝒉𝒂𝒏𝒈𝒆, 𝒃𝒖𝒕 𝒓𝒆𝒔𝒑𝒆𝒄𝒕 𝒔𝒕𝒂𝒚𝒔. 💗❞",
      context
    )
);


async function tagUsers(
  sock,
  message,
  people,
  text
) {

  const limited =
    people.slice(
      0,
      150
    );


  await sock.sendMessage(
    message.key.remoteJid,

    {
      text,

      mentions:
        limited.map(
          person =>
            person.id
        )
    },

    {
      quoted: message
    }
  );
}


registerCommand(
  {
    name: "tagall",
    category: "group",
    groupOnly: true,
    adminOnly: true
  },

  async ({
    sock,
    message,
    groupMetadata
  }) => {

    const people =
      participants(
        groupMetadata
      );


    const text =
      people
        .slice(0, 150)
        .map(
          p =>
            `@${normalizeNumber(p.id)}`
        )
        .join("\n");


    await tagUsers(
      sock,
      message,
      people,

      `📢 *TAG ALL*\n\n${text}`
    );
  }
);


registerCommand(
  {
    name: "hidetag",
    category: "group",
    groupOnly: true,
    adminOnly: true
  },

  async ({
    sock,
    message,
    args,
    groupMetadata
  }) => {

    const people =
      participants(
        groupMetadata
      );


    const text =
      args.join(" ").trim() ||
      "📢 Attention everyone";


    await tagUsers(
      sock,
      message,
      people,
      text
    );
  }
);


registerCommand(
  {
    name: "tag",
    category: "group",
    groupOnly: true,
    adminOnly: true
  },

  async ({
    sock,
    message,
    args,
    groupMetadata
  }) => {

    const people =
      participants(
        groupMetadata
      );


    const text =
      args.join(" ").trim() ||
      "📢 Everyone";


    await tagUsers(
      sock,
      message,
      people,
      text
    );
  }
);


registerCommand(
  {
    name: "tagadmins",
    category: "group",
    groupOnly: true
  },

  async ({
    sock,
    message,
    groupMetadata
  }) => {

    const admins =
      participants(
        groupMetadata
      ).filter(
        p => p.admin
      );


    const text =
      admins
        .map(
          p =>
            `@${normalizeNumber(p.id)}`
        )
        .join(" ");


    await tagUsers(
      sock,
      message,
      admins,

      `👑 *ADMINS*\n\n${text}`
    );
  }
);


registerCommand(
  {
    name: "setdesc",
    category: "group",
    groupOnly: true,
    adminOnly: true,
    botAdminOnly: true
  },

  async ({
    sock,
    message,
    args
  }) => {

    const description =
      args.join(" ").trim();


    if (!description) {

      return reply(
        sock,
        message,
        "Usage: .setdesc new group description"
      );
    }


    await sock.groupUpdateDescription(
      message.key.remoteJid,
      description
    );


    await reply(
      sock,
      message,
      "✅ Group description updated."
    );
  }
);


registerCommand(
  {
    name: "disappearing",
    category: "group",
    groupOnly: true,
    adminOnly: true,
    botAdminOnly: true
  },

  async ({
    sock,
    message,
    args
  }) => {

    const option =
      (
        args[0] ||
        ""
      ).toLowerCase();


    const durations = {

      off: 0,

      "24h": 86400,

      "7d": 604800,

      "90d": 7776000

    };


    if (
      durations[option] ===
      undefined
    ) {

      return reply(
        sock,
        message,

`.disappearing off
.disappearing 24h
.disappearing 7d
.disappearing 90d`
      );
    }


    await sock.groupToggleEphemeral(
      message.key.remoteJid,
      durations[option]
    );


    await reply(
      sock,
      message,
      `⏳ Disappearing messages: ${option}`
    );
  }
);


registerCommand(
  {
    name: "mute",
    category: "group",
    groupOnly: true,
    adminOnly: true,
    botAdminOnly: true
  },

  async ({
    sock,
    message
  }) => {

    await sock.groupSettingUpdate(
      message.key.remoteJid,
      "announcement"
    );


    await reply(
      sock,
      message,
      "The garden is taking a little quiet time 🤭\n\n╭━━〔 💌 ɢʀᴏᴜᴘ ᴍᴜᴛᴇᴅ 💌 〕━━╮\n│ 🧺 ᴍᴏᴅᴇ : ᴀᴅᴍɪɴs ᴏɴʟʏ\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯\n❝ 𝑬𝒗𝒆𝒏 𝒂 𝒍𝒐𝒗𝒆𝒍𝒚 𝒈𝒂𝒓𝒅𝒆𝒏 𝒏𝒆𝒆𝒅𝒔 𝒔𝒊𝒍𝒆𝒏𝒄𝒆. 🎀❞"
    );
  }
);


registerCommand(
  {
    name: "unmute",
    category: "group",
    groupOnly: true,
    adminOnly: true,
    botAdminOnly: true
  },

  async ({
    sock,
    message
  }) => {

    await sock.groupSettingUpdate(
      message.key.remoteJid,
      "not_announcement"
    );


    await reply(
      sock,
      message,
      "The royal garden is lively again 💗\n\n╭━━〔 🦋 ɢʀᴏᴜᴘ ᴜɴᴍᴜᴛᴇᴅ 🦋 〕━━╮\n│ 💌 ᴍᴏᴅᴇ : ᴍᴇᴍʙᴇʀs ᴄᴀɴ sᴇɴᴅ\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯\n❝ 𝑳𝒆𝒕 𝒕𝒉𝒆 𝒍𝒐𝒗𝒆𝒍𝒚 𝒗𝒐𝒊𝒄𝒆𝒔 𝒓𝒆𝒕𝒖𝒓𝒏. 💗❞
    );
  }
);
