import {
  registerCommand
} from "../../lib/command.js";

import {
  getSender,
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


function getTarget(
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
    number.length >= 7
  ) {

    return `${number}@s.whatsapp.net`;
  }


  return getSender(
    message
  );
}


async function getAbout(
  sock,
  jid
) {

  try {

    const data =
      await sock.fetchStatus(
        jid
      );


    const item =
      Array.isArray(data)
        ? data[0]
        : data;


    return (
      item?.status?.status ||
      item?.status ||
      "Unavailable"
    );

  } catch {

    return "Unavailable";
  }
}


registerCommand(
  {
    name: "number",
    category: "contact"
  },

  async ({
    sock,
    message,
    args
  }) => {

    const jid =
      getTarget(
        message,
        args
      );


    await reply(
      sock,
      message,
      `📱 +${normalizeNumber(jid)}`
    );
  }
);


registerCommand(
  {
    name: "vcard",
    aliases: [
      "contact",
      "savecontact"
    ],
    category: "contact"
  },

  async ({
    sock,
    message,
    args
  }) => {

    const jid =
      getTarget(
        message,
        args
      );


    const number =
      normalizeNumber(
        jid
      );


    const vcard =
`BEGIN:VCARD
VERSION:3.0
FN:+${number}
TEL;type=CELL;type=VOICE;waid=${number}:+${number}
END:VCARD`;


    await sock.sendMessage(
      message.key.remoteJid,

      {
        contacts: {

          displayName:
            `+${number}`,

          contacts: [
            {
              vcard
            }
          ]

        }
      },

      {
        quoted: message
      }
    );
  }
);


registerCommand(
  {
    name: "pp",
    aliases: ["getpp"],
    category: "contact"
  },

  async ({
    sock,
    message,
    args
  }) => {

    const jid =
      getTarget(
        message,
        args
      );


    try {

      const url =
        await sock.profilePictureUrl(
          jid,
          "image",
          10000
        );


      await sock.sendMessage(
        message.key.remoteJid,

        {
          image: {
            url
          },

          caption:
            `👤 +${normalizeNumber(jid)}`
        },

        {
          quoted: message
        }
      );

    } catch {

      await reply(
        sock,
        message,
        "❌ Profile picture unavailable."
      );
    }
  }
);


registerCommand(
  {
    name: "bio",
    category: "contact"
  },

  async ({
    sock,
    message,
    args
  }) => {

    const jid =
      getTarget(
        message,
        args
      );


    const bio =
      await getAbout(
        sock,
        jid
      );


    await reply(
      sock,
      message,

`📝 *BIO*

${bio}`
    );
  }
);


registerCommand(
  {
    name: "businessprofile",
    category: "contact"
  },

  async ({
    sock,
    message,
    args
  }) => {

    const jid =
      getTarget(
        message,
        args
      );


    try {

      const profile =
        await sock.getBusinessProfile(
          jid
        );


      if (!profile) {

        return reply(
          sock,
          message,
          "❌ No WhatsApp Business profile found."
        );
      }


      await reply(
        sock,
        message,

`🏪 *BUSINESS PROFILE*

Description:
${profile.description || "None"}

Category:
${profile.category || "None"}

Email:
${profile.email || "None"}

Website:
${profile.website?.[0] || "None"}`
      );

    } catch {

      await reply(
        sock,
        message,
        "❌ Business profile unavailable."
      );
    }
  }
);
