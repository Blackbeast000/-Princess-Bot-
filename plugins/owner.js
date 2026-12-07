import { registerCommand, getCommands, renameCommand } from "../lib/command.js";
import { config } from "../config.js";
import { settings, saveSettings } from "../lib/database.js";
import { getSender, normalizeNumber } from "../lib/message.js";

const started=Date.now();
const reg=(name,description,handler,aliases=[])=>registerCommand({name,aliases,category:"owner",description,ownerOnly:true},handler);
const jidOf=(n)=>String(n||"").replace(/[^0-9]/g,"")+"@s.whatsapp.net";
const say=(sock,jid,text,quoted)=>sock.sendMessage(jid,{text:String(text??"")+"\n\n💒 𝑷𝒓𝒊𝒏𝒄𝒆𝒔𝒔 𝑩𝒐𝒕 — 𝑹𝒐𝒚𝒂𝒍 𝑬𝒎𝒑𝒊𝒓𝒆\n👑 𝑹𝒖𝒍𝒆 𝒘𝒊𝒕𝒉 𝒈𝒓𝒂𝒄𝒆, 𝒑𝒓𝒐𝒕𝒆𝒄𝒕 𝒘𝒊𝒕𝒉 𝒍𝒐𝒗𝒆. 🎀"},{quoted});
const store=(key,value)=>{settings[key]=value;saveSettings(settings);};
function quotedInfo(message){
 const m=message.message||{};
 const c=m.extendedTextMessage?.contextInfo||m.imageMessage?.contextInfo||m.videoMessage?.contextInfo||m.documentMessage?.contextInfo;
 return c?.quotedMessage?{key:{remoteJid:message.key.remoteJid,participant:c.participant,fromMe:false,id:c.stanzaId},message:c.quotedMessage}:null;
}
function formatTime(ms){
 const s=Math.floor(ms/1000),d=Math.floor(s/86400),h=Math.floor(s%86400/3600),m=Math.floor(s%3600/60),sec=s%60;
 return [d+"d",h+"h",m+"m",sec+"s"].join(" ");
}
reg("owner","Show the royal owner contact",async({sock,message})=>say(sock,message.key.remoteJid,"Your royal contact is right here 🤭💗\n\n╭━━〔 👑 ᴏᴡɴᴇʀ 〕━━╮\n│ 💌 Contact the owner below.\n│ wa.me/"+String(config.OWNER_NUMBER||"").replace(/[^0-9]/g,"")+"\n╰━━━━━━━━━━━━━━━━━━╯",message));
reg("profile","Show the Princess Bot profile",async({sock,message})=>say(sock,message.key.remoteJid,"A little royal profile for you 🎀\n\n╭━━〔 💒 ᴘʀᴏғɪʟᴇ 〕━━╮\n│ 👒 Here's the profile.\n│ 💗 Name : "+(settings.botName||config.BOT_NAME||"Princess Bot")+"\n╰━━━━━━━━━━━━━━━━━━╯",message));
reg("support","Show support contact",async({sock,message})=>say(sock,message.key.remoteJid,"Need a little assistance, sweetheart? 💗\n\n╭━━〔 💌 sᴜᴘᴘᴏʀᴛ 〕━━╮\n│ 🦋 Support information is ready.\n│ wa.me/"+String(config.OWNER_NUMBER||"").replace(/[^0-9]/g,"")+"\n╰━━━━━━━━━━━━━━━━━━╯",message));
reg("ping","Check bot response speed",async({sock,message})=>{const sentAt=Number(message.messageTimestamp||0)*1000;const ms=sentAt?Math.max(0,Date.now()-sentAt):0;return say(sock,message.key.remoteJid,"Did you blink? Princess already replied 🤭\n\n╭━━〔 ⚡ ᴘɪɴɢ 〕━━╮\n│ 💌 Speed : "+ms+" ms\n│ 🎀 Status : Excellent\n╰━━━━━━━━━━╯",message);});
reg("runtime","Show bot uptime",async({sock,message})=>say(sock,message.key.remoteJid,"Still awake, still running 💒\n\n╭━━〔 ⏳ ᴜᴘᴛɪᴍᴇ 〕━━╮\n│ 💌 Runtime : "+formatTime(Date.now()-started)+"\n│ 🧺 Status : Active\n╰━━━━━━━━━━━━━━━━━━╯",message));
reg("feedback","Send feedback to the owner",async({sock,message,args})=>{
 const body=args.join(" ").trim(); if(!body) throw new Error("Usage: .feedback your message");
 await sock.sendMessage(jidOf(config.OWNER_NUMBER),{text:"📩 BOT FEEDBACK\nFrom: "+message.key.remoteJid+"\n\n"+body});
 return say(sock,message.key.remoteJid,"Your thoughts have reached the royal desk 🥹💌\n\n╭━━〔 🎀 ғᴇᴇᴅʙᴀᴄᴋ 〕━━╮\n│ 💗 Message received.\n│ 🧺 Status : Submitted\n╰━━━━━━━━━━━━━━━━━━━━╯",message);
});
reg("command","Rename any bot command; the old name stops working",async({sock,message,args})=>{
 const oldName=String(args[0]||"").replace(/^\./,"").trim().toLowerCase();
 const newName=String(args[1]||"").replace(/^\./,"").trim().toLowerCase();
 if(!oldName||!newName) throw new Error("Usage: .command oldname newname\nExample: .command alive Hey");
 const result=renameCommand(oldName,newName);
 return say(sock,message.key.remoteJid,"👑 COMMAND RENAMED\n\n✅ Old command: ."+result.oldName+" (disabled)\n✨ New command: ."+result.newName+"\n\nThe new name is saved permanently, including after Railway restarts.",message);
});
reg("setalive","Change the alive message",async({sock,message,args})=>{const v=args.join(" ").trim();if(!v)throw new Error("Usage: .setalive your message");store("aliveText",v);return say(sock,message.key.remoteJid,"A new royal greeting has been saved 🤭💗\n\n╭━━〔 🎀 ᴀʟɪᴠᴇ ᴜᴘᴅᴀᴛᴇᴅ 🎀 〕━━╮\n│ 💌 New message : "+v+"\n│ 🧺 Status : Saved\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯",message);});

reg("setaliveimage","Set the image displayed by .alive",async({sock,message,args})=>{
 const input=args.join(" ").trim();
 if(!input) throw new Error("Usage: .setaliveimage https://ibb.co/your-image");
 let imageUrl;
 try {
  const parsed=new URL(input);
  if(!["http:","https:"].includes(parsed.protocol)) throw new Error("Only HTTP and HTTPS links are supported.");
  if(parsed.hostname==="ibb.co"||parsed.hostname.endsWith(".ibb.co")){
   const page=await fetch(parsed.href,{headers:{"user-agent":"Mozilla/5.0 PrinceBot/3.0"},signal:AbortSignal.timeout(15000)});
   if(!page.ok) throw new Error("ImgBB page could not be opened (HTTP "+page.status+").");
   const html=await page.text();
   const match=html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)||html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
   if(!match?.[1]) throw new Error("Could not find a public direct image on that ImgBB page.");
   imageUrl=new URL(match[1].replace(/&amp;/g,"&"),parsed.href).href;
  } else imageUrl=parsed.href;
  const check=await fetch(imageUrl,{headers:{range:"bytes=0-0","user-agent":"Mozilla/5.0 PrinceBot/3.0"},signal:AbortSignal.timeout(15000)});
  const type=check.headers.get("content-type")||"";
  if(!check.ok||!type.toLowerCase().startsWith("image/")) throw new Error("The link does not return an image file.");
 } catch(error){throw new Error("Couldn't set alive image: "+(error?.message||"Check the link."));}
 store("aliveImage",imageUrl);
 return say(sock,message.key.remoteJid,"✅ Alive image saved! It will appear whenever you use .alive.",message);
});
reg("delaliveimage","Remove the image displayed by .alive",async({sock,message})=>{
 store("aliveImage","");
 return say(sock,message.key.remoteJid,"🗑️ Alive image removed. .alive will now send text only.",message);
});
reg("setsudo","Add a sudo user",async({sock,message,args})=>{
 const c=message.message?.extendedTextMessage?.contextInfo; const num=normalizeNumber(c?.mentionedJid?.[0]||args[0]||"");
 if(!num)throw new Error("Mention a user or provide a phone number.");
 const list=settings.sudo||[]; if(!list.includes(num))list.push(num);store("sudo",list);return say(sock,message.key.remoteJid,"A new royal assistant has arrived 👑\n\n╭━━〔 💒 sᴜᴅᴏ ᴀᴅᴅᴇᴅ 💒 〕━━╮\n│ 💌 User : @"+num+"\n│ 🎀 Access : Granted\n╰━━━━━━━━━━━━━━━━━━╯",message);
});
reg("delsudo","Remove a sudo user",async({sock,message,args})=>{
 const c=message.message?.extendedTextMessage?.contextInfo;const num=normalizeNumber(c?.mentionedJid?.[0]||args[0]||"");if(!num)throw new Error("Mention or provide a sudo number.");
 store("sudo",(settings.sudo||[]).filter(x=>x!==num));return say(sock,message.key.remoteJid,"Royal assistant access withdrawn 💌\n\n╭━━〔 🎀 sᴜᴅᴏ ʀᴇᴍᴏᴠᴇᴅ 🎀 〕━━╮\n│ 👒 User : @"+num+"\n│ 🧺 Access : Revoked\n╰━━━━━━━━━━━━━━━━━━━━╯",message);
});
reg("listsudo","List sudo users",async({sock,message})=>{const list=settings.sudo||[];return say(sock,message.key.remoteJid,"Here is the royal assistant list 🤭\n\n╭━━〔 👑 sᴜᴅᴏ ʟɪsᴛ 👑 〕━━╮\n│ 💌 Total : "+list.length+"\n│ 🎀 Members : "+(list.map(n=>"@"+n).join(", ")||"None")+"\n╰━━━━━━━━━━━━━━━━━━╯",message);});
reg("listblocked","List blocked contacts",async({sock,message})=>{
 const rows=await sock.fetchBlocklist();return say(sock,message.key.remoteJid,"Your blocked contacts are ready 💌\n\n╭━━〔 🚫 ʙʟᴏᴄᴋᴇᴅ ʟɪsᴛ 〕━━╮\n│ 🎀 Total : "+(rows||[]).length+"\n│ 💌 Contacts : "+((rows||[]).join(", ")||"None")+"\n╰━━━━━━━━━━━━━━━━━━╯",message);
});
reg("setpp","Set bot profile picture from replied image",async({sock,message})=>{
 const q=quotedInfo(message);const m=q?.message||message.message;const img=m.imageMessage;
 if(!img)throw new Error("Reply to an image with .setpp.");
 const {downloadMediaMessage}=await import("@whiskeysockets/baileys");
 const target=q||message;const buffer=await downloadMediaMessage(target,"buffer",{},{logger:{info(){},error(){},warn(){},debug(){},trace(){},child(){return this;}}});
 await sock.updateProfilePicture(sock.user.id,buffer);return say(sock,message.key.remoteJid,"A new royal picture has been selected 💒\n\n╭━━〔 🎀 ᴘʀᴏғɪʟᴇ ᴜᴘᴅᴀᴛᴇᴅ 〕━━╮\n│ 💌 Picture : Changed\n│ 🧺 Status : Saved\n╰━━━━━━━━━━━━━━━━━━━━╯",message);
});
reg("delpp","Remove bot profile picture",async({sock,message})=>{await sock.removeProfilePicture(sock.user.id);return say(sock,message.key.remoteJid,"The old profile picture is gone 🤭\n\n╭━━〔 💒 ᴘɪᴄᴛᴜʀᴇ ʀᴇᴍᴏᴠᴇᴅ 〕━━╮\n│ 🧺 Status : Removed\n╰━━━━━━━━━━━━━━━━━━╯",message);});
reg("setppname","Change bot WhatsApp display name",async({sock,message,args})=>{const n=args.join(" ").trim();if(!n)throw new Error("Usage: .setppname Princess 🥀");await sock.updateProfileName(n);return say(sock,message.key.remoteJid,"A fresh identity has been chosen 🎀\n\n╭━━〔 💗 ɴᴀᴍᴇ ᴜᴘᴅᴀᴛᴇᴅ 〕━━╮\n│ 👒 New name : "+n+"\n│ 🧺 Status : Saved\n╰━━━━━━━━━━━━━━━━━━╯",message);});
reg("getpp","Get profile picture URL for this chat/user",async({sock,message})=>{const jid=message.message?.extendedTextMessage?.contextInfo?.participant||message.key.remoteJid;const url=await sock.profilePictureUrl(jid,"image").catch(()=>null);if(!url)throw new Error("No profile picture is available.");return sock.sendMessage(message.key.remoteJid,{image:{url},caption:"Here is the profile picture you requested 🤭\n\n╭━━〔 💒 ᴘʀᴏғɪʟᴇ ᴘɪᴄᴛᴜʀᴇ 〕━━╮\n│ 🎀 Picture retrieved successfully.\n╰━━━━━━━━━━━━━━━━━━╯\n\n💒 𝑷𝒓𝒊𝒏𝒄𝒆𝒔𝒔 𝑩𝒐𝒕 — 𝑹𝒐𝒚𝒂𝒍 𝑬𝒎𝒑𝒊𝒓𝒆\n👑 𝑹𝒖𝒍𝒆 𝒘𝒊𝒕𝒉 𝒈𝒓𝒂𝒄𝒆, 𝒑𝒓𝒐𝒕𝒆𝒄𝒕 𝒘𝒊𝒕𝒉 𝒍𝒐𝒗𝒆. 🎀"},{quoted:message});});
reg("getname","Show the sender's WhatsApp name",async({sock,message})=>{const name=message.pushName||"Name not available";return say(sock,message.key.remoteJid,"Here's the current profile name 💗\n\n╭━━〔 👒 ᴘʀᴏғɪʟᴇ ɴᴀᴍᴇ 〕━━╮\n│ 💌 Name : "+name+"\n╰━━━━━━━━━━━━━━━━━━╯",message);});
reg("pinchat","Pin this chat",async({sock,message})=>{await sock.chatModify({pin:true},message.key.remoteJid);return say(sock,message.key.remoteJid,"This conversation has been pinned 📌\n\n╭━━〔 🎀 ᴄʜᴀᴛ ᴘɪɴɴᴇᴅ 〕━━╮\n│ 💌 Status : Pinned\n╰━━━━━━━━━━━━━━━━━━╯",message);});
reg("unpinchat","Unpin this chat",async({sock,message})=>{await sock.chatModify({pin:false},message.key.remoteJid);return say(sock,message.key.remoteJid,"The conversation has been unpinned 💌\n\n╭━━〔 🦋 ᴄʜᴀᴛ ᴜɴᴘɪɴɴᴇᴅ 〕━━╮\n│ 🧺 Status : Unpinned\n╰━━━━━━━━━━━━━━━━━━╯",message);});
reg("join","Join a WhatsApp group invite link",async({sock,message,text})=>{const code=String(text||"").match(/chat\.whatsapp\.com\/([A-Za-z0-9]+)/)?.[1];if(!code)throw new Error("Usage: .join https://chat.whatsapp.com/INVITECODE");const result=await sock.groupAcceptInvite(code);return say(sock,message.key.remoteJid,"A new royal garden awaits 🤭💒\n\n╭━━〔 🎀 ɢʀᴏᴜᴘ ᴊᴏɪɴᴇᴅ 〕━━╮\n│ 💌 Status : Successfully joined\n╰━━━━━━━━━━━━━━━━━━╯",message);});
reg("joinch","Join a WhatsApp channel invite link",async({sock,message,text})=>{const code=String(text||"").match(/(?:whatsapp\.com\/channel\/|wa\.me\/channel\/)([A-Za-z0-9]+)/)?.[1];if(!code)throw new Error("Usage: .joinch channel invite link");if(!sock.newsletterAcceptInvite)throw new Error("This Baileys version does not expose channel invite joining.");const result=await sock.newsletterAcceptInvite(code);return say(sock,message.key.remoteJid,"Princess has entered the channel 💗\n\n╭━━〔 🦋 ᴄʜᴀɴɴᴇʟ ᴊᴏɪɴᴇᴅ 〕━━╮\n│ 💌 Status : Successfully joined\n╰━━━━━━━━━━━━━━━━━━╯",message);});
reg("leave","Leave the current group",async({sock,message,isGroup})=>{if(!isGroup)throw new Error("Use .leave inside a group.");await sock.groupLeave(message.key.remoteJid);return say(sock,message.key.remoteJid,"Princess is leaving this little space 💌\n\n╭━━〔 🥲 ɢʀᴏᴜᴘ ʟᴇғᴛ 〕━━╮\n│ 🧺 Status : Successfully left\n╰━━━━━━━━━━━━━━━━━━╯",message);});
reg("broadcast2","Send text to a specific number",async({sock,message,args,text})=>{
 const n=normalizeNumber(args[0]||"");const body=args.slice(1).join(" ").trim();if(!n||!body)throw new Error("Usage: .broadcast2 234XXXXXXXXX message");
 await sock.sendMessage(jidOf(n),{text:body});return say(sock,message.key.remoteJid,"The second royal announcement is on its way 💒\n\n╭━━〔 💌 ʙʀᴏᴀᴅᴄᴀsᴛ ʀᴇᴘᴏʀᴛ 〕━━╮\n│ 🎀 Sent : 1\n│ 🥲 Failed : 0\n│ 🧺 Total : 1\n╰━━━━━━━━━━━━━━━━━━╯",message);
});
reg("save","Save replied media to the bot's own chat",async({sock,message})=>{
 const q=quotedInfo(message);if(!q)throw new Error("Reply to a media/message with .save.");
 await sock.sendMessage(sock.user.id,q.message);return say(sock,message.key.remoteJid,"Your requested media has been saved 💗\n\n╭━━〔 💾 ᴍᴇᴅɪᴀ sᴀᴠᴇᴅ 〕━━╮\n│ 💌 Status : Successful\n╰━━━━━━━━━━━━━━━━━━━━━━╯",message);
});
reg("sendgclink","Send current group invite link to a number",async({sock,message,args,isGroup})=>{
 if(!isGroup)throw new Error("Use this command in a group.");
 const n=normalizeNumber(args[0]||"");if(!n)throw new Error("Usage: .sendgclink 234XXXXXXXXX");
 const code=await sock.groupInviteCode(message.key.remoteJid);await sock.sendMessage(jidOf(n),{text:"Group invite: https://chat.whatsapp.com/"+code});
 return say(sock,message.key.remoteJid,"The group invitation has been delivered 💌\n\n╭━━〔 💒 ɢʀᴏᴜᴘ ʟɪɴᴋ sᴇɴᴛ 〕━━╮\n│ 🎀 Status : Delivered\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯",message);
});
reg("reactch","React to a replied message with an emoji",async({sock,message,args})=>{
 const q=quotedInfo(message);const emoji=args[0];if(!q||!emoji)throw new Error("Reply to a message with .reactch ❤️");
 return sock.sendMessage(message.key.remoteJid,{react:{text:emoji,key:q.key}});
});
reg("idch","Show current chat/channel ID",async({sock,message})=>say(sock,message.key.remoteJid,"Here is the channel identification 💒\n\n╭━━〔 💌 ᴄʜᴀɴɴᴇʟ ɪᴅ 〕━━╮\n│ 🎀 ID : "+message.key.remoteJid+"\n╰━━━━━━━━━━━━━━━━━━━━━━╯",message));
reg("checkidch","Check a WhatsApp channel invite/link",async({sock,message,args})=>{
 const id=args.join(" ").trim();if(!id)throw new Error("Usage: .checkidch channel ID or invite link");
 if(!sock.newsletterMetadata)throw new Error("Channel metadata lookup is unavailable in this Baileys version.");
 const code=id.match(/([A-Za-z0-9_-]{15,})/)?.[1]||id;const data=await sock.newsletterMetadata("invite",code);return say(sock,message.key.remoteJid,"Checking the channel records 🔎\n\n╭━━〔 🦋 ᴄʜᴀɴɴᴇʟ ᴄʜᴇᴄᴋ 〕━━╮\n│ 💌 ID : "+id+"\n│ 🎀 Result : "+(data?.name||data?.id||"Channel found")+"\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯",message);
});
for(const [name,key,desc] of [["autoviewstatus","autoViewStatus","Toggle automatic status viewing"],["alwaysonline","alwaysOnline","Toggle always-online presence"],["autoreact","autoReactMsg","Toggle automatic message reactions"],["anticall","antiCall","Toggle incoming-call rejection"]]){
 if (!getCommands().some(command => command.name === name)) reg(name,desc,async({sock,message,args})=>{
  const v=String(args[0]||"").toLowerCase();if(!["on","off"].includes(v))throw new Error("Usage: ."+name+" on/off");
  store(key,v==="on");if(name==="alwaysonline")await sock.sendPresenceUpdate(v==="on"?"available":"unavailable").catch(()=>{});return say(sock,message.key.remoteJid,({autoviewstatus:"Status viewing preference updated 🦋",alwaysonline:"Online presence has been updated 🤭",autoreact:"Automatic reactions have been updated 🎀",anticall:"Call protection settings updated 💌"}[name]+"\n\n╭━━〔 "+({autoviewstatus:"💒 ᴀᴜᴛᴏ ᴠɪᴇᴡ sᴛᴀᴛᴜs",alwaysonline:"💗 ᴀʟᴡᴀʏs ᴏɴʟɪɴᴇ",autoreact:"🦋 ᴀᴜᴛᴏ ʀᴇᴀᴄᴛ",anticall:"🚫 ᴀɴᴛɪᴄᴀʟʟ"}[name])+" 〕━━╮\n│ 💌 Status : "+v.toUpperCase()+"\n╰━━━━━━━━━━━━━━━━━━━━━━╯"),message);
 });
}
reg("listgc","List groups the bot belongs to",async({sock,message})=>{
 const groups=await sock.groupFetchAllParticipating();const rows=Object.values(groups);return say(sock,message.key.remoteJid,"Here are the groups in the royal archive 💒\n\n╭━━〔 🏩 ɢʀᴏᴜᴘ ᴀʀᴄʜɪᴠᴇ 〕━━╮\n│ 💌 Total groups : "+rows.length+"\n│ 🎀 Groups : "+rows.map((g,i)=>(i+1)+". "+g.subject).join(" | ")+"\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯",message);
});
reg("totalcmd","Count registered commands",async({sock,message})=>say(sock,message.key.remoteJid,"The command archive is ready 🤭\n\n╭━━〔 🎀 ᴄᴏᴍᴍᴀɴᴅ sᴛᴀᴛs 〕━━╮\n│ 💌 Total commands : "+getCommands().length+"\n╰━━━━━━━━━━━━━━━━━━╯",message));
reg("totalmembers","Count all members across bot groups",async({sock,message})=>{
 const groups=await sock.groupFetchAllParticipating();const total=Object.values(groups).reduce((n,g)=>n+(g.participants?.length||0),0);return say(sock,message.key.remoteJid,"Look how big the royal family has grown 💗\n\n╭━━〔 💒 ᴛᴏᴛᴀʟ ᴍᴇᴍʙᴇʀs 〕━━╮\n│ 🎀 Members : "+total+"\n╰━━━━━━━━━━━━━━━━━━╯",message);
});
reg("membercount","Count members in current group",async({sock,message,isGroup,groupMetadata})=>{
 if(!isGroup)throw new Error("Use .membercount inside a group.");const meta=groupMetadata||await sock.groupMetadata(message.key.remoteJid);return say(sock,message.key.remoteJid,"Here is the member count 💌\n\n╭━━〔 👒 ᴍᴇᴍʙᴇʀ ᴄᴏᴜɴᴛ 〕━━╮\n│ 🏩 Group : "+meta.subject+"\n│ 💗 Members : "+meta.participants.length+"\n╰━━━━━━━━━━━━━━━━━━╯"",message);
});
reg("mblock","Block a number from messaging the bot",async({sock,message,args})=>{
 const n=normalizeNumber(args[0]||message.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]||"");
 if(!n)throw new Error("Usage: .mblock 234XXXXXXXXX");
 await sock.updateBlockStatus(jidOf(n),"block");
 return say(sock,message.key.remoteJid,"The contact has been added to the block list 🤭\n\n╭━━〔 🚫 ᴍᴀss ʙʟᴏᴄᴋ 〕━━╮\n│ 💌 Number : "+n+"\n│ 🧺 Status : Blocked\n╰━━━━━━━━━━━━━━━━━━━━━━╯",message);
});
reg("mbsearch","Search the bot's known group member list",async({sock,message,args})=>{
 const q=args.join(" ").trim().toLowerCase();if(!q)throw new Error("Usage: .mbsearch name or number");
 const groups=await sock.groupFetchAllParticipating();const hits=[];
 for(const g of Object.values(groups))for(const p of g.participants||[]){const n=normalizeNumber(p.id);if(n.includes(q)||String(p.notify||"").toLowerCase().includes(q))hits.push(g.subject+": "+(p.notify||n)+" ("+n+")");}
 return say(sock,message.key.remoteJid,"Searching the royal block records 💗\n\n╭━━〔 🔎 ʙʟᴏᴄᴋ sᴇᴀʀᴄʜ 〕━━╮\n│ 💌 Search : "+q+"\n│ 🎀 Result : "+(hits.slice(0,50).join(" | ")||"No matching contact found")+"\n╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯",message);
});
