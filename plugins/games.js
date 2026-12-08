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
  ["trivia","trivia"],
  ["scramble","scramble"],
  ["hangman","hangman"],
  ["mathquiz","mathquiz"],
  ["wouldyou","wouldyou"],
  ["wordchain","wordchain"],
  ["emojiquiz","emojiquiz"],
  ["sporttrivia","sporttrivia"],
  ["invaders","invaders"],
  ["tetris","tetris"],
  ["flappy","flappy"],
  ["wordle","wordle"],
  ["bubblepop","bubblepop"],
  ["reaction","reaction"],
  ["number","number"],
  ["rps","rps"],
  ["dice","dice"],
  ["coin","coin"],
  ["tictactoe","tictactoe"],
  ["connect4","connect4"],
  ["checkers","checkers"],
  ["stacktower","stacktower"],
  ["airhockey","airhockey"],
  ["ludo","ludo"],
  ["trivia","trivia"],
  ["scramble","scramble"],
  ["hangman","hangman"],
  ["mathquiz","mathquiz"],
  ["wouldyou","wouldyou"],
  ["wordchain","wordchain"],
  ["emojiquiz","emojiquiz"],
  ["sporttrivia","sporttrivia"],
  ["tetris","tetris"],
  ["chess","chess"],["ludo","ludo"],["sudoku","sudoku"],["minesweeper","minesweeper"],["memory","memory"],["whack","whack"],
  ["simon","simon"],["connect4","connect4"],["wordsearch","wordsearch"],["checkers","checkers"],["stacktower","stacktower"],["airhockey","airhockey"],
  ["galaxy","galaxy"],["galaxydefender","galaxy"],["princessblocks","princessblocks"],["royalpong","royalpong"],["invadersdeluxe","invadersdeluxe"],["archery","archery"],["princessarchery","archery"],["fruitslicer","fruitslicer"],
  ["tictactoe","tictactoe"],["ttt","tictactoe"],["tttmove","tictactoe"],["xo","tictactoe"],
  ["numguess","number"],["numbergame","number"],["guess","number"],
  ["rps","rps"],["rpsgame","rps"],
  ["trivia","trivia"],["answer","trivia"],["scramble","scramble"],["unscramble","scramble"],
  ["hangman","hangman"],["hmguess","hangman"],["hangmangame","hangman"],
  ["mathquiz","mathquiz"],["mathans","mathquiz"],["dice","dice"],["coinflip","coin"],
  ["wouldyou","wouldyou"],["wyr","wouldyou"],["wordchain","wordchain"],["wcg","wordchain"],
  ["emojiquiz","emojiquiz"],["eqanswer","emojiquiz"],["sporttrivia","sporttrivia"],["sportanswer","sporttrivia"],
  ["endgame","menu"],["neonbreak","neonbreak"],["brickbreaker","neonbreak"],["racing","racing"],["princessracing","racing"],["tetris","tetris"],["2048","2048"],["flappy","flappy"],
  ["simon","simon"],["snake","snake"],["breakout","breakout"],["pong","pong"],
  ["whack","whack"],["invaders","invaders"],["memory","memory"],["minesweeper","minesweeper"],
  ["connect4","connect4"],["reaction","reaction"],["bubblepop","bubblepop"],["wordle","wordle"],
  ["wordsearch","wordsearch"],["checkers","checkers"],["stacktower","stacktower"],["sudoku","sudoku"],
  ["fruitslicer","fruitslicer"],["archery","archery"],["airhockey","airhockey"],["chess","chess"],["ludo","ludo"]
];

for (const [name, game] of gameCommands) {
  registerCommand(
    { name, category: "games", description: game === "menu" ? "Open Princess Games" : `Play ${name} in Princess Games` },
    async ({ sock, message }) => {
      const base = BASE_URL();
      const url = game === "menu" ? `${base}/games/` : `${base}/games/?game=${encodeURIComponent(game)}`;
      const title = game === "chess" ? "♟️ 𝐑𝐎𝐘𝐀𝐋 𝐂𝐇𝐄𝐒𝐒" : game === "ludo" ? "🎲 𝐏𝐑𝐈𝐍𝐂𝐄𝐒𝐒 𝐋𝐔𝐃𝐎" : game === "sudoku" ? "🔢 𝐏𝐈𝐍𝐊 𝐒𝐔𝐃𝐎𝐊𝐔" : game === "minesweeper" ? "💣 𝐑𝐎𝐘𝐀𝐋 𝐌𝐈𝐍𝐄𝐒𝐖𝐄𝐄𝐏𝐄𝐑" : game === "memory" ? "🃏 𝐏𝐑𝐈𝐍𝐂𝐄𝐒𝐒 𝐌𝐄𝐌𝐎𝐑𝐘 𝐌𝐀𝐓𝐂𝐇" : game === "whack" ? "⭐ 𝐖𝐇𝐀𝐂𝐊-𝐀-𝐒𝐓𝐀𝐑" : game === "simon" ? "🧠 𝐒𝐈𝐌𝐎𝐍 𝐌𝐄𝐌𝐎𝐑𝐘" : game === "connect4" ? "🔴 𝐑𝐎𝐘𝐀𝐋 𝐂𝐎𝐍𝐍𝐄𝐂𝐓 𝐅𝐎𝐔𝐑" : game === "wordsearch" ? "🔤 𝐏𝐑𝐈𝐍𝐂𝐄𝐒𝐒 𝐖𝐎𝐑𝐃 𝐒𝐄𝐀𝐑𝐂𝐇" : game === "checkers" ? "♟️ 𝐑𝐎𝐘𝐀𝐋 𝐂𝐇𝐄𝐂𝐊𝐄𝐑𝐒" : game === "stacktower" ? "🏗️ 𝐒𝐓𝐀𝐂𝐊 𝐓𝐎𝐖𝐄𝐑" : game === "airhockey" ? "🏒 𝐏𝐈𝐍𝐊 𝐀𝐈𝐑 𝐇𝐎𝐂𝐊𝐄𝐘" : game === "menu" ? "🪭 𝐏𝐑𝐈𝐍𝐂𝐄𝐒𝐒 𝐆𝐀𝐌𝐄𝐒" : game === "galaxy" ? "🌌 𝐆𝐀𝐋𝐀𝐗𝐘 𝐃𝐄𝐅𝐄𝐍𝐃𝐄𝐑" : game === "princessblocks" ? "🧱 𝐏𝐑𝐈𝐍𝐂𝐄𝐒𝐒 𝐁𝐋𝐎𝐂𝐊𝐒" : game === "royalpong" ? "🏓 𝐑𝐎𝐘𝐀𝐋 𝐏𝐎𝐍𝐆" : game === "invadersdeluxe" ? "👾 𝐒𝐏𝐀𝐂𝐄 𝐈𝐍𝐕𝐀𝐃𝐄𝐑𝐒 𝐃𝐄𝐋𝐔𝐗𝐄" : game === "archery" ? "🏹 𝐏𝐑𝐈𝐍𝐂𝐄𝐒𝐒 𝐀𝐑𝐂𝐇𝐄𝐑𝐘" : game === "fruitslicer" ? "🍉 𝐅𝐑𝐔𝐈𝐓 𝐒𝐋𝐈𝐂𝐄𝐑" : game === "snake" ? "🎀 𝐏𝐑𝐈𝐍𝐂𝐄𝐒𝐒 𝐒𝐍𝐀𝐊𝐄" : game === "racing" ? "🏎️ 𝐏𝐑𝐈𝐍𝐂𝐄𝐒𝐒 𝐑𝐀𝐂𝐈𝐍𝐆" : game === "neonbreak" ? "💗 𝐍𝐄𝐎𝐍 𝐁𝐑𝐈𝐂𝐊 𝐁𝐑𝐄𝐀𝐊𝐄𝐑" : `🎮 𝐏𝐋𝐀𝐘 ${name.toUpperCase()}`;
      const text = ["trivia","scramble","hangman","mathquiz","wouldyou","wordchain","emojiquiz","sporttrivia","tetris","chess","ludo","sudoku","minesweeper","memory","whack","simon","connect4","wordsearch","checkers","stacktower","airhockey","galaxy","princessblocks","royalpong","invadersdeluxe","archery","fruitslicer"].includes(game)
        ? `${title}\\n\\nYour new Princess arcade game is ready! Open the game link to play with mobile controls, animated graphics and score tracking.\\n\\n${url}\\n\\n💕 Princess Games`
        : game === "neonbreak"
        ? `💗 ${title}\n\nYour neon arcade is ready! Move the paddle, launch the ball and smash the pink glowing blocks. Catch falling power-ups, clear levels and protect your hearts. Choose EASY or HARD.\n\n${url}\n\n💕 Princess Games`
        : game === "racing"
        ? `🏎️ ${title}\n\nYour Princess Racing track is ready! Choose EASY, MEDIUM or HARD. Steer with the pink controls or drag across the track, dodge traffic and use your nitro boost.\n\n${url}\n\n💕 Princess Games`
        : game === "snake"
        ? `🐍 ${title}\n\nA pink royal snake game is ready! Tap below to play. Choose EASY for a slower pace or HARD for a faster challenge. Use the on-screen arrows or swipe to guide your snake.\n\n${url}\n\n💕 Princess Games`
        : `${title}\n\nTap the link below to open your game. It runs in your phone browser — no separate app installation needed.\n\n${url}\n\n💕 Have fun!`;
      await sock.sendMessage(message.key.remoteJid, { text }, { quoted: message });
    }
  );
}
