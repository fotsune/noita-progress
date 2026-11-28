// Persisted user settings: which perks are collected and the two display toggles.
// Everything lives under a single localStorage key so it can be reset in one step.

export const STORAGE_KEY = "noita-progress:settings";

export const DEFAULT_SETTINGS = {
  // When enabled, clicking a perk marks it as collected instead of opening the wiki.
  selectMode: false,
  // When disabled, perks that are not collected yet are hidden behind a dark tile.
  spoilers: false,
  // Ids of the perks the user already collected.
  collectedPerks: [],
};

// Strip anything that is not a known setting, so stale or hand-edited data cannot break the app.
function normalize(raw) {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_SETTINGS };
  }

  const collectedPerks = Array.isArray(raw.collectedPerks)
    ? raw.collectedPerks.filter((id) => typeof id === "string")
    : [];

  return {
    selectMode: Boolean(raw.selectMode),
    spoilers: Boolean(raw.spoilers),
    collectedPerks,
  };
}

export function loadSettings() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return stored ? normalize(JSON.parse(stored)) : { ...DEFAULT_SETTINGS };
  } catch (error) {
    // Private mode or a corrupted value: fall back to the defaults instead of failing to render.
    console.warn("Could not read settings from localStorage", error);
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalize(settings)));
  } catch (error) {
    console.warn("Could not write settings to localStorage", error);
  }
}

// Return a new settings object with one perk flipped in or out of the collected list.
export function toggleCollectedPerk(settings, perkId) {
  const collected = new Set(settings.collectedPerks);
  if (collected.has(perkId)) {
    collected.delete(perkId);
  } else {
    collected.add(perkId);
  }

  return { ...settings, collectedPerks: [...collected] };
}
