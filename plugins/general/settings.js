import {
  registerCommand
} from "../../lib/command.js";

import {
  isOwner,
  reply
} from "../../lib/message.js";

import {
  settings,
  saveSettings
} from "../../lib/database.js";


registerCommand(
  {
    name: "autoview",
    category: "status",
    description: "Enable or disable status auto-view",
    ownerOnly: true
  },

  async ({
    sock,
    message,
    args
  }) => {

    if (!isOwner(message)) {

      return reply(
        sock,
        message,
        "❌ Owner only."
      );
    }


    const value =
      (args[0] || "")
        .toLowerCase();


    if (
      value !== "on" &&
      value !== "off"
    ) {

      return reply(
        sock,
        message,

`.autoview on
.autoview off`
      );
    }


    settings.autoViewStatus =
      value === "on";

    saveSettings(settings);


    await reply(
      sock,
      message,

      `👁️ Auto Status View: *${value.toUpperCase()}*`
    );
  }
);


registerCommand(
  {
    name: "autoreact",
    category: "status",
    description: "Enable or disable status reactions",
    ownerOnly: true
  },

  async ({
    sock,
    message,
    args
  }) => {

    if (!isOwner(message)) {

      return reply(
        sock,
        message,
        "❌ Owner only."
      );
    }


    const value =
      (args[0] || "")
        .toLowerCase();


    if (
      value !== "on" &&
      value !== "off"
    ) {

      return reply(
        sock,
        message,

`.autoreact on
.autoreact off`
      );
    }


    settings.autoReactStatus =
      value === "on";

    saveSettings(settings);


    await reply(
      sock,
      message,

      `💖 Auto Status React: *${value.toUpperCase()}*`
    );
  }
);


registerCommand(
  {
    name: "statusemoji",
    category: "status",
    description: "Choose status reaction emoji",
    ownerOnly: true
  },

  async ({
    sock,
    message,
    args
  }) => {

    if (!isOwner(message)) {

      return reply(
        sock,
        message,
        "❌ Owner only."
      );
    }


    const emoji =
      args.join(" ").trim();


    if (!emoji) {

      return reply(
        sock,
        message,

`Current: ${settings.statusEmoji}

Examples:

.statusemoji ❤️
.statusemoji 🔥
.statusemoji random`
      );
    }


    settings.statusEmoji =
      emoji.toLowerCase() ===
      "random"
        ? "random"
        : emoji;


    saveSettings(settings);


    await reply(
      sock,
      message,

      `🎭 Status emoji: *${settings.statusEmoji}*`
    );
  }
);
