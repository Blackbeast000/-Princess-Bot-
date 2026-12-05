import {
  registerCommand
} from "../../lib/command.js";

import {
  reply
} from "../../lib/message.js";


registerCommand(
  {
    name: "ping",
    aliases: ["speed"],
    category: "general",
    description: "Check bot response speed"
  },

  async ({
    sock,
    message
  }) => {

    const start =
      Date.now();

    await reply(
      sock,
      message,
      "🏓 Testing..."
    );

    const speed =
      Date.now() - start;

    await reply(
      sock,
      message,
      `🏓 *PONG!*\n\n⚡ ${speed}ms`
    );
  }
);
