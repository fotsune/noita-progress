// Persisted user settings: which entries are collected, the two display toggles,
// and what the last imported save said (counters and totals).
// Everything lives under a single localStorage key so it can be reset in one step.

export const STORAGE_KEY = "noita-progress:settings";

// The collections the app tracks progress for, in the same words the tables use.
export const COLLECTION_KEYS = ["perks", "spells", "enemies"];

// The collections a save file counts as well as unlocks, e.g. how often a spell was cast.
export const COUNTER_KEYS = ["spells", "enemies"];

function emptyCollections() {
  return COLLECTION_KEYS.reduce((acc, key) => ({ ...acc, [key]: [] }), {});
}

function emptyCounters() {
  return COUNTER_KEYS.reduce((acc, key) => ({ ...acc, [key]: {} }), {});
}

export const DEFAULT_SETTINGS = {
  // When enabled, clicking an entry marks it as collected instead of opening the wiki.
  selectMode: false,
  // When disabled, entries that are not collected yet are hidden behind a dark tile.
  spoilers: false,
  // Ids of the collected entries, one list per collection.
  collected: emptyCollections(),
  // How often a save file says a spell was cast or an enemy was killed.
  counts: emptyCounters(),
  // The totals of the imported stats file, or null until one is imported.
  stats: null,
};

// Keep only the string ids of an unknown value.
function idList(value) {
  return Array.isArray(value)
    ? value.filter((id) => typeof id === "string")
    : [];
}

// Keep only the positive whole numbers of an unknown counters object.
function counterMap(value) {
  if (!value || typeof value !== "object") {
    return {};
  }

  return Object.entries(value).reduce((acc, [id, count]) => {
    if (typeof count === "number" && count > 0) {
      acc[id] = Math.floor(count);
    }
    return acc;
  }, {});
}

function countersOf(raw) {
  const stored = raw && typeof raw === "object" ? raw : {};
  return COUNTER_KEYS.reduce(
    (acc, key) => ({ ...acc, [key]: counterMap(stored[key]) }),
    {}
  );
}

// The totals of a stats file, read back from localStorage as they were merged in.
function statsOf(value) {
  if (!value || typeof value !== "object") {
    return null;
  }

  const number = (field) => (Number.isFinite(field) ? field : 0);
  const best = value.best && typeof value.best === "object" ? value.best : {};

  return {
    wins: number(value.wins),
    deaths: number(value.deaths),
    streak: number(value.streak),
    playtime: typeof value.playtime === "string" ? value.playtime : "",
    hp: number(value.hp),
    gold: number(value.gold),
    kills: number(value.kills),
    items: number(value.items),
    places: number(value.places),
    heartContainers: number(value.heartContainers),
    best: {
      playtime: typeof best.playtime === "string" ? best.playtime : "",
      hp: number(best.hp),
      gold: number(best.gold),
      kills: number(best.kills),
      streak: number(best.streak),
    },
  };
}

// Strip anything that is not a known setting, so stale or hand-edited data cannot break the app.
function normalize(raw) {
  if (!raw || typeof raw !== "object") {
    return {
      ...DEFAULT_SETTINGS,
      collected: emptyCollections(),
      counts: emptyCounters(),
    };
  }

  const stored =
    raw.collected && typeof raw.collected === "object" ? raw.collected : {};
  const collected = COLLECTION_KEYS.reduce(
    (acc, key) => ({ ...acc, [key]: idList(stored[key]) }),
    {}
  );

  // Older builds kept a flat list of perks; keep that progress when it is the only source.
  if (collected.perks.length === 0) {
    collected.perks = idList(raw.collectedPerks);
  }

  return {
    selectMode: Boolean(raw.selectMode),
    spoilers: Boolean(raw.spoilers),
    collected,
    counts: countersOf(raw.counts),
    stats: statsOf(raw.stats),
  };
}

export function loadSettings() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return normalize(stored ? JSON.parse(stored) : null);
  } catch (error) {
    // Private mode or a corrupted value: fall back to the defaults instead of failing to render.
    console.warn("Could not read settings from localStorage", error);
    return normalize(null);
  }
}

export function saveSettings(settings) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalize(settings)));
  } catch (error) {
    console.warn("Could not write settings to localStorage", error);
  }
}

// Return a new settings object with one entry flipped in or out of its collection.
export function toggleCollected(settings, category, id) {
  if (!COLLECTION_KEYS.includes(category)) {
    return settings;
  }

  const ids = new Set(settings.collected[category] || []);
  if (ids.has(id)) {
    ids.delete(id);
  } else {
    ids.add(id);
  }

  return {
    ...settings,
    collected: { ...settings.collected, [category]: [...ids] },
  };
}

// Add every imported id to its collection, keeping what the user already marked,
// together with the counters and the totals the same save brought.
export function mergeSave(settings, found) {
  const collected = { ...settings.collected };
  COLLECTION_KEYS.forEach((key) => {
    const ids = new Set(collected[key] || []);
    (found[key] || []).forEach((id) => ids.add(id));
    collected[key] = [...ids];
  });

  const counts = { ...settings.counts };
  COUNTER_KEYS.forEach((key) => {
    const merged = { ...(counts[key] || {}) };
    Object.entries((found.counts && found.counts[key]) || {}).forEach(
      ([id, count]) => {
        merged[id] = Math.max(merged[id] || 0, count);
      }
    );
    counts[key] = merged;
  });

  return {
    ...settings,
    collected,
    counts,
    // The totals of a run are absolute, so the newest import is the right one.
    stats: found.totals || settings.stats,
  };
}

// Whether a save file left anything behind: totals, counters or unlocked entries.
export function hasProgress(settings) {
  const unlocked = COLLECTION_KEYS.some(
    (key) => (settings.collected[key] || []).length > 0
  );
  const counted = COUNTER_KEYS.some(
    (key) => Object.keys(settings.counts[key] || {}).length > 0
  );

  return Boolean(settings.stats) || unlocked || counted;
}

// Drop everything a save file brought, keeping only the two display toggles.
export function clearProgress(settings) {
  return {
    ...settings,
    collected: emptyCollections(),
    counts: emptyCounters(),
    stats: null,
  };
}
