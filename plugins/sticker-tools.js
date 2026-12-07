import { registerCommand } from "../lib/command.js";
import { downloadMediaMessage } from "@whiskeysockets/baileys";
import sharp from "sharp";

function unwrap(m={}) {
  for (let i=0;i<5;i++) {
    const next=m.ephemeralMessage?.message||m.viewOnceMessage?.message||m.viewOnceMessageV2?.message;
    if(!next) break; m=next;
  }
  return m;
}
function quoted(message) {
  const m=unwrap(message.message||{});
  const c=m.extendedTextMessage?.contextInfo||m.imageMessage?.contextInfo||m.videoMessage?.contextInfo||m.stickerMessage?.contextInfo;
  if(!c?.quotedMessage) return null;
  return {key:{remoteJid:message.key.remoteJid,participant:c.participant,fromMe:false,id:c.stanzaId},message:c.quotedMessage};
}
async function getMedia(message) {
  const q=quoted(message);
  const target=message.message?.imageMessage||message.message?.stickerMessage ? message : q;
  if(!target) throw new Error("Attach or reply to an image or sticker.");
  const m=unwrap(target.message||{});
  const node=m.imageMessage||m.stickerMessage;
  if(!node) throw new Error("That message is not an image or sticker.");
  const buffer=await downloadMediaMessage(target,"buffer",{}, {logger:{info(){},error(){},warn(){},debug(){},trace(){},child(){return this;}},reuploadRequest:async()=>{throw new Error("Media expired. Send it again.");}});
  return {buffer,node,isSticker:!!m.stickerMessage};
}

function commandName(message) {
  const m=message.message||{};
  const body=m.conversation||m.extendedTextMessage?.text||m.imageMessage?.caption||m.videoMessage?.caption||"";
  return String(body).trim().split(/\\s+/)[0].replace(/^\\./,"").toLowerCase();
}
const mediaReplyTemplates = {
stickerinfo:"Let's see what's inside this little sticker 💌\n\n╭━━〔 🦋 sᴛɪᴄᴋᴇʀ ɪɴғᴏ 〕━━╮\n│ 🎀 Pack : {{PACKNAME}}\n│ 💗 Author : {{AUTHOR}}\n│ 💌 Format : {{FORMAT}}\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯",
txtsticker:"Your words just became a sticker 🤭\n\n╭━━〔 💒 ᴛᴇxᴛ sᴛɪᴄᴋᴇʀ 〕━━╮\n│ 💌 Text : {{TEXT}}\n│ 🎀 Status : Created\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯",
tgsticker:"A little sticker collection from Telegram 💗\n\n╭━━〔 🎀 ᴛᴇʟᴇɢʀᴀᴍ sᴛɪᴄᴋᴇʀ 〕━━╮\n│ 💌 Pack : {{PACKNAME}}\n│ 🧺 Status : Retrieved\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯",
album:"Your media collection is ready 💒\n\n╭━━〔 🦋 ᴀʟʙᴜᴍ ᴍᴀɴᴀɢᴇᴅ 〕━━╮\n│ 💌 Status : Processed\n│ 🎀 Items : 1\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯"
};
async function sendWithReply(sock,message,jid,content,options) {
  const result=await sock.sendMessage(jid,content,options);
  const command=commandName(message);
  const template=mediaReplyTemplates[command];
  if(template) {
    const m=message.message||{};
    const body=m.conversation||m.extendedTextMessage?.text||m.imageMessage?.caption||m.videoMessage?.caption||"";
    const args=String(body).trim().split(/\\s+/).slice(1).join(" ");
    const reply=template.replaceAll("{{TEXT}}",args||"—").replaceAll("{{VOLUME}}",String(Number(args)||100)).replaceAll("{{FILENAME}}",args||"media-file").replaceAll("{{PACKNAME}}",args||"Not available").replace(/\\{\\{[^}]+\\}\\}/g,"Not available");
    await sock.sendMessage(jid,{text:reply},{quoted:message});
  }
  return result;
}

const brand=(body)=>String(body??"")+"\n\n╭━━〔 ♛ 𝐏𝐑𝐈𝐍𝐂𝐄 〕━━╮\n┃ 🥀 𓉳 𝐏𝐫𝐢𝐧𝐜𝐞 🥀\n╰━━━━━━━━━━━━━━╯";
function reg(name,description,handler) {
  registerCommand({name,category:"sticker tools",description},handler);
}
reg("stickerinfo","Show sticker metadata",async({sock,message})=>{
  const {node,isSticker}=await getMedia(message);
  if(!isSticker) throw new Error("Reply to a sticker and use .stickerinfo.");
  const text=[
    "♛ 𝐒𝐓𝐈𝐂𝐊𝐄𝐑 𝐈𝐍𝐅𝐎",
    "Pack: "+(node.packname||"Not available"),
    "Author: "+(node.author||"Not available"),
    "Animated: "+(node.isAnimated?"Yes":"Unknown"),
    "MIME: "+(node.mimetype||"image/webp"),
    "File length: "+(node.fileLength||"Unknown")
  ].join("\n");
  return sendWithReply(sock,message,message.key.remoteJid,{text:brand(text)},{quoted:message});
});
reg("txtsticker","Create a sticker with text over an image",async({sock,message,args})=>{
  const label=args.join(" ").trim();
  if(!label) throw new Error("Usage: reply to an image with .txtsticker Your text");
  const {buffer}=await getMedia(message);
  const base=await sharp(buffer).rotate().resize(512,512,{fit:"inside",withoutEnlargement:true}).png().toBuffer();
  const meta=await sharp(base).metadata();
  const w=meta.width||512,h=meta.height||512;
  const safe=label.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").slice(0,100);
  const font=Math.max(20,Math.min(42,Math.floor(w/12)));
  const band=Math.floor(h*.25);
  const svg='<svg width="'+w+'" height="'+h+'"><rect x="0" y="'+(h-band)+'" width="'+w+'" height="'+band+'" fill="#000" opacity=".48"/><text x="50%" y="'+(h-Math.floor(h*.09))+'" text-anchor="middle" font-family="Arial" font-size="'+font+'" font-weight="bold" fill="white">'+safe+'</text></svg>';
  const out=await sharp(base).composite([{input:Buffer.from(svg)}]).webp({quality:82}).toBuffer();
  await sock.sendMessage(message.key.remoteJid,{sticker:out},{quoted:message});
  await sock.sendMessage(message.key.remoteJid,{text:brand("✨ Your custom sticker is ready!")},{quoted:message});
  await sock.sendMessage(message.key.remoteJid,{text:mediaReplyTemplates.txtsticker.replaceAll("{{TEXT}}",label)},{quoted:message});
});
reg("tgsticker","Import a Telegram sticker pack",async({sock,message,args})=>{
  const link=args.join(" ").trim();
  const match=link.match(/(?:https?:\/\/)?t\.me\/addstickers\/([A-Za-z0-9_]+)/i);
  if(!match) throw new Error("Usage: .tgsticker https://t.me/addstickers/PackName");
  const token=process.env.TELEGRAM_BOT_TOKEN;
  if(!token) throw new Error("Set TELEGRAM_BOT_TOKEN in Railway Variables to import Telegram sticker packs.");
  const api="https://api.telegram.org/bot"+token+"/";
  const call=async(method,params={})=>{
    const r=await fetch(api+method,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(params),signal:AbortSignal.timeout(20000)});
    const data=await r.json().catch(()=>({}));
    if(!r.ok||!data.ok) throw new Error(data.description||"Telegram API request failed.");
    return data.result;
  };
  const pack=await call("getStickerSet",{name:match[1]});
  const items=(pack.stickers||[]).filter(x=>!x.is_animated&&!x.is_video).slice(0,20);
  if(!items.length) throw new Error("This pack has no static image stickers. Animated/video Telegram stickers are not supported by this importer yet.");
  let sent=0;
  for(const item of items){
    const file=await call("getFile",{file_id:item.file_id});
    if(!file.file_path) continue;
    const response=await fetch("https://api.telegram.org/file/bot"+token+"/"+file.file_path,{signal:AbortSignal.timeout(20000)});
    if(!response.ok) continue;
    const bytes=Buffer.from(await response.arrayBuffer());
    if(!bytes.length||bytes.length>2*1024*1024) continue;
    const webp=await sharp(bytes).resize(512,512,{fit:"inside",withoutEnlargement:true}).webp({quality:82}).toBuffer();
    await sock.sendMessage(message.key.remoteJid,{sticker:webp},{quoted:message});
    sent++;
  }
  return sendWithReply(sock,message,message.key.remoteJid,{text:brand("✅ Imported "+sent+" static stickers from: "+pack.title)},{quoted:message});
});
reg("album","Send an image as a neatly formatted image post",async({sock,message,args})=>{
  const {buffer}=await getMedia(message);
  const caption=args.join(" ").trim();
  const image=await sharp(buffer).jpeg({quality:92}).toBuffer();
  return sendWithReply(sock,message,message.key.remoteJid,{image,caption:brand("🖼️ 𝐀𝐋𝐁𝐔𝐌 𝐏𝐎𝐒𝐓\n"+(caption||"A moment captured in style."))},{quoted:message});
});
