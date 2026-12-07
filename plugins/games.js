import { registerCommand } from "../lib/command.js";

const BASE_URL = () => {
  const configured = String(process.env.GAME_SITE_URL || "").trim().replace(/\/$/, "");
  if (configured) return configured;
  const railwayDomain = String(process.env.RAILWAY_PUBLIC_DOMAIN || "").trim();
  if (railwayDomain) return `https://${railwayDomain}`;
  return "https://princess-bot-production.up.railway.app";
};

const gameCommands = [
  ["games","menu"],["gamelist","menu"],
  ["tictactoe","tictactoe"],["ttt","tictactoe"],["tttmove","tictactoe"],["xo","tictactoe"],
  ["numguess","number"],["numbergame","number"],["guess","number"],
  ["rps","rps"],["rpsgame","rps"],
  ["trivia","wordle"],["answer","wordle"],["scramble","wordle"],["unscramble","wordle"],
  ["hangman","wordle"],["hmguess","wordle"],["hangmangame","wordle"],
  ["mathquiz","2048"],["mathans","2048"],["dice","dice"],["coinflip","coin"],
  ["wouldyou","memory"],["wyr","memory"],["wordchain","wordle"],["wcg","wordle"],
  ["emojiquiz","memory"],["eqanswer","memory"],["sporttrivia","wordle"],["sportanswer","wordle"],
  ["endgame","menu"],["tetris","2048"],["2048","2048"],["flappy","flappy"],
  ["simon","memory"],["snake","snake"],["breakout","breakout"],["pong","pong"],
  ["whack","whack"],["invaders","flappy"],["memory","memory"],["minesweeper","minesweeper"],
  ["connect4","tictactoe"],["reaction","reaction"],["bubblepop","bubblepop"],["wordle","wordle"],
  ["wordsearch","wordle"],["checkers","tictactoe"],["stacktower","breakout"],["sudoku","2048"],
  ["fruitslicer","bubblepop"],["archery","reaction"],["airhockey","pong"],["chess","tictactoe"],["ludo","tictactoe"]
];

for (const [name, game] of gameCommands) {
  registerCommand(
    { name, category: "games", description: game === "menu" ? "Open Princess Games" : `Play ${name} in Princess Games` },
    async ({ sock, message }) => {
      const base = BASE_URL();
      const url = game === "menu" ? `${base}/games/` : `${base}/games/?game=${encodeURIComponent(game)}`;
      const title = game === "menu" ? "🪭 𝐏𝐑𝐈𝐍𝐂𝐄𝐒𝐒 𝐆𝐀𝐌𝐄𝐒" : `🎮 𝐏𝐋𝐀𝐘 ${name.toUpperCase()}`;
      const text = `${title}\n\nTap the link below to open your game. It runs in your phone browser — no separate app installation needed.\n\n${url}\n\n💕 Have fun!`;
      await sock.sendMessage(message.key.remoteJid, { text, contextInfo: { externalAdReply: { title: "Princess Games", body: "Play mini games on your phone", mediaType: 1, sourceUrl: url, renderLargerThumbnail: false } } }, { quoted: message });
    }
  );
}
