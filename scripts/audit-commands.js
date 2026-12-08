import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

const root = process.cwd();
const pluginRoot = join(root, "plugins");
const menuPath = join(pluginRoot, "menu.js");

async function filesUnder(dir) {
  const result = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) result.push(...await filesUnder(path));
    else if (entry.name.endsWith(".js")) result.push(path);
  }
  return result;
}

const menuSource = await readFile(menuPath, "utf8");
const menuCommands = new Set(
  [...menuSource.matchAll(/(?:^|\\s)\\.([a-z0-9][a-z0-9_-]*)/gim)].map(match => match[1].toLowerCase())
);
const registrations = new Map();
const pluginFiles = await filesUnder(pluginRoot);

for (const file of pluginFiles) {
  const source = await readFile(file, "utf8");
  for (const match of source.matchAll(/registerCommand\\s*\\(\\s*\\{[\\s\\S]*?\\bname\\s*:\\s*["'`]([a-z0-9_-]+)["'`][\\s\\S]*?\\}\\s*,/g)) {
    const name = match[1].toLowerCase();
    registrations.set(name, [...(registrations.get(name) || []), file.replace(root + "/", "")]);
  }
}

const registered = new Set(registrations.keys());
const missing = [...menuCommands].filter(name => !registered.has(name)).sort();
const duplicates = [...registrations.entries()].filter(([, owners]) => owners.length > 1);
const unlisted = [...registered].filter(name => !menuCommands.has(name)).sort();

console.log("\\nPRINCESS BOT COMMAND AUDIT");
console.log("==========================");
console.log(`Menu commands detected: ${menuCommands.size}`);
console.log(`Registered command names detected: ${registered.size}`);
console.log(`Menu commands without a direct registration: ${missing.length}`);
console.log(`Duplicate registrations: ${duplicates.length}`);
console.log(`Registered commands not listed in menu: ${unlisted.length}`);

if (missing.length) {
  console.log("\\nMISSING FROM PLUGINS:");
  for (const name of missing) console.log(`  .${name}`);
}
if (duplicates.length) {
  console.log("\\nDUPLICATE REGISTRATIONS (needs handler review):");
  for (const [name, owners] of duplicates) console.log(`  .${name}: ${owners.join(", ")}`);
}
if (unlisted.length) {
  console.log("\\nREGISTERED BUT NOT IN MENU:");
  for (const name of unlisted) console.log(`  .${name}`);
}

const report = {
  generatedAt: new Date().toISOString(),
  menuCount: menuCommands.size,
  registrationCount: registered.size,
  missing,
  duplicates: Object.fromEntries(duplicates),
  unlisted
};
await import("node:fs/promises").then(({ writeFile }) =>
  writeFile(join(root, "command-audit.json"), JSON.stringify(report, null, 2))
);
console.log("\\nSaved report: command-audit.json");
