import {
  settings
} from "./database.js";


const EMOJIS = [
  "❤️",
  "🩷",
  "🧡",
  "💛",
  "💚",
  "🩵",
  "💙",
  "💜",
  "🤎",
  "🤍",
  "💖",
  "💗",
  "💓",
  "💞",
  "💕",
  "💝",
  "💘",
  "❣️",
  "💟",

  "😍",
  "🥰",
  "😘",
  "😚",
  "😊",
  "☺️",
  "🙂",
  "😉",
  "😇",
  "🤩",
  "🤗",
  "🤭",
  "🫶",

  "👏",
  "🙌",
  "👍",
  "👌",
  "✌️",
  "🤞",
  "🤟",
  "🤙",
  "👋",
  "🤝",
  "🙏",
  "💪",

  "✨",
  "⭐",
  "🌟",
  "💫",
  "🌈",
  "☀️",
  "🌤️",
  "💯",
  "✅",
  "☑️",

  "🎉",
  "🎊",
  "🥳",
  "🎈",
  "🎁",
  "🎀",
  "🏆",
  "🥇",
  "🎯",

  "👑",
  "💎",
  "🪄",
  "🪼",
  "🦋",
  "🕊️",
  "🌸",
  "🌺",
  "🌷",
  "🌹",
  "🌻",
  "🌼",
  "🪻",
  "🍀",
  "🌿",
  "🌱",

  "🐶",
  "🐱",
  "🐼",
  "🐰",
  "🦄",
  "🐥",
  "🐬",
  "🐳",

  "🍎",
  "🍓",
  "🍉",
  "🍇",
  "🍒",
  "🍑",
  "🥭",
  "🍍",
  "🥝",
  "🍌",
  "🍊",
  "🍋",
  "🍰",
  "🧁",
  "🍫",
  "🍿",
  "☕",
  "🧋",

  "🎵",
  "🎶",
  "🎧",
  "🎤",
  "📸",
  "🎨",
  "⚽",
  "🏀",
  "🏅",
  "🎮"
];


function randomEmoji() {

  return EMOJIS[
    Math.floor(
      Math.random() *
      EMOJIS.length
    )
  ];
}


function getEmoji() {

  if (
    settings.statusEmoji ===
    "random"
  ) {

    return randomEmoji();
  }

  return settings.statusEmoji;
}


function sleep(ms) {

  return new Promise(
    resolve =>
      setTimeout(resolve, ms)
  );
}


export async function handleStatus(
  sock,
  message
) {

  if (
    message.key.remoteJid !==
    "status@broadcast"
  ) {

    return false;
  }


  if (
    message.key.fromMe
  ) {

    return true;
  }

  if (settings.muteStatus || settings.statusModeration === false) {
    return true;
  }


  const participant =
    message.key.participant;


  console.log(
    "📸 New WhatsApp status:",
    participant
  );


  if (
    settings.autoViewStatus
  ) {

    try {

      await sleep(1000);

      await sock.readMessages([
        message.key
      ]);

      console.log(
        "👁️ Status viewed"
      );

    } catch (error) {

      console.log(
        "⚠️ Auto-view failed:",
        error?.message
      );

    }

  }


  if (
    settings.autoReactStatus &&
    participant
  ) {

    try {

      await sleep(
        1500 +
        Math.floor(
          Math.random() * 2500
        )
      );


      const emoji =
        getEmoji();


      await sock.sendMessage(
        "status@broadcast",

        {
          react: {
            text: emoji,
            key: message.key
          }
        },

        {
          statusJidList: [
            participant
          ]
        }
      );


      console.log(
        `💖 Status reaction: ${emoji}`
      );

    } catch (error) {

      console.log(
        "⚠️ Status reaction failed:",
        error?.message ||
        error
      );

    }

  }


  return true;
}
