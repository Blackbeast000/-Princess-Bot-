import { registerCommand } from "../../lib/command.js";
import { generateWAMessageFromContent, proto } from "@whiskeysockets/baileys";
import { reply, getText, normalizeNumber, unwrapMessage } from "../../lib/message.js";
import { settings, saveSettings } from "../../lib/database.js";

const PROTECTIONS = {
  antilink: "Remove links posted by non-admins",
  antifwd: "Remove forwarded messages",
  antibot: "Remove bot-like accounts",
  antigroupmention: "Block mass group mentions",
  antispam: "Remove repeated spam",
  antitag: "Block excessive member tagging",
  antibadword: "Block configured bad words",
  antipromote: "Notify about member promotions",
  antidemote: "Notify about member demotions",
  flood: "Block rapid message flooding",
  antidelete: "Notify when a message is deleted (when WhatsApp exposes the event)",
  antigroupstatus: "Remove non-admin Group Status posts, warn the author, and kick on the second offence",
  antiaudio: "Block audio and voice messages",
  onlyadminpost: "Allow only admins to publish Group Status posts"
};


// Replies follow the owner's Princess Protection sample wording and layout.
const PROTECTION_LABELS = {
  antilink: ["🔗", "Anti-Link", "A lady knows how to keep her court classy.", "ɴᴏ ᴜɴᴀᴜᴛʜᴏʀɪᴢᴇᴅ ʟɪɴᴋs", "ᴍᴇssᴀɢᴇ ʀᴇᴍᴏᴠᴇᴅ", "Some rules are made to be kept, not broken. 🫦"],
  antispam: ["🌀", "Anti-Spam", "Less noise, more class. 🦋", "ɴᴏ sᴘᴀᴍᴍɪɴɢ", "sᴘᴀᴍ ᴅᴇʟᴇᴛᴇᴅ", "Even a queen needs a little peace. 👑"],
  antibadword: ["🌷", "Bad Word Protection", "Sweet words suit a lady best. 🎀", "ᴋᴇᴇᴘ ᴛʜᴇ ᴄʜᴀᴛ ᴄʟᴇᴀɴ", "ᴍᴇssᴀɢᴇ ʀᴇᴍᴏᴠᴇᴅ", "A classy lady keeps her words pretty. 💕"],
  antigroupmention: ["🦩", "Group Mention Protection", "No need to call the whole court. 👑", "ɴᴏ ɢʀᴏᴜᴘ ᴍᴇɴᴛɪᴏɴ", "ᴍᴇssᴀɢᴇ ʀᴇᴍᴏᴠᴇᴅ", "The queen doesn't need to summon everyone. 🫦"],
  antiaudio: ["🐚", "Anti-Audio Protection", "Silence can be a very lovely sound. 🎀", "ɴᴏ ᴜɴᴀᴜᴛʜᴏʀɪᴢᴇᴅ ᴀᴜᴅɪᴏ", "ᴀᴜᴅɪᴏ ʀᴇᴍᴏᴠᴇᴅ", "A little peace and quiet never hurt anyone. 🦋"],
  antifwd: ["🪻", "Anti-Forward", "Some messages are better left where they belong. 💌", "ɴᴏ ᴜɴᴀᴜᴛʜᴏʀɪᴢᴇᴅ ғᴏʀᴡᴀʀᴅs", "ᴍᴇssᴀɢᴇ ʀᴇᴍᴏᴠᴇᴅ", "Stay classy, and keep the chat in order. 👑"],
  antigroupstatus: ["🏩", "Group Status Protection", "This court is not a stage for everyone. 🎀", "ᴀᴅᴍɪɴs ᴏɴʟʏ ɢʀᴏᴜᴘ sᴛᴀᴛᴜs", "sᴛᴀᴛᴜs ʀᴇᴍᴏᴠᴇᴅ", "Not every stage is open to every lady. 👑"],
  antibot: ["🛡️", "Anti-Bot Protection", "The court is for human charm, not bot chaos. 👑", "ɴᴏ ᴜɴᴀᴜᴛʜᴏʀɪᴢᴇᴅ ʙᴏᴛs", "ᴍᴇᴍʙᴇʀ ʀᴇᴍᴏᴠᴇᴅ", "The queen chooses who enters her court. 🫦"],
  antitag: ["👒", "Anti-Tag", "A little attention is lovely; a whole crowd is not. 👒", "ɴᴏ ᴇxᴄᴇssɪᴠᴇ ᴛᴀɢɢɪɴɢ", "ᴍᴇssᴀɢᴇ ʀᴇᴍᴏᴠᴇᴅ", "A lady knows when not to call the whole court."],
  flood: ["🌊", "Anti-Flood", "Keep the court calm, darling. 🌊", "ɴᴏ ʀᴀᴘɪᴅ ᴍᴇssᴀɢᴇ ғʟᴏᴏᴅɪɴɢ", "ᴍᴇssᴀɢᴇs ʀᴇᴍᴏᴠᴇᴅ", "Graceful chats leave room for everyone."]
};
function protectionActiveText(key) {
  const item = PROTECTION_LABELS[key] || ["🎀", "Protection", "Pretty protection, royal power.", key, "Action taken", "Soft in style, strong in protection. 👑"];
  const title = key === "antibadword" ? "🌷 𝐁𝐚𝐝 𝐖𝐨𝐫𝐝 𝐏𝐫𝐨𝐭𝐞𝐜𝐭𝐢𝐨𝐧 𝐢𝐬 𝐀𝐜𝐭𝐢𝐯𝐞 !"
    : key === "antigroupmention" ? "🦩 𝐆𝐫𝐨𝐮𝐩 𝐌𝐞𝐧𝐭𝐢𝐨𝐧 𝐏𝐫𝐨𝐭𝐞𝐜𝐭𝐢𝐨𝐧 𝐢𝐬 𝐀𝐜𝐭𝐢𝐯𝐞 !"
    : key === "antiaudio" ? "🐚 𝐀𝐧𝐭𝐢-𝐀𝐮𝐝𝐢𝐨 𝐏𝐫𝐨𝐭𝐞𝐜𝐭𝐢𝐨𝐧 𝐢𝐬 𝐀𝐜𝐭𝐢𝐯𝐞 !"
    : key === "antigroupstatus" ? "🏩 𝐆𝐫𝐨𝐮𝐩 𝐒𝐭𝐚𝐭𝐮𝐬 𝐏𝐫𝐨𝐭𝐞𝐜𝐭𝐢𝐨𝐧 𝐢𝐬 𝐀𝐜𝐭𝐢𝐯𝐞 !"
    : key === "antibot" ? "🛡️ 𝐀𝐧𝐭𝐢-𝐁𝐨𝐭 𝐏𝐫𝐨𝐭𝐞𝐜𝐭𝐢𝐨𝐧 𝐢𝐬 𝐀𝐜𝐭𝐢𝐯𝐞 !"
    : item[0] + " 𝐀𝐧𝐭𝐢-" + item[1] + " 𝐢𝐬 𝐀𝐜𝐭𝐢𝐯𝐞 !";
  const opener = key === "antispam" ? "Of course, Your Majesty 🤭"
    : key === "antigroupmention" ? "As you wish, Your Majesty 🤭"
    : key === "antiaudio" ? "Yes, Your Majesty 🎀"
    : key === "antifwd" ? "Certainly, Your Majesty 🤭"
    : key === "antigroupstatus" ? "Yes, Your Majesty 💒"
    : "Yes, Your Majesty 🤭";
  return opener + "\n\n" + title + "\n\n❝ 𝑺𝒐𝒇𝒕 𝒊𝒏 𝒔𝒕𝒚𝒍𝒆, 𝒔𝒕𝒓𝒐𝒏𝒈 𝒊𝒏 𝒑𝒓𝒐𝒕𝒆𝒄𝒕𝒊𝒐𝒏. 💕 ❞";
}
function protectionOffText() {
  return "As you wish, Your Majesty 🤭\n\n🎀 𝐏𝐫𝐨𝐭𝐞𝐜𝐭𝐢𝐨𝐧 𝐢𝐬 𝐍𝐨𝐰 𝐎𝐟𝐟 !\n\n❝ 𝑬𝒗𝒆𝒏 𝒂 𝒒𝒖𝒆𝒆𝒏 𝒌𝒏𝒐𝒘𝒔 𝒘𝒉𝒆𝒏 𝒕𝒐 𝒓𝒆𝒍𝒂𝒙. 💕 ❞";
}
function protectionViolationText(key, mention, count, limit, deleted, kicked, botAdmin, reason) {
  const item = PROTECTION_LABELS[key] || ["🎀", "Protection", "Keep the royal court in order.", reason || "follow the group rules", "ᴍᴇssᴀɢᴇ ʀᴇᴍᴏᴠᴇᴅ", "Pretty courts have their limits."];
  const finalQuote = key === "antilink" ? "❝ 𝑺𝒐𝒎𝒆 𝒓𝒖𝒍𝒆𝒔 𝒂𝒓𝒆 𝒎𝒂𝒅𝒆 𝒕𝒐 𝒃𝒆 𝒌𝒆𝒑𝒕, 𝒏𝒐𝒕 𝒃𝒓𝒐𝒌𝒆𝒏. 🫦❞"
    : key === "antispam" ? "❝ 𝑬𝒗𝒆𝒏 𝒂 𝒒𝒖𝒆𝒆𝒏 𝒏𝒆𝒆𝒅𝒔 𝒂 𝒍𝒊𝒕𝒕𝒍𝒆 𝒑𝒆𝒂𝒄𝒆. 👑 ❞"
    : key === "antibadword" ? "❝ 𝑨 𝒄𝒍𝒂𝒔𝒔𝒚 𝒍𝒂𝒅𝒚 𝒌𝒆𝒆𝒑𝒔 𝒉𝒆𝒓 𝒘𝒐𝒓𝒅𝒔 𝒑𝒓𝒆𝒕𝒕𝒚. 💕 ❞"
    : key === "antigroupmention" ? "❝ 𝑻𝒉𝒆 𝒒𝒖𝒆𝒆𝒏 𝒅𝒐𝒆𝒔𝒏'𝒕 𝒏𝒆𝒆𝒅 𝒕𝒐 𝒔𝒖𝒎𝒎𝒐𝒏 𝒆𝒗𝒆𝒓𝒚𝒐𝒏𝒆. 🫦 ❞"
    : key === "antiaudio" ? "❝ 𝑨 𝒍𝒊𝒕𝒕𝒍𝒆 𝒑𝒆𝒂𝒄𝒆 𝒂𝒏𝒅 𝒒𝒖𝒊𝒆𝒕 𝒏𝒆𝒗𝒆𝒓 𝒉𝒖𝒓𝒕 𝒂𝒏𝒚𝒐𝒏𝒆. 🦋 ❞"
    : key === "antifwd" ? "❝ 𝑺𝒕𝒂𝒚 𝒄𝒍𝒂𝒔𝒔𝒚, 𝒂𝒏𝒅 𝒌𝒆𝒆𝒑 𝒕𝒉𝒆 𝒄𝒉𝒂𝒕 𝒊𝒏 𝒐𝒓𝒅𝒆𝒓. 👑 ❞"
    : key === "antigroupstatus" ? "❝ 𝑵𝒐𝒕 𝒆𝒗𝒆𝒓𝒚 𝒔𝒕𝒂𝒈𝒆 𝒊𝒔 𝒐𝒑𝒆𝒏 𝒕𝒐 𝒆𝒗𝒆𝒓𝒚 𝒍𝒂𝒅𝒚. 👑 ❞"
    : key === "antibot" ? "❝ 𝑻𝒉𝒆 𝒒𝒖𝒆𝒆𝒏 𝒄𝒉𝒐𝒐𝒔𝒆𝒔 𝒘𝒉𝒐 𝒆𝒏𝒕𝒆𝒓𝒔 𝒉𝒆𝒓 𝒄𝒐𝒖𝒓𝒕. 🫦 ❞"
    : item[5];
  const opener = key === "antilink" ? "Hey stop, Stop sending link !💌🤭"
    : key === "antispam" ? "Darling, Easy with the messages !🌊🤭"
    : key === "antibadword" ? "Oh darling, Mind your language !💌🙈"
    : key === "antigroupmention" ? "Darling, No need to summon the whole kingdom !🤭💒"
    : key === "antiaudio" ? "Darling, Let's keep the chat a little quieter !🎧🤭"
    : key === "antifwd" ? "Hey darling, Don't forward that here !💌🤭"
    : key === "antibot" ? "Oh my, A bot in the royal court !🤭"
    : key === "antigroupstatus" ? "Excuse me, darling! This royal court has rules !🤭💒"
    : key === "antitag" ? "Darling, no need to tag the whole court !👒🤭"
    : "Darling, let's keep the royal court calm !🌊🤭";
  const action = deleted ? item[4] : "ᴄᴏᴜʟᴅ ɴᴏᴛ ʀᴇᴍᴏᴠᴇ — ᴍᴀᴋᴇ ᴘʀɪɴᴄᴇss ʙᴏᴛ ᴀ ɢʀᴏᴜᴘ ᴀᴅᴍɪɴ";
  const lines = [opener, "", "╭━━〔 💒 ᴘʀɪɴᴄᴇss ᴘʀᴏᴛᴇᴄᴛɪᴏɴ 💒 〕━━╮",
    "│ 👒 ᴍᴇᴍʙᴇʀ : " + mention,
    "│ 🏩 ʀᴜʟᴇ : " + item[3],
    "│ 🧺 ᴀᴄᴛɪᴏɴ : " + action,
    "│ 🥲 ᴡᴀʀɴɪɴɢ : " + count,
    "╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯", "",
    finalQuote];
  if (count >= limit) lines.splice(7, 0, "│ 🚪 ᴀᴄᴛɪᴏɴ : " + (kicked ? "ᴍᴇᴍʙᴇʀ ᴋɪᴄᴋᴇᴅ" : "ᴋɪᴄᴋ ғᴀɪʟᴇᴅ — Princess Bot needs admin rights"));
  return lines.join("\n");
}

const linkPattern = /(https?:\/\/|www\.|chat\.whatsapp\.com\/|wa\.me\/|t\.me\/|telegram\.me\/|bit\.ly\/|tinyurl\.com\/|\b[a-z0-9][a-z0-9-]*\.(com|net|org|io|co|me|info|biz|xyz|app|dev|ng|uk|site|online|store|link|live|tech|ai|gg|tv|edu|gov)\b)/i;
const burst = new Map();
const repeats = new Map();
const processedGroupStatusIds = new Map();

function groupConfig(jid) {
  settings.groupProtection ||= {};
  if (!settings.groupProtection[jid]) {
    settings.groupProtection[jid] = {
      antilink: true, antifwd: false, antibot: false, antigroupmention: true,
      antispam: true, antitag: false, antibadword: true, antipromote: false,
      antidemote: false, flood: false, antidelete: false, antigroupstatus: true,
      antiaudio: false, onlyadminpost: true, groupStatusOnlyAdmins: true
    };
    settings.groupPolicies ||= {};
    settings.groupPolicies[jid] ||= {};
    settings.groupPolicies[jid].groupStatus = { warnings: 1, action: "kick" };
    saveSettings(settings);
  }
  return settings.groupProtection[jid];
}
if (settings.protectionDefaultsVersion !== 1) {
  settings.groupProtection ||= {};
  for (const [jid, cfg] of Object.entries(settings.groupProtection)) {
    Object.assign(cfg, {
      antilink: true, antibadword: true, antispam: true, antigroupmention: true,
      antigroupstatus: true, onlyadminpost: true, groupStatusOnlyAdmins: true,
      antifwd: false, antibot: false, antitag: false, antipromote: false,
      antidemote: false, flood: false, antidelete: false, antiaudio: false
    });
    settings.groupPolicies ||= {};
    settings.groupPolicies[jid] ||= {};
    settings.groupPolicies[jid].groupStatus = { warnings: 1, action: "kick" };
  }
  settings.protectionDefaultsVersion = 1;
  saveSettings(settings);
}

function policyFor(jid, key) {
  return settings.groupPolicies?.[jid]?.[key] || { warnings: 3, action: "kick" };
}
function cleanText(message) {
  const raw = unwrapMessage(message?.message || {});
  return getText(raw).trim();
}
function hasForwarded(message) {
  const raw = unwrapMessage(message?.message || {});
  return Object.values(raw).some(v => v?.contextInfo?.isForwarded || v?.contextInfo?.forwardingScore > 0);
}
function mentionedJids(message) {
  const raw = unwrapMessage(message?.message || {});
  return Object.values(raw).flatMap(v => v?.contextInfo?.mentionedJid || []);
}
function participantIds(p) {
  return [p?.id,p?.jid,p?.phoneNumber,p?.lid].filter(Boolean).map(normalizeNumber).filter(Boolean);
}
function isAdmin(meta, jid) {
  const n = normalizeNumber(jid);
  return (meta?.participants || []).some(p => p.admin && participantIds(p).includes(n));
}
function botIsAdmin(meta, sock) {
  const ids = [sock.user?.id,sock.user?.lid,sock.user?.phoneNumber,sock.user?.jid].filter(Boolean).map(normalizeNumber);
  return (meta?.participants || []).some(p => p.admin && participantIds(p).some(id => ids.includes(id)));
}
function warningStore(jid) {
  settings.groupWarnings ||= {};
  settings.groupWarnings[jid] ||= {};
  return settings.groupWarnings[jid];
}
async function removeMessage(sock, jid, key) {
  try { await sock.sendMessage(jid, { delete: key }); return true; }
  catch (error) { console.log("Protection delete failed:", error?.message || error); return false; }
}
async function removeMember(sock, jid, sender) {
  try {
    const result = await sock.groupParticipantsUpdate(jid, [sender], "remove");
    return Array.isArray(result) && result.some(x => x.status === 200 || x.status === "200");
  } catch (error) { console.log("Protection kick failed:", error?.message || error); return false; }
}
function classify(message, jid, sender, cfg) {
  const text = cleanText(message);
  const lower = text.toLowerCase();
  const mentions = mentionedJids(message);
  const raw = unwrapMessage(message.message || {});
  const audio = Boolean(raw.audioMessage || raw.ptvMessage?.audioMessage);
  const botLike = /@bot|\[bot\]/i.test(String(message.pushName || ""));
  const badWords = (settings.groupBadWords?.[jid]?.length ? settings.groupBadWords[jid] : (settings.badWords || ["fuck","fucking","shit","bitch","bastard","asshole","motherfucker","dick","pussy","cunt","idiot","stupid"])).map(x => String(x).toLowerCase()).filter(Boolean);
  const bad = badWords.some(word => lower.includes(word));
  const key = jid + "|" + sender;
  const now = Date.now();
  const recent = (burst.get(key) || []).filter(t => now - t < 8000);
  recent.push(now); burst.set(key, recent);
  const normalized = lower.replace(/\s+/g, " ").trim();
  const previous = repeats.get(key) || { text: "", count: 0, at: 0 };
  const repeatCount = normalized && previous.text === normalized && now - previous.at < 20000 ? previous.count + 1 : 1;
  repeats.set(key, { text: normalized, count: repeatCount, at: now });

  if (cfg.antilink && linkPattern.test(text)) return ["antilink", "posting links"];
  if (cfg.antifwd && hasForwarded(message)) return ["antifwd", "forwarding messages"];
  if (cfg.antiaudio && audio) return ["antiaudio", "sending audio or voice messages"];
  if (cfg.antibot && botLike) return ["antibot", "using a bot-like account name"];
  if ((cfg.antigroupmention && (/@all\b|@everyone\b/i.test(text) || mentions.length >= 8))) return ["antigroupmention", "mentioning the whole group"];
  if (cfg.antitag && mentions.length >= 6) return ["antitag", "tagging too many members"];
  if (cfg.antibadword && bad) return ["antibadword", "using prohibited words"];
  if (cfg.antispam && repeatCount >= 5) return ["antispam", "sending the same message repeatedly"];
  if (cfg.flood && recent.length >= 6) return ["flood", "flooding the group"];
  return null;
}

for (const [name, description] of Object.entries(PROTECTIONS).filter(([name]) => !["antigroupstatus", "onlyadminpost"].includes(name))) {
  registerCommand({ name, aliases: [], category: "protection", description, groupOnly: true, adminOnly: true }, async c => {
    const jid = c.message.key.remoteJid;
    const cfg = groupConfig(jid);
    const value = String(c.args[0] || "").toLowerCase();
    if (["one","two","three"].includes(value) && String(c.args[1] || "").toLowerCase() === "kick") {
      settings.groupPolicies ||= {};
      settings.groupPolicies[jid] ||= {};
      settings.groupPolicies[jid][name] = { warnings: { one: 1, two: 2, three: 3 }[value], action: "kick" };
      cfg[name] = true;
      saveSettings(settings);
      return reply(c.sock, c.message, protectionActiveText(name) + "\n\n👑 𝐖𝐀𝐑𝐍𝐈𝐍𝐆 𝐋𝐈𝐌𝐈𝐓 : " + settings.groupPolicies[jid][name].warnings + " — member will be removed when reached.");
    }
    if (!["on","off"].includes(value)) return reply(c.sock, c.message, "🎀 𝐏𝐑𝐈𝐍𝐂𝐄𝐒𝐒 𝐏𝐑𝐎𝐓𝐄𝐂𝐓𝐈𝐎𝐍\n\nUsage: ." + name + " on/off OR ." + name + " one/two/three kick");
    cfg[name] = value === "on";
    saveSettings(settings);
    return reply(c.sock, c.message, value === "on" ? protectionActiveText(name) : protectionOffText());
  });
}

// Both commands control the same Group Status-only moderation feature.
async function toggleGroupStatusProtection(c) {
  const jid = c.message.key.remoteJid;
  const cfg = groupConfig(jid);
  const value = String(c.args[0] || "").toLowerCase();
  if (["one", "two", "three"].includes(value) && String(c.args[1] || "").toLowerCase() === "kick") {
    settings.groupPolicies ||= {};
    settings.groupPolicies[jid] ||= {};
    settings.groupPolicies[jid].groupStatus = { warnings: { one: 1, two: 2, three: 3 }[value], action: "kick" };
    cfg.antigroupstatus = cfg.onlyadminpost = cfg.groupStatusOnlyAdmins = true;
    saveSettings(settings);
    return reply(c.sock, c.message, protectionActiveText("antigroupstatus") + "\n\n👑 𝐖𝐀𝐑𝐍𝐈𝐍𝐆 𝐋𝐈𝐌𝐈𝐓 : " + settings.groupPolicies[jid].groupStatus.warnings + " — non-admin status posts are revoked, then the member is kicked.");
  }
  if (!["on", "off"].includes(value)) return reply(c.sock, c.message, "🎀 𝐏𝐑𝐈𝐍𝐂𝐄𝐒𝐒 𝐏𝐑𝐎𝐓𝐄𝐂𝐓𝐈𝐎𝐍\n\nUsage: ." + c.command.name + " on/off OR ." + c.command.name + " one/two/three kick");
  cfg.antigroupstatus = value === "on";
  cfg.onlyadminpost = value === "on";
  cfg.groupStatusOnlyAdmins = value === "on";
  settings.groupPolicies ||= {};
  settings.groupPolicies[jid] ||= {};
  settings.groupPolicies[jid].groupStatus ||= { warnings: 1, action: "kick" };
  saveSettings(settings);
  return reply(c.sock, c.message, value === "on" ? protectionActiveText("antigroupstatus") + "\n\nNon-admin status posts will be revoked. The warning limit then triggers removal." : protectionOffText());
}
registerCommand({ name: "onlyadminpost", category: "protection", description: PROTECTIONS.onlyadminpost, groupOnly: true, adminOnly: true }, toggleGroupStatusProtection);
registerCommand({ name: "antigroupstatus", category: "protection", description: PROTECTIONS.antigroupstatus, groupOnly: true, adminOnly: true }, toggleGroupStatusProtection);

registerCommand({ name: "antibadwords", category: "protection", description: "Manage this group's prohibited words", groupOnly: true, adminOnly: true }, async c => {
  const jid = c.message.key.remoteJid;
  settings.groupBadWords ||= {};
  settings.groupBadWords[jid] ||= [];
  const mode = String(c.args[0] || "list").toLowerCase();
  const words = c.args.slice(1).join(" ").toLowerCase().split(",").map(x => x.trim()).filter(Boolean);
  if (mode === "list") return reply(c.sock, c.message, "🤬 BADWORDS\n" + (settings.groupBadWords[jid].length ? settings.groupBadWords[jid].join(", ") : "No group-specific words added."));
  if (!words.length || !["add","remove","del"].includes(mode)) return reply(c.sock, c.message, "🎀 Usage: .antibadwords add word,word OR .antibadwords remove word");
  if (mode === "add") {
    for (const word of words) if (!settings.groupBadWords[jid].includes(word)) settings.groupBadWords[jid].push(word);
  } else {
    settings.groupBadWords[jid] = settings.groupBadWords[jid].filter(word => !words.includes(word));
  }
  saveSettings(settings);
  return reply(c.sock, c.message, "Yes, Your Majesty 🤭\n\n🌷 𝐆𝐫𝐨𝐮𝐩 𝐁𝐚𝐝-𝐖𝐨𝐫𝐝 𝐋𝐢𝐬𝐭 𝐔𝐩𝐝𝐚𝐭𝐞𝐝 ! 🎀\n\n❝ 𝑺𝒘𝒆𝒆𝒕 𝒘𝒐𝒓𝒅𝒔 𝒔𝒖𝒊𝒕 𝒂 𝒍𝒂𝒅𝒚 𝒃𝒆𝒔𝒕. 💕 ❞");
});

registerCommand({ name: "resetgroupwarns", category: "protection", description: "Reset a member's or all group warnings", groupOnly: true, adminOnly: true }, async c => {
  const jid = c.message.key.remoteJid;
  const target = mentionedJids(c.message)[0] || (c.args[0] ? c.args[0].replace(/\D/g, "") + "@s.whatsapp.net" : "");
  const warnings = warningStore(jid);
  if (target) delete warnings[target]; else settings.groupWarnings[jid] = {};
  saveSettings(settings);
  return reply(c.sock, c.message, target ? "As you wish, Your Majesty 🤭\n\n♻️ 𝐌𝐞𝐦𝐛𝐞𝐫 𝐖𝐚𝐫𝐧𝐢𝐧𝐠𝐬 𝐑𝐞𝐬𝐞𝐭 ! 🎀" : "As you wish, Your Majesty 🤭\n\n♻️ 𝐀𝐥𝐥 𝐆𝐫𝐨𝐮𝐩 𝐖𝐚𝐫𝐧𝐢𝐧𝐠𝐬 𝐑𝐞𝐬𝐞𝐭 ! 🎀");
});


function groupStatusPayload(message) {
  const root = message?.message || {};
  return root.groupStatusMessageV2?.message || root.groupStatusMessageV2 || null;
}

async function revokeGroupStatus(sock, groupJid, message) {
  try {
    const key = message?.key || {};
    const author = key.participant || message.participant || key.participantAlt;
    if (!author || !key.id) return false;
    const authorLid = String(author).endsWith("@lid")
      ? author
      : String(key.participantAlt || "").endsWith("@lid") ? key.participantAlt : author;
    const revoke = {
      protocolMessage: {
        key: { remoteJid: groupJid, id: key.id, fromMe: false, participant: authorLid },
        type: proto.Message.ProtocolMessage.Type.REVOKE
      }
    };
    const generated = generateWAMessageFromContent(groupJid, revoke, { userJid: sock.user?.id });
    await sock.relayMessage(groupJid, generated.message, {
      messageId: generated.key.id,
      additionalAttributes: { edit: "8" },
      additionalNodes: [{ tag: "meta", attrs: { is_group_status: "true", origin: "group_status" } }]
    });
    return true;
  } catch (error) {
    console.log("Group Status revoke failed:", error?.message || error);
    return false;
  }
}

export async function handleGroupStatusProtection(sock, message) {
  const groupJid = message?.key?.remoteJid;
  const payload = groupStatusPayload(message);
  if (!groupJid?.endsWith("@g.us") || !payload || message.key?.fromMe) return false;
  const messageId = message.key?.id;
  if (messageId && processedGroupStatusIds.has(messageId)) return true;
  if (messageId) {
    processedGroupStatusIds.set(messageId, Date.now());
    if (processedGroupStatusIds.size > 2000) {
      const cutoff = Date.now() - 24 * 60 * 60 * 1000;
      for (const [id, timestamp] of processedGroupStatusIds) if (timestamp < cutoff) processedGroupStatusIds.delete(id);
      while (processedGroupStatusIds.size > 2000) processedGroupStatusIds.delete(processedGroupStatusIds.keys().next().value);
    }
  }
  const cfg = groupConfig(groupJid);
  if (!cfg.groupStatusOnlyAdmins) return false;
  const participantAlt = String(message.key?.participantAlt || "");
  const sender = participantAlt.endsWith("@s.whatsapp.net")
    ? participantAlt
    : message.key?.participant || message.participant || message.key?.participantAlt || payload?.extendedTextMessage?.contextInfo?.participant;
  if (!sender) return false;
  const metadata = await sock.groupMetadata(groupJid).catch(() => null);
  if (!metadata || isAdmin(metadata, sender)) return false;
  const botAdmin = botIsAdmin(metadata, sock);
  const revoked = botAdmin ? await revokeGroupStatus(sock, groupJid, message) : false;
  const warnings = warningStore(groupJid);
  warnings[sender] = (Number(warnings[sender]) || 0) + 1;
  const count = warnings[sender];
  const policy = settings.groupPolicies?.[groupJid]?.groupStatus || { warnings: 1, action: "kick" };
  const limit = Math.max(1, Math.min(3, Number(policy.warnings) || 2));
  let kicked = false;
  if (count >= limit && botAdmin) kicked = await removeMember(sock, groupJid, sender);
  saveSettings(settings);
  const mention = "@" + normalizeNumber(sender);
  const lines = [
    "Excuse me, darling! This royal court has rules !🤭💒",
    "",
    "╭━━〔 💒 ᴘʀɪɴᴄᴇss ᴘʀᴏᴛᴇᴄᴛɪᴏɴ 💒 〕━━╮",
    "│ 👒 ᴍᴇᴍʙᴇʀ : " + mention,
    "│ 🏩 ʀᴜʟᴇ : ᴀᴅᴍɪɴs ᴏɴʟʏ ɢʀᴏᴜᴘ sᴛᴀᴛᴜs",
    "│ 🧺 ᴀᴄᴛɪᴏɴ : " + (revoked ? "sᴛᴀᴛᴜs ʀᴇᴍᴏᴠᴇᴅ" : "status revoke failed — Princess Bot needs admin rights"),
    "│ 🥲 ᴡᴀʀɴɪɴɢ : " + count + "/" + limit
  ];
  if (count >= limit) lines.push("│ 🚪 ᴀᴄᴛɪᴏɴ : " + (kicked ? "ᴍᴇᴍʙᴇʀ ᴋɪᴄᴋᴇᴅ" : "ᴋɪᴄᴋ ғᴀɪʟᴇᴅ — Princess Bot needs admin rights"));
  lines.push("╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯", "", "❝ 𝑵𝒐𝒕 𝒆𝒗𝒆𝒓𝒚 𝒔𝒕𝒂𝒈𝒆 𝒊𝒔 𝒐𝒑𝒆𝒏 𝒕𝒐 𝒆𝒗𝒆𝒓𝒚 𝒍𝒂𝒅𝒚. 👑 ❞");
  await sock.sendMessage(groupJid, { text: lines.join("\n"), mentions: [sender] });
  return true;
}

export async function handleGroupProtection(sock, message) {
  const jid = message?.key?.remoteJid;
  const sender = message?.key?.participant;
  if (!jid?.endsWith("@g.us") || !sender || message.key.fromMe || !message.message) return false;
  if (groupStatusPayload(message)) return false;
  const cfg = groupConfig(jid);
  if (!Object.values(cfg).some(Boolean)) return false;
  const text = cleanText(message);
  if (text.startsWith(settings.prefix || process.env.PREFIX || ".")) return false;
  const meta = await sock.groupMetadata(jid).catch(() => null);
  if (!meta || isAdmin(meta, sender)) return false;
  const botAdmin = botIsAdmin(meta, sock);
  const reason = classify(message, jid, sender, cfg);
  if (!reason) return false;
  const [policyKey, description] = reason;
  const deleted = botAdmin ? await removeMessage(sock, jid, message.key) : false;
  const warnings = warningStore(jid);
  warnings[sender] = (warnings[sender] || 0) + 1;
  const count = warnings[sender];
  const policy = policyFor(jid, policyKey);
  let kicked = false;
  if (count >= Math.max(1, Number(policy.warnings) || 3)) {
    if (botAdmin) kicked = await removeMember(sock, jid, sender);
  }
  saveSettings(settings);
  const mention = "@" + normalizeNumber(sender);
  const limit = Math.max(1, Number(policy.warnings) || 3);
  await sock.sendMessage(jid, { text: protectionViolationText(policyKey, mention, count, limit, deleted, kicked, botAdmin, description), mentions: [sender] });
  return true;
}

export async function handleGroupAdminEvent(sock, update) {
  const jid = update?.id, action = update?.action;
  if (!jid) return;
  if (action === "add") {
    const banned = settings.groupBans?.[jid] || [];
    const kicked = (update.participants || []).filter(id => banned.includes(id));
    if (kicked.length) {
      try {
        await sock.groupParticipantsUpdate(jid, kicked, "remove");
        await sock.sendMessage(jid, { text: "👑 𝐏𝐑𝐈𝐍𝐂𝐄𝐒𝐒 𝐏𝐑𝐎𝐓𝐄𝐂𝐓𝐈𝐎𝐍\\n\\n🚪 Banned member(s) were removed when they returned: " + kicked.map(normalizeNumber).join(", ") });
      } catch (error) { console.log("Could not enforce group ban:", error?.message || error); }
    }
    return;
  }
  if (!["promote","demote"].includes(action)) return;
  const key = action === "promote" ? "antipromote" : "antidemote";
  if (!settings.groupProtection?.[jid]?.[key]) return;
  const names = (update.participants || []).map(x => "@" + normalizeNumber(x)).join(" ");
  await sock.sendMessage(jid, { text: "🛡️ Royal Empire Protection\n" + (action === "promote" ? "Promotion" : "Demotion") + " event detected: " + names, mentions: update.participants || [] });
}

export async function runGroupSchedules(sock, isGroupAllowed = async () => true) {
  const schedules = settings.groupSchedules || {};
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const hm = parts.find(p => p.type === "hour")?.value + ":" + parts.find(p => p.type === "minute")?.value;
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  settings.groupScheduleRuns ||= {};
  for (const [jid, plan] of Object.entries(schedules)) {
    if (!(await isGroupAllowed(jid))) continue;
    for (const [kind, action] of [["open", "not_announcement"], ["close", "announcement"]]) {
      if (plan?.[kind] !== hm || settings.groupScheduleRuns[jid + "|" + kind] === day) continue;
      try {
        await sock.groupSettingUpdate(jid, action);
        settings.groupScheduleRuns[jid + "|" + kind] = day;
        await sock.sendMessage(jid, { text: "⏰ 𝐏𝐑𝐈𝐍𝐂𝐄𝐒𝐒 𝐁𝐎𝐓 𝐒𝐂𝐇𝐄𝐃𝐔𝐋𝐄\\n\\nThe royal court has been " + (kind === "open" ? "opened" : "closed") + " at " + hm + " (Africa/Lagos). 🎀" });
      } catch (error) { console.log("Group schedule failed:", jid, kind, error?.message || error); }
    }
  }
  saveSettings(settings);
}

export async function handleDeletedMessage(sock, update) {
  const jid = update?.key?.remoteJid;
  if (!jid?.endsWith("@g.us") || !settings.groupProtection?.[jid]?.antidelete) return;
  const protocol = update?.update?.message?.protocolMessage;
  if (!protocol || protocol.type !== 0) return;
  const author = protocol.key?.participant || update.key.participant || "unknown";
  await sock.sendMessage(jid, { text: "🗑️ 𝐏𝐑𝐈𝐍𝐂𝐄𝐒𝐒 𝐏𝐑𝐎𝐓𝐄𝐂𝐓𝐈𝐎𝐍\\n\\n👒 Deleted message detected from @" + normalizeNumber(author) + ". The original content may not be recoverable. 💌", mentions: [author] });
}
