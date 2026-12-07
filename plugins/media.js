
import { registerCommand } from "../lib/command.js";
import { downloadMediaMessage } from "@whiskeysockets/baileys";
import sharp from "sharp";
import ffmpegPath from "ffmpeg-static";
import { spawn } from "child_process";
import { writeFile, readFile, unlink, mkdtemp } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import { randomUUID } from "crypto";

const LIMIT = 80 * 1024 * 1024;
const extensions = { "image/jpeg":"jpg", "image/png":"png", "image/webp":"webp", "image/gif":"gif", "video/mp4":"mp4", "audio/mpeg":"mp3", "audio/ogg":"ogg", "audio/mp4":"m4a", "application/pdf":"pdf" };

function unwrap(m) {
  let v = m || {};
  for (let i=0;i<5;i++) {
    const n = v.ephemeralMessage?.message || v.viewOnceMessage?.message || v.viewOnceMessageV2?.message || v.viewOnceMessageV2Extension?.message;
    if (!n) break;
    v = n;
  }
  return v;
}
function nodeOf(message) {
  const m = unwrap(message?.message || message);
  for (const k of ["imageMessage","videoMessage","audioMessage","documentMessage","stickerMessage"]) if (m[k]) return { node:m[k], type:k, message:{...message,message:m} };
  return null;
}
function quoted(message) {
  const m = unwrap(message?.message);
  const c = m.extendedTextMessage?.contextInfo || m.imageMessage?.contextInfo || m.videoMessage?.contextInfo || m.documentMessage?.contextInfo || m.audioMessage?.contextInfo || m.stickerMessage?.contextInfo;
  if (!c?.quotedMessage) return null;
  return { key:{ remoteJid:message.key.remoteJid, participant:c.participant, fromMe:false, id:c.stanzaId }, message:c.quotedMessage };
}
async function media(message, allowQuote=true) {
  const direct = nodeOf(message);
  const target = direct || (allowQuote ? nodeOf(quoted(message)) : null);
  if (!target) throw new Error("Attach or reply to an image, video, audio, document, or sticker.");
  const buf = await downloadMediaMessage(target.message, "buffer", {}, { logger:{info(){},error(){},warn(){},debug(){},trace(){},child(){return this;}}, reuploadRequest:async()=>{throw new Error("Media expired. Please ask the sender to resend it.");} });
  if (!Buffer.isBuffer(buf) || !buf.length) throw new Error("Could not download that media. Please send it again.");
  if (buf.length > LIMIT) throw new Error("File is over the 80 MB media limit.");
  return { buffer:buf, node:target.node, type:target.type, mime:target.node.mimetype || "application/octet-stream" };
}
async function tmp(buffer, ext) {
  const dir = await mkdtemp(join(tmpdir(),"prince-"));
  const path = join(dir,randomUUID()+"."+ext);
  await writeFile(path,buffer);
  return {dir,path};
}
async function convert(buffer, inExt, outExt, args) {
  if (!ffmpegPath) throw new Error("FFmpeg is not available. Redeploy with ffmpeg-static installed.");
  const input = await tmp(buffer,inExt);
  const output = join(input.dir,randomUUID()+"."+outExt);
  try {
    await new Promise((resolve,reject)=>{
      const p=spawn(ffmpegPath,["-y","-i",input.path,...args,output],{stdio:["ignore","ignore","pipe"]});
      let err="";
      p.stderr.on("data",d=>{err+=d.toString(); if(err.length>4000) err=err.slice(-4000);});
      p.on("error",reject);
      p.on("close",c=>c===0?resolve():reject(new Error(err.trim().split("\n").slice(-2).join(" ") || "FFmpeg conversion failed.")));
    });
    return await readFile(output);
  } finally { await unlink(input.path).catch(()=>{}); await unlink(output).catch(()=>{}); }
}

function commandName(message) {
  const m=message.message||{};
  const body=m.conversation||m.extendedTextMessage?.text||m.imageMessage?.caption||m.videoMessage?.caption||"";
  return String(body).trim().split(/\\s+/)[0].replace(/^\\./,"").toLowerCase();
}
const mediaReplyTemplates = {
sticker:"A little piece of magic, turned into a sticker 🤭🎀\n\n╭━━〔 🎀 sᴛɪᴄᴋᴇʀ ᴄʀᴇᴀᴛᴇᴅ 〕━━╮\n│ 💌 Your sticker is ready!\n│ 🧺 Format : WebP\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯",
stickervid:"Your video is getting a sticker makeover 💗\n\n╭━━〔 🦋 ᴠɪᴅᴇᴏ sᴛɪᴄᴋᴇʀ 〕━━╮\n│ 💌 Conversion : Complete\n│ 🎀 Format : Animated sticker\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯",
toimage:"And just like that, it's a picture again 🤭\n\n╭━━〔 💒 ɪᴍᴀɢᴇ ᴄᴏɴᴠᴇʀᴛᴇᴅ 〕━━╮\n│ 💌 Conversion : Successful\n│ 🎀 Format : Image\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯",
tovideo:"Your media is moving again 🎬💗\n\n╭━━〔 🎀 ᴠɪᴅᴇᴏ ᴄᴏɴᴠᴇʀsɪᴏɴ 〕━━╮\n│ 💌 Conversion : Successful\n│ 🎥 Format : Video\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯",
toaudio:"A little sound for your collection 🎧🤭\n\n╭━━〔 🎵 ᴀᴜᴅɪᴏ ᴄᴏɴᴠᴇʀᴛᴇᴅ 〕━━╮\n│ 💌 Conversion : Successful\n│ 🎀 Format : Audio\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯",
tovoice:"Your audio is now a voice message 💗\n\n╭━━〔 🎙️ ᴠᴏɪᴄᴇ ᴄᴏɴᴠᴇʀsɪᴏɴ 〕━━╮\n│ 💌 Conversion : Successful\n│ 🎀 Format : Voice note\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯",
togif:"A little motion makes everything prettier 🤭\n\n╭━━〔 🦋 ɢɪғ ᴄʀᴇᴀᴛᴇᴅ 〕━━╮\n│ 💌 Conversion : Successful\n│ 🎀 Format : GIF\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯",
todoc:"Your media has been dressed up as a document 💌\n\n╭━━〔 📄 ᴅᴏᴄᴜᴍᴇɴᴛ ᴄᴏɴᴠᴇʀᴛᴇᴅ 〕━━╮\n│ 💗 File : {{FILENAME}}\n│ 🧺 Status : Ready\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯",
toview:"Your media is ready for viewing 🤭💗\n\n╭━━〔 👀 ᴍᴇᴅɪᴀ ᴠɪᴇᴡ 〕━━╮\n│ 💌 Status : Retrieved\n│ 🎀 Enjoy your media!\n╰━━━━━━━━━━━━━━━━━━━━━━╯",
toviewonce:"Your media is ready for viewing 🤭💗\n\n╭━━〔 👀 ᴍᴇᴅɪᴀ ᴠɪᴇᴡ 〕━━╮\n│ 💌 Status : Retrieved\n│ 🎀 Enjoy your media!\n╰━━━━━━━━━━━━━━━━━━━━━━╯",
vv:"Your view-once media is ready 🤭\n\n╭━━〔 💒 ᴠɪᴇᴡ ᴏɴᴄᴇ ᴍᴇᴅɪᴀ 〕━━╮\n│ 💌 Status : Retrieved\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯",
vv2:"Another little media retrieval 💗\n\n╭━━〔 🎀 ᴠɪᴇᴡ ᴏɴᴄᴇ ᴘʀᴏ 〕━━╮\n│ 💌 Status : Completed\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯",
imgtext:"Your words have been added to the picture 💌\n\n╭━━〔 💒 ɪᴍᴀɢᴇ ᴛᴇxᴛ 〕━━╮\n│ 🎀 Text : {{TEXT}}\n│ 💗 Status : Completed\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯",
wm:"A little signature makes it yours 🎀\n\n╭━━〔 💗 ᴡᴀᴛᴇʀᴍᴀʀᴋ ᴀᴅᴅᴇᴅ 〕━━╮\n│ 💌 Text : {{TEXT}}\n│ 🧺 Status : Applied\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯",
mtovideo:"Your media has entered video mode 🎬\n\n╭━━〔 🎀 ᴍᴇᴅɪᴀ ᴛᴏ ᴠɪᴅᴇᴏ 〕━━╮\n│ 💌 Conversion : Successful\n│ 🎥 Status : Ready\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯",
steal:"The sticker has been added to your collection 🤭\n\n╭━━〔 🎀 sᴛɪᴄᴋᴇʀ ᴄᴏᴘɪᴇᴅ 〕━━╮\n│ 💌 Status : Successful\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯",
volaudio:"A little sound adjustment 🎧\n\n╭━━〔 🎵 ᴀᴜᴅɪᴏ ᴠᴏʟᴜᴍᴇ 〕━━╮\n│ 💌 Volume : {{VOLUME}}%\n│ 🧺 Status : Adjusted\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯",
volvideo:"Your video's sound has been adjusted 💗\n\n╭━━〔 🎬 ᴠɪᴅᴇᴏ ᴠᴏʟᴜᴍᴇ 〕━━╮\n│ 💌 Volume : {{VOLUME}}%\n│ 🧺 Status : Updated\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯",
removebg:"The background has left the picture 🤭💗\n\n╭━━〔 🎀 ʙᴀᴄᴋɢʀᴏᴜɴᴅ ʀᴇᴍᴏᴠᴇᴅ 〕━━╮\n│ 💌 Processing : Complete\n│ 🧺 Background : Removed\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯",
ocr:"Let's turn those pictures into readable words 💌\n\n╭━━〔 📖 ᴛᴇxᴛ ᴇxᴛʀᴀᴄᴛᴇᴅ 〕━━╮\n│ 🎀 Status : Completed\n│ 💗 Result : {{EXTRACTED_TEXT}}\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯",
sub:"Your subtitle task is ready 💗\n\n╭━━〔 🎬 sᴜʙᴛɪᴛʟᴇ ᴘʀᴏᴄᴇssɪɴɢ 〕━━╮\n│ 💌 Status : Processing\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯",
subtitle:"The words are now part of the video 🤭\n\n╭━━〔 🎀 sᴜʙᴛɪᴛʟᴇ ᴀᴅᴅᴇᴅ 〕━━╮\n│ 💌 Status : Completed\n│ 🎬 Media : Updated\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯",
couplepp:"Two pictures, one lovely match 🥹💗\n\n╭━━〔 💒 ᴄᴏᴜᴘʟᴇ ᴘʀᴏғɪʟᴇ 〕━━╮\n│ 🎀 Match : Found\n│ 💌 Status : Generated\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯",
tourl:"Your media now has a little home online 💌\n\n╭━━〔 🌐 ᴍᴇᴅɪᴀ ʟɪɴᴋ 〕━━╮\n│ 💗 Status : Uploaded\n│ 💌 URL : {{URL}}\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯",
mediatag:"Your media information is ready 🎀\n\n╭━━〔 💒 ᴍᴇᴅɪᴀ ɪɴғᴏ 〕━━╮\n│ 💌 Type : {{TYPE}}\n│ 🎀 Size : {{SIZE}}\n│ 🧺 Format : {{FORMAT}}\n│ ⏳ Duration : {{DURATION}}\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯",
del:"The selected media has been removed 💌\n\n╭━━〔 🗑️ ᴍᴇᴅɪᴀ ʀᴇᴍᴏᴠᴇᴅ 〕━━╮\n│ 🧺 Status : Deleted\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯"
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

function reg(name, description, handler, aliases=[]) {
  registerCommand({name,aliases,category:"media",description},handler);
}
async function sticker(sock,message,buf) {
  const out=await sharp(buf).rotate().resize(512,512,{fit:"inside",withoutEnlargement:true}).webp({quality:82,effort:5}).toBuffer();
  return sendWithReply(sock,message,message.key.remoteJid,{sticker:out},{quoted:message});
}

reg("sticker","Convert a replied image to a sticker",async({sock,message})=>{
  const m=await media(message);
  if(m.type==="imageMessage") return sticker(sock,message,m.buffer);
  if(m.type==="videoMessage") {
    const out=await convert(m.buffer,"mp4","webp",["-t","8","-vf","fps=15,scale=512:512:force_original_aspect_ratio=decrease","-vcodec","libwebp","-q:v","70","-loop","0","-an","-vsync","0"]);
    return sendWithReply(sock,message,message.key.remoteJid,{sticker:out},{quoted:message});
  }
  throw new Error("Use an image or short video with .sticker.");
});
reg("stickervid","Convert a short video to an animated sticker",async({sock,message})=>{
  const m=await media(message);
  if(m.type!=="videoMessage") throw new Error("Reply to a video and use .stickervid.");
  const out=await convert(m.buffer,"mp4","webp",["-t","8","-vf","fps=15,scale=512:512:force_original_aspect_ratio=decrease","-vcodec","libwebp","-q:v","70","-loop","0","-an","-vsync","0"]);
  return sendWithReply(sock,message,message.key.remoteJid,{sticker:out},{quoted:message});
});
reg("toimage","Convert a sticker to PNG",async({sock,message})=>{
  const m=await media(message);
  if(m.type!=="stickerMessage") throw new Error("Reply to a sticker and use .toimage.");
  const out=await sharp(m.buffer).png().toBuffer();
  return sendWithReply(sock,message,message.key.remoteJid,{image:out,caption:"Sticker converted to image."},{quoted:message});
});
reg("tovideo","Convert animated sticker/GIF to MP4",async({sock,message})=>{
  const m=await media(message);
  if(m.type==="videoMessage") return sendWithReply(sock,message,message.key.remoteJid,{video:m.buffer,mimetype:"video/mp4"},{quoted:message});
  if(!["stickerMessage","imageMessage"].includes(m.type)) throw new Error("Reply to an animated sticker, GIF, or video.");
  const out=await convert(m.buffer,m.mime.includes("webp")?"webp":"gif","mp4",["-movflags","+faststart","-pix_fmt","yuv420p"]);
  return sendWithReply(sock,message,message.key.remoteJid,{video:out,mimetype:"video/mp4"},{quoted:message});
});
reg("toaudio","Extract/convert audio to MP3",async({sock,message})=>{
  const m=await media(message);
  if(!["videoMessage","audioMessage"].includes(m.type)) throw new Error("Reply to a video or audio message.");
  const ext=m.type==="videoMessage"?"mp4":(extensions[m.mime]||"ogg");
  const out=await convert(m.buffer,ext,"mp3",["-vn","-codec:a","libmp3lame","-q:a","3"]);
  return sendWithReply(sock,message,message.key.remoteJid,{audio:out,mimetype:"audio/mpeg",fileName:"prince-audio.mp3"},{quoted:message});
});
reg("tovoice","Convert audio/video to WhatsApp voice note",async({sock,message})=>{
  const m=await media(message);
  if(!["videoMessage","audioMessage"].includes(m.type)) throw new Error("Reply to audio or video.");
  const ext=m.type==="videoMessage"?"mp4":(extensions[m.mime]||"ogg");
  const out=await convert(m.buffer,ext,"ogg",["-vn","-c:a","libopus","-b:a","32k","-ac","1","-ar","48000","-application","voip"]);
  return sendWithReply(sock,message,message.key.remoteJid,{audio:out,mimetype:"audio/ogg; codecs=opus",ptt:true},{quoted:message});
});
reg("tourl","Upload media and return a temporary URL",async({sock,message})=>{
  const m=await media(message);
  const form=new FormData();
  form.append("file",new Blob([m.buffer]),"prince-media."+(extensions[m.mime]||"bin"));
  const r=await fetch("https://0x0.st",{method:"POST",body:form,signal:AbortSignal.timeout(45000)});
  const url=(await r.text()).trim();
  if(!r.ok || !/^https:\/\/0x0\.st\/[A-Za-z0-9]+\.[A-Za-z0-9]+$/.test(url)) throw new Error("Temporary upload failed. Try again later.");
  return sendWithReply(sock,message,message.key.remoteJid,{text:"Temporary media link:\n"+url+"\nAnyone with this link may access the file."},{quoted:message});
});
reg("togif","Convert video or animated sticker to GIF",async({sock,message})=>{
  const m=await media(message);
  if(!["videoMessage","stickerMessage","imageMessage"].includes(m.type)) throw new Error("Reply to a video, animated sticker, or GIF.");
  const ext=m.type==="videoMessage"?"mp4":(m.mime.includes("webp")?"webp":"gif");
  const out=await convert(m.buffer,ext,"gif",["-vf","fps=12,scale=480:-1:flags=lanczos"]);
  return sendWithReply(sock,message,message.key.remoteJid,{document:out,mimetype:"image/gif",fileName:"prince.gif"},{quoted:message});
});
reg("todoc","Send replied media as a downloadable document",async({sock,message})=>{
  const m=await media(message);
  return sendWithReply(sock,message,message.key.remoteJid,{document:m.buffer,mimetype:m.mime,fileName:"prince-media."+(extensions[m.mime]||"bin")},{quoted:message});
});
reg("toview","Resend an image/video as view-once",async({sock,message})=>{
  const m=await media(message);
  if(m.type==="imageMessage") return sendWithReply(sock,message,message.key.remoteJid,{image:m.buffer,caption:"View once",viewOnce:true},{quoted:message});
  if(m.type==="videoMessage") return sendWithReply(sock,message,message.key.remoteJid,{video:m.buffer,caption:"View once",viewOnce:true},{quoted:message});
  throw new Error("Only images and videos can be sent as view-once.");
},["toviewonce"]);
reg("vv","Retrieve quoted view-once photo/video as a normal message",async({sock,message})=>{
  const q=quoted(message);
  if(!q || !nodeOf(q)) throw new Error("Reply directly to a view-once photo/video with .vv (alias .ok).");
  const m=await media(q,false);
  if(m.type==="imageMessage") return sendWithReply(sock,message,message.key.remoteJid,{image:m.buffer,caption:"Retrieved view-once image."},{quoted:message});
  if(m.type==="videoMessage") return sendWithReply(sock,message,message.key.remoteJid,{video:m.buffer,caption:"Retrieved view-once video."},{quoted:message});
  throw new Error("The quoted message is not a photo or video.");
},["ok"]);
reg("vv2","Retrieve quoted view-once media and resend view-once",async({sock,message})=>{
  const q=quoted(message);
  if(!q || !nodeOf(q)) throw new Error("Reply directly to a view-once photo/video with .vv2.");
  const m=await media(q,false);
  if(m.type==="imageMessage") return sendWithReply(sock,message,message.key.remoteJid,{image:m.buffer,viewOnce:true},{quoted:message});
  if(m.type==="videoMessage") return sendWithReply(sock,message,message.key.remoteJid,{video:m.buffer,viewOnce:true},{quoted:message});
  throw new Error("The quoted message is not a photo or video.");
});
reg("take","Recreate a sticker",async({sock,message})=>{
  const m=await media(message);
  if(m.type!=="stickerMessage") throw new Error("Reply to a sticker and use .take.");
  return sticker(sock,message,m.buffer);
});
reg("mediatag","Resend replied media with your caption",async({sock,message,text})=>{
  const m=await media(message);
  const caption=String(text||"").trim();
  if(!caption) throw new Error("Usage: reply to media with .mediatag Your caption");
  const content=m.type==="imageMessage"?{image:m.buffer,caption}:m.type==="videoMessage"?{video:m.buffer,caption}:{document:m.buffer,mimetype:m.mime,fileName:"media-file",caption};
  return sendWithReply(sock,message,message.key.remoteJid,content,{quoted:message});
});
reg("imgtext","Write text on a replied image",async({sock,message,text})=>{
  const m=await media(message);
  if(m.type!=="imageMessage") throw new Error("Reply to an image. Usage: .imgtext Your text");
  const label=String(text||"").trim();
  if(!label) throw new Error("Enter the text to place on the image.");
  const meta=await sharp(m.buffer).metadata(), w=Math.min(meta.width||1024,1600), h=Math.min(meta.height||1024,1600);
  const safe=label.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").slice(0,140);
  const svg='<svg width="'+w+'" height="'+h+'"><rect x="0" y="'+Math.max(0,h-100)+'" width="'+w+'" height="100" fill="#000" opacity=".5"/><text x="50%" y="'+(h-35)+'" text-anchor="middle" font-size="38" font-family="Arial" fill="white">'+safe+'</text></svg>';
  const out=await sharp(m.buffer).composite([{input:Buffer.from(svg)}]).jpeg({quality:90}).toBuffer();
  return sendWithReply(sock,message,message.key.remoteJid,{image:out,caption:"Edited with Prince 🥀"},{quoted:message});
});
reg("wm","Add a text watermark to a replied image",async({sock,message,text})=>{
  const m=await media(message);
  if(m.type!=="imageMessage") throw new Error("Reply to an image. Usage: .wm watermark text");
  const label=String(text||"Prince 🥀").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").slice(0,60);
  const meta=await sharp(m.buffer).metadata(), w=Math.min(meta.width||1024,1600), h=Math.min(meta.height||1024,1600);
  const svg='<svg width="'+w+'" height="'+h+'"><text x="'+(w-18)+'" y="'+(h-20)+'" text-anchor="end" font-size="26" font-family="Arial" fill="white" stroke="black" stroke-width="1" opacity=".85">'+label+'</text></svg>';
  const out=await sharp(m.buffer).composite([{input:Buffer.from(svg)}]).jpeg({quality:90}).toBuffer();
  return sendWithReply(sock,message,message.key.remoteJid,{image:out,caption:"Watermark added."},{quoted:message});
});
reg("mtovideo","Convert animated sticker/GIF to MP4",async({sock,message})=>{
  const m=await media(message);
  if(!["stickerMessage","imageMessage"].includes(m.type)) throw new Error("Reply to an animated sticker or GIF.");
  const out=await convert(m.buffer,m.mime.includes("webp")?"webp":"gif","mp4",["-movflags","+faststart","-pix_fmt","yuv420p"]);
  return sendWithReply(sock,message,message.key.remoteJid,{video:out,mimetype:"video/mp4"},{quoted:message});
});
reg("steal","Copy a sticker into your Prince sticker set",async({sock,message})=>{
  const m=await media(message);
  if(m.type!=="stickerMessage") throw new Error("Reply to a sticker and use .steal.");
  return sticker(sock,message,m.buffer);
});
reg("del","Delete a replied message (WhatsApp permissions apply)",async({sock,message})=>{
  const q=quoted(message);
  if(!q?.key?.id) throw new Error("Reply to the message you want to delete.");
  return sendWithReply(sock,message,message.key.remoteJid,{delete:q.key});
});
reg("volaudio","Change the volume of replied audio/video",async({sock,message,args})=>{
  const m=await media(message);
  if(!["audioMessage","videoMessage"].includes(m.type)) throw new Error("Reply to audio/video. Usage: .volaudio 150");
  const n=Number(args[0]||150);
  if(!Number.isFinite(n)||n<10||n>300) throw new Error("Choose a volume from 10 to 300 percent.");
  const ext=m.type==="videoMessage"?"mp4":(extensions[m.mime]||"ogg");
  const out=await convert(m.buffer,ext,"mp3",["-vn","-filter:a","volume="+(n/100),"-codec:a","libmp3lame","-q:a","3"]);
  return sendWithReply(sock,message,message.key.remoteJid,{audio:out,mimetype:"audio/mpeg",fileName:"volume-adjusted.mp3"},{quoted:message});
});
reg("volvideo","Change the volume of a replied video",async({sock,message,args})=>{
  const m=await media(message);
  if(m.type!=="videoMessage") throw new Error("Reply to a video. Usage: .volvideo 150");
  const n=Number(args[0]||150);
  if(!Number.isFinite(n)||n<10||n>300) throw new Error("Choose a volume from 10 to 300 percent.");
  const out=await convert(m.buffer,"mp4","mp4",["-filter:a","volume="+(n/100),"-c:v","copy","-movflags","+faststart"]);
  return sendWithReply(sock,message,message.key.remoteJid,{video:out,mimetype:"video/mp4"},{quoted:message});
});
reg("removebg","Remove image background using remove.bg",async({sock,message})=>{
  const m=await media(message);
  if(m.type!=="imageMessage") throw new Error("Reply to an image.");
  const key=process.env.REMOVE_BG_API_KEY;
  if(!key) throw new Error("Set REMOVE_BG_API_KEY in Railway Variables to enable background removal.");
  const form=new FormData();
  form.append("image_file",new Blob([m.buffer]),"photo.png"); form.append("size","auto");
  const r=await fetch("https://api.remove.bg/v1.0/removebg",{method:"POST",headers:{"X-Api-Key":key},body:form,signal:AbortSignal.timeout(60000)});
  if(!r.ok) throw new Error("remove.bg error "+r.status+": "+(await r.text()).slice(0,200));
  return sendWithReply(sock,message,message.key.remoteJid,{image:Buffer.from(await r.arrayBuffer()),caption:"Background removed."},{quoted:message});
});
reg("ocr","Read text from an image (OCR provider to be configured)",async({message})=>{
  const m=await media(message);
  if(m.type!=="imageMessage") throw new Error("Reply to an image.");
  throw new Error("OCR provider is not configured yet. This command will be connected after choosing an OCR service.");
});
reg("sub","Add subtitles to a video",async({message})=>{
  const m=await media(message);
  if(m.type!=="videoMessage") throw new Error("Reply to a video.");
  throw new Error("Subtitle support is not enabled yet; SRT/VTT file handling will be added in the next media update.");
});
reg("subtitle","Add subtitles to a video",async({message})=>{
  const m=await media(message);
  if(m.type!=="videoMessage") throw new Error("Reply to a video.");
  throw new Error("Subtitle support is not enabled yet; SRT/VTT file handling will be added in the next media update.");
});
reg("couplepp","Generate matching couple profile pictures",async()=>{
  throw new Error("Couple profile picture generation needs an image-pair API. It is not connected yet.");
});
