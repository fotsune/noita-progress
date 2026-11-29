// Reading what a Noita save already unlocked.
//
// Two kinds of files tell us that:
//   * stats/_stats.salakieli - AES-128-CTR encrypted XML with one counter per
//     thing that happened: a spell was cast, an enemy was killed.
//   * save00/persistent/flags/* - empty marker files, one per unlocked spell
//     (action_*), picked perk (perk_picked_*) and beaten boss.
// The stats file also carries the totals of every run - deaths, playtime,
// gold, kills - which is what the header of the page shows.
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

  // A browser hands back what File.arrayBuffer() returned, but WebCrypto in older
  // Node versions refuses a buffer that came from another realm (a test runner, an
  // iframe) and accepts a view of it, so pass one either way.
  const bytes = ArrayBuffer.isView(buffer)
    ? new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength)
    : new Uint8Array(buffer);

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
    bytes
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

// The attributes of one element of the stats file, e.g. everything <global> says.
function attributes(xml, name) {
  const element = new RegExp(`<${name}\\s([^>]*)>`).exec(xml);
  const found = {};
  if (!element) {
    return found;
  }

  const pair = /([\w.-]+)="([^"]*)"/g;
  let match = pair.exec(element[1]);
  while (match) {
    found[match[1]] = match[2];
    match = pair.exec(element[1]);
  }

  return found;
}

function number(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

// An ending counts as a win: the game keeps one flag per ending it was seen.
const ENDING = /^progress_ending/;

// "<E key="action_bomb" value="84">": a counter only exists once it was counted.
export function parseStats(xml) {
  const counters = { spells: [], enemies: [], totals: readTotals(xml) };
  const entry = /<E key="([^"]*)" value="(\d+)"/g;

  let match = entry.exec(xml);
  while (match) {
    const count = Number(match[2]);
    const key = match[1];
    if (count > 0) {
      if (key.startsWith(SPELL_PREFIX)) {
        counters.spells.push({ key: key.slice(SPELL_PREFIX.length), count });
      } else if (ENDING.test(key)) {
        counters.totals.wins += 1;
      } else {
        counters.enemies.push({ key, count });
      }
    }
    match = entry.exec(xml);
  }

  return counters;
}

// What the head of the stats file says about the player: the totals of every run
// and the record of the best one.
export function readTotals(xml) {
  const all = attributes(xml, "global");
  const best = attributes(xml, "highest");

  return {
    wins: 0,
    deaths: number(all.death_count),
    streak: number(all.streaks),
    playtime: all.playtime_str || "",
    hp: number(all.hp),
    gold: number(all.gold),
    kills: number(all.enemies_killed),
    items: number(all.items),
    places: number(all.places_visited),
    heartContainers: number(all.heart_containers),
    best: {
      playtime: best.playtime_str || "",
      hp: number(best.hp),
      gold: number(best.gold),
      kills: number(best.enemies_killed),
      streak: number(best.streaks),
    },
  };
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
  const counts = { spells: {}, enemies: {} };
  let totals = null;

  const add = (category, key, count) => {
    const id = known[category].get(key.toLowerCase());
    if (!id) {
      return;
    }

    found[category].add(id);
    if (count && category in counts) {
      // Two files can count the same thing; the higher number is the newer one.
      counts[category][id] = Math.max(counts[category][id] || 0, count);
    }
  };

  for (const file of files) {
    const name = baseName(file.name || "");
    const stats = name.endsWith(".salakieli")
      ? await readStats(await file.arrayBuffer())
      : null;

    if (stats) {
      const counters = parseStats(stats);
      counters.spells.forEach(({ key, count }) => add("spells", key, count));
      counters.enemies.forEach(({ key, count }) => add("enemies", key, count));
      totals = counters.totals;
    } else {
      const { category, key } = classifyFlag(name);
      add(category, key);
    }
  }

  return {
    perks: [...found.perks],
    spells: [...found.spells],
    enemies: [...found.enemies],
    counts,
    totals,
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
