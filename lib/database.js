import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { join } from "path";
import { AsyncLocalStorage } from "node:async_hooks";
import { config } from "../config.js";

const accountContext = new AsyncLocalStorage();
const SETTINGS_FILE = join(config.DATA_PATH, "settings.json");

const defaults = {
  mode: config.MODE,
  modeInitialized: true,
  prefix: config.PREFIX,
  botName: config.BOT_NAME,
  menuImage: process.env.MENU_IMAGE_URL || "",
  aliveImage: process.env.ALIVE_IMAGE_URL || "",
  commandNames: {},
  statusModeration: true,
  autoViewStatus: true,
  autoReactStatus: true,
  statusEmoji: "random",
  autoRead: false,
  autoTyping: false,
  autoRecording: false,
  autoReactMsg: false
};

function ensureStorage(path = config.DATA_PATH) {
  if (!existsSync(path)) mkdirSync(path, { recursive: true });
}
function readSettings(path, accountNumber = "") {
  ensureStorage(join(path, ".."));
  if (!existsSync(path)) {
    const initial = { ...defaults, ...(accountNumber ? { ownerNumber: accountNumber } : {}) };
    writeFileSync(path, JSON.stringify(initial, null, 2));
    return initial;
  }
  try {
    const stored = JSON.parse(readFileSync(path, "utf8"));
    const loaded = { ...defaults, ...(accountNumber ? { ownerNumber: accountNumber } : {}), ...stored };
    if (!stored.modeInitialized) {
      loaded.mode = config.MODE;
      loaded.modeInitialized = true;
      writeFileSync(path, JSON.stringify(loaded, null, 2));
    }
    return loaded;
  } catch {
    return { ...defaults, ...(accountNumber ? { ownerNumber: accountNumber } : {}) };
  }
}
export function withAccountContext(number, callback) {
  const accountNumber = String(number || "").replace(/\D/g, "");
  const file = join(config.DATA_PATH, "accounts", accountNumber, "settings.json");
  let values = accountContext.getStore()?.values;
  if (!values || accountContext.getStore()?.number !== accountNumber) {
    values = readSettings(file, accountNumber);
  }
  return accountContext.run({ number: accountNumber, file, values }, callback);
}
export function loadSettings() {
  const context = accountContext.getStore();
  return context ? context.values : readSettings(SETTINGS_FILE);
}
export function saveSettings(value) {
  const context = accountContext.getStore();
  const data = context && value === settings ? context.values : value;
  const file = context ? context.file : SETTINGS_FILE;
  ensureStorage(join(file, ".."));
  writeFileSync(file, JSON.stringify(data, null, 2));
}
export const settings = new Proxy({}, {
  get(_target, key) {
    const context = accountContext.getStore();
    const data = context ? context.values : legacySettings;
    return data[key];
  },
  set(_target, key, value) {
    const context = accountContext.getStore();
    const data = context ? context.values : legacySettings;
    data[key] = value;
    return true;
  },
  ownKeys() {
    const context = accountContext.getStore();
    return Reflect.ownKeys(context ? context.values : legacySettings);
  },
  getOwnPropertyDescriptor(_target, key) {
    const context = accountContext.getStore();
    const data = context ? context.values : legacySettings;
    if (Object.prototype.hasOwnProperty.call(data, key)) return { enumerable: true, configurable: true, value: data[key], writable: true };
  }
});
const legacySettings = readSettings(SETTINGS_FILE);
