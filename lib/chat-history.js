import { readFileSync, writeFileSync } from "fs";
import { join } from "path";
import { config } from "../config.js";
const FILE=join(config.DATA_PATH,"chat-history.json");
const MAX=30000;let cache;
function load(){if(cache)return cache;try{const v=JSON.parse(readFileSync(FILE,"utf8"));cache=Array.isArray(v)?v:[];}catch{cache=[];}return cache;}
function save(){const rows=load();if(rows.length>MAX)rows.splice(0,rows.length-MAX);writeFileSync(FILE,JSON.stringify(rows),{mode:0o600});}
export function recordChatMessage({jid,direction,timestamp,id,text=""}){if(!jid||!jid.endsWith("@s.whatsapp.net")||!["sent","received"].includes(direction)||!id)return false;const number=jid.split("@")[0].replace(/[^0-9]/g,"");if(number.length<7)return false;const rows=load();if(rows.some(x=>x.id===id&&x.number===number))return false;rows.push({id:String(id),number,direction,timestamp:Number(timestamp)||Date.now(),text:String(text).slice(0,2000)});save();return true;}
export function getChatHistory(){return load().slice();}
