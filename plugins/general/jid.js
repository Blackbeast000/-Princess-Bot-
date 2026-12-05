import {
  registerCommand
} from "../../lib/command.js";

import {
  getSender,
  reply
} from "../../lib/message.js";


registerCommand(
  {
    name: "jid",
    aliases: ["id"],
    category: "general",
    description: "Show WhatsApp JID information"
  },

  async ({
    sock,
    message
  }) => {

    const chat =
      message.key.remoteJid;

    const sender =
      getSender(message);


    await reply(
      sock,
      message,

`🪪 *JID INFO*

Chat:
${chat}

Sender:
${sender}`
    );
  }
);
