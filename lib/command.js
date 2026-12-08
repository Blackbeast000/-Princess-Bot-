import {
  readdir
} from "fs/promises";

import {
  join
} from "path";

import {
  pathToFileURL
} from "url";

import {
  settings,
  saveSettings
} from "./database.js";


const commands = [];
const duplicateRegistrations = [];


export function registerCommand(
  options,
  handler
) {

  if (!options?.name) {

    throw new Error(
      "Command must have a name."
    );
  }

  if (
    typeof handler !==
    "function"
  ) {

    throw new Error(
      `Handler missing for ${options.name}`
    );
  }


  const command = {

    name:
      options.name
        .toLowerCase(),

    aliases:
      (
        options.aliases ||
        []
      ).map(
        alias =>
          alias.toLowerCase()
      ),

    category:
      options.category ||
      "general",

    description:
      options.description ||
      "No description",

    ownerOnly:
      Boolean(
        options.ownerOnly
      ),

    groupOnly:
      Boolean(
        options.groupOnly
      ),

    adminOnly:
      Boolean(
        options.adminOnly
      ),

    botAdminOnly:
      Boolean(
        options.botAdminOnly
      ),

    handler,
    handlers: [handler]
  };


  const existing =
    commands.find(
      cmd =>
        cmd.name ===
        command.name
    );


  if (existing) {
    duplicateRegistrations.push({ name: command.name, category: command.category, description: command.description, aliases: command.aliases });
    // Preserve every implementation instead of silently dropping later
    // registrations. The dispatcher invokes the shared command's handlers
    // in registration order, so repeated menu commands remain functional.
    existing.handlers.push(handler);
    const mergedAliases = new Set([
      ...existing.aliases,
      ...command.aliases,
      command.name
    ]);
    existing.aliases = [...mergedAliases].filter(alias => alias !== existing.name);
    // Keep one handler entry point for the existing dispatcher.
    existing.handler = async context => {
      const failures = [];
      for (const registeredHandler of existing.handlers) {
        try {
          await registeredHandler(context);
        } catch (error) {
          failures.push(error);
          console.error(`❌ Duplicate handler failed [${existing.name}]:`, error?.message || error);
        }
      }
      if (failures.length === existing.handlers.length) {
        throw failures[0];
      }
    };
    console.warn(
      `🔁 Duplicate command preserved: ${command.name} (${existing.handlers.length} handlers; aliases merged)`
    );
    return existing;
  }


  commands.push(command);

}


export function getEffectiveCommandName(command) {
  return String(settings.commandNames?.[command.name] || command.name).toLowerCase();
}


export function renameCommand(oldName, newName) {
  const oldKey = String(oldName || "").trim().replace(/^\./, "").toLowerCase();
  const nextName = String(newName || "").trim().replace(/^\./, "").toLowerCase();

  if (!oldKey) throw new Error("Enter the command's current name.");
  if (!/^[a-z0-9][a-z0-9_-]{0,31}$/.test(nextName)) {
    throw new Error("New command name must use 1-32 letters, numbers, _ or -.");
  }

  // Resolve the active name first. Only fall back to the original registered
  // name when no command currently owns the supplied active name.
  let target = commands.find(command => getEffectiveCommandName(command) === oldKey);
  if (!target) {
    target = commands.find(command => command.name === oldKey);
  }
  if (!target) {
    target = commands.find(command => command.aliases.includes(oldKey));
  }

  if (!target) {
    throw new Error("I couldn't find that command. Check .menu for its current name.");
  }
  if (target.name === "command") {
    throw new Error("The command-renaming command itself cannot be renamed.");
  }

  const collision = commands.find(command =>
    command !== target &&
    (getEffectiveCommandName(command) === nextName ||
     command.name === nextName ||
     command.aliases.includes(nextName))
  );
  if (collision || target.aliases.includes(nextName)) {
    throw new Error("That name is already used by a command or one of its aliases.");
  }

  settings.commandNames = settings.commandNames || {};
  if (nextName === target.name) {
    delete settings.commandNames[target.name];
  } else {
    settings.commandNames[target.name] = nextName;
  }
  saveSettings(settings);
  return { oldName: oldKey, newName: getEffectiveCommandName(target), commandName: target.name };
}


export function findCommand(name) {
  const search = String(name || "").toLowerCase();
  return commands.find(command => {
    const effectiveName = getEffectiveCommandName(command);
    if (effectiveName === search) return true;
    // Once renamed, the former primary name is deliberately disabled.
    if (effectiveName !== command.name && command.name === search) return false;
    return command.aliases.includes(search);
  });
}


export function getDuplicateRegistrations() {
  return duplicateRegistrations.map(item => ({ ...item, aliases: [...item.aliases] }));
}

export function getCommands() {
  return commands.map(command => ({
    ...command,
    name: getEffectiveCommandName(command),
    aliases: command.aliases.filter(alias =>
      !(getEffectiveCommandName(command) !== command.name && alias === command.name)
    )
  }));
}


async function loadDirectory(
  directory
) {

  let entries;

  try {

    entries = (await readdir(directory, { withFileTypes: true }))
      .sort((a, b) => a.name.localeCompare(b.name));

  } catch {

    return;
  }


  for (
    const entry of entries
  ) {

    const fullPath =
      join(
        directory,
        entry.name
      );


    if (
      entry.isDirectory()
    ) {

      await loadDirectory(
        fullPath
      );

      continue;
    }


    if (
      !entry.name
        .endsWith(".js")
    ) {

      continue;
    }


    try {

      const before = commands.length;
      await import(pathToFileURL(fullPath).href);
      console.log(`✅ Plugin loaded: ${entry.name} (+${commands.length - before} commands)`);

    } catch (error) {

      console.log(
        `❌ Plugin failed: ${entry.name}`
      );

      console.log(
        error?.message ||
        error
      );

    }

  }

}


export async function loadPlugins() {

  const pluginPath =
    join(
      process.cwd(),
      "plugins"
    );


  await loadDirectory(
    pluginPath
  );


  console.log(`🧩 ${commands.length} unique command handlers loaded`);
  if (duplicateRegistrations.length) {
    console.warn(`ℹ️ ${duplicateRegistrations.length} duplicate registrations were preserved as additional handlers:`);
    for (const item of duplicateRegistrations) console.warn(`⚠️ Duplicate .${item.name} [${item.category}] — ${item.description}`);
  }

}
