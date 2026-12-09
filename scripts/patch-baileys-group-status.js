import fs from "node:fs/promises";
import path from "node:path";

const root = path.resolve("node_modules/@whiskeysockets/baileys");
const marker = "BLACK_BEAST_GROUP_STATUS_RECEIVER_PATCH";

async function walk(dir) {
  const out = [];
  let entries;
  try { entries = await fs.readdir(dir, { withFileTypes: true }); }
  catch { return out; }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...await walk(full));
    else if (entry.isFile() && entry.name === "messages-recv.js") out.push(full);
  }
  return out;
}

const files = await walk(root);
if (!files.length) {
  throw new Error("Princess Bot Group Status patch: Baileys messages-recv.js was not found. Refusing to deploy without Group Status receive support.");
}

let patched = false;
for (const file of files) {
  let source = await fs.readFile(file, "utf8");
  if (source.includes(marker)) { patched = true; continue; }
  if (source.includes("CB:status")) {
    if (/CB:status[\s\S]{0,500}processNode\(['"]message['"]/.test(source)) {
      patched = true;
      continue;
    }
    // Current Baileys releases already register CB:status internally.
    // Do not fail npm install merely because the upstream handler differs
    // from the older patch pattern; keep deployment bootable.
    console.log("Baileys already contains a CB:status handler; leaving upstream implementation intact.");
    patched = true;
    continue;
  }
  const pattern = /ws\.on\(\s*['"]CB:message['"]\s*,\s*async\s*(?:\(\s*([A-Za-z_$][\w$]*)\s*\)|([A-Za-z_$][\w$]*))\s*=>\s*\{\s*await\s+processNode\(\s*['"]message['"]\s*,\s*(?:\1|\2)\s*,\s*['"]processing message['"]\s*,\s*handleMessage\s*\)\s*;?\s*\}\s*\)\s*;?/;
  const match = source.match(pattern);
  if (!match) continue;
  const nodeVar = match[1] || match[2];
  const handler =
    "\n  // " + marker + ": decrypt group-status stanzas through Baileys' normal message pipeline.\n" +
    "  ws.on('CB:status', async " + nodeVar + " => {\n" +
    "    try {\n" +
    "      if (isJidGroup(" + nodeVar + ".attrs.from) && getBinaryNodeChild(" + nodeVar + ", 'enc')) {\n" +
    "        await processNode('message', " + nodeVar + ", 'processing group status', handleMessage);\n" +
    "      } else {\n" +
    "        await sendMessageAck(" + nodeVar + ");\n" +
    "      }\n" +
    "    } catch (error) {\n" +
    "      onUnexpectedError(error, 'handling status stanza');\n" +
    "    }\n" +
    "  });\n";
  source = source.replace(match[0], match[0] + handler);
  await fs.writeFile(file, source, "utf8");
  patched = true;
  console.log("Patched Baileys Group Status receiver:", file);
}
if (!patched) {
  throw new Error("Princess Bot Group Status patch: could not find a supported Baileys CB:message receiver. Refusing to deploy with Group Status moderation silently disabled.");
}
