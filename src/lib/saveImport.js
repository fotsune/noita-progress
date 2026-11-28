// Reading what a Noita save already unlocked.
//
// Two kinds of files tell us that:
//   * stats/_stats.salakieli - AES-128-CTR encrypted XML with one counter per
//     thing that happened: a spell was cast, an enemy was killed.
//   * save00/persistent/flags/* - empty marker files, one per unlocked spell
//     (action_*), picked perk (perk_picked_*) and beaten boss.
// The key and the IV are longer strings in the game binary, which truncates them
// to 16 bytes; the wiki lists them for the stats file.

export const STATS_KEY = "SecretsOfTheAllS";
export const STATS_IV = "ThreeEyesAreWatc";

const SPELL_PREFIX = "action_";
const PERK_PREFIX = "perk_picked_";
const STATS_MARKER = "<GameStats";

// Decrypt one .salakieli file; anything that is not the stats file comes back as garbage.
async function decrypt(buffer) {
  const source = typeof window !== "undefined" ? window.crypto : crypto;
  const subtle = source && source.subtle;
  if (!subtle) {
    throw new Error("WebCrypto is missing; it needs https or localhost");
  }

  const encoder = new TextEncoder();
  const key = await subtle.importKey(
    "raw",
    encoder.encode(STATS_KEY),
    "AES-CTR",
    false,
    ["decrypt"]
  );
  const plain = await subtle.decrypt(
    { name: "AES-CTR", counter: encoder.encode(STATS_IV), length: 128 },
    key,
    buffer
  );

  return new TextDecoder().decode(plain);
}

async function readStats(buffer) {
  try {
    const text = await decrypt(buffer);
    return text.includes(STATS_MARKER) ? text : null;
  } catch (error) {
    // Wrong key (another .salakieli file) or no WebCrypto at all.
    return null;
  }
}

// "<E key="action_bomb" value="84">": a counter only exists once the spell was cast.
export function parseStats(xml) {
  const counters = { spells: [], enemies: [] };
  const entry = /<E key="([^"]*)" value="(\d+)"/g;

  let match = entry.exec(xml);
  while (match) {
    if (Number(match[2]) > 0) {
      if (match[1].startsWith(SPELL_PREFIX)) {
        counters.spells.push(match[1].slice(SPELL_PREFIX.length));
      } else {
        counters.enemies.push(match[1]);
      }
    }
    match = entry.exec(xml);
  }

  return counters;
}

// A marker file is named after what it unlocked, which is our own id in lower case.
export function classifyFlag(name) {
  if (name.startsWith(PERK_PREFIX)) {
    return { category: "perks", key: name.slice(PERK_PREFIX.length) };
  }
  if (name.startsWith(SPELL_PREFIX)) {
    return { category: "spells", key: name.slice(SPELL_PREFIX.length) };
  }
  return { category: "enemies", key: name };
}

function baseName(path) {
  return path.split(/[\\/]/).pop();
}

// Turn the names and counters of a save into the ids this site knows about.
export async function readSaveFiles(files, known) {
  const found = { perks: new Set(), spells: new Set(), enemies: new Set() };

  const add = (category, key) => {
    const id = known[category].get(key.toLowerCase());
    if (id) {
      found[category].add(id);
    }
  };

  for (const file of files) {
    const name = baseName(file.name || "");
    const stats = name.endsWith(".salakieli")
      ? await readStats(await file.arrayBuffer())
      : null;

    if (stats) {
      const counters = parseStats(stats);
      counters.spells.forEach((key) => add("spells", key));
      counters.enemies.forEach((key) => add("enemies", key));
    } else {
      const { category, key } = classifyFlag(name);
      add(category, key);
    }
  }

  return {
    perks: [...found.perks],
    spells: [...found.spells],
    enemies: [...found.enemies],
  };
}

// The ids the site has, keyed the way a save spells them.
export function knownIds(icons) {
  const map = (items, toKey) =>
    new Map(items.map((item) => [toKey(item.id), item.id]));

  return {
    perks: map(icons.perks, (id) => id.toLowerCase()),
    spells: map(icons.spells, (id) => id.toLowerCase()),
    enemies: map(icons.enemies, (id) => id),
  };
}
