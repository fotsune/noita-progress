// Persisted user settings: which entries are collected and the two display toggles.
// Everything lives under a single localStorage key so it can be reset in one step.

export const STORAGE_KEY = "noita-progress:settings";

// The collections the app tracks progress for, in the same words the tables use.
export const COLLECTION_KEYS = ["perks", "spells", "enemies"];

function emptyCollections() {
  return COLLECTION_KEYS.reduce((acc, key) => ({ ...acc, [key]: [] }), {});
}

export const DEFAULT_SETTINGS = {
  // When enabled, clicking an entry marks it as collected instead of opening the wiki.
  selectMode: false,
  // When disabled, entries that are not collected yet are hidden behind a dark tile.
  spoilers: false,
  // Ids of the collected entries, one list per collection.
  collected: emptyCollections(),
};

// Keep only the string ids of an unknown value.
function idList(value) {
  return Array.isArray(value)
    ? value.filter((id) => typeof id === "string")
    : [];
}

// Strip anything that is not a known setting, so stale or hand-edited data cannot break the app.
function normalize(raw) {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_SETTINGS, collected: emptyCollections() };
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

// Add every imported id to its collection, keeping what the user already marked.
export function mergeCollected(settings, found) {
  const collected = { ...settings.collected };
  COLLECTION_KEYS.forEach((key) => {
    const ids = new Set(collected[key] || []);
    (found[key] || []).forEach((id) => ids.add(id));
    collected[key] = [...ids];
  });

  return { ...settings, collected };
}
