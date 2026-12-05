const groupPresence = new Map();

export function trackGroupPresence(update) {
  if (!update?.id?.endsWith("@g.us")) return;
  const current = groupPresence.get(update.id) || new Map();
  for (const [jid, presence] of Object.entries(update.presences || {})) {
    current.set(jid, presence?.lastKnownPresence || presence?.presence || "unknown");
  }
  groupPresence.set(update.id, current);
}

export function getGroupPresence(groupJid) {
  return groupPresence.get(groupJid) || new Map();
}
