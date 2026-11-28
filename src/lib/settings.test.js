import {
  DEFAULT_SETTINGS,
  STORAGE_KEY,
  loadSettings,
  saveSettings,
  toggleCollected,
} from "./settings";

beforeEach(() => {
  window.localStorage.clear();
});

test("falls back to the defaults when nothing is stored", () => {
  expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  expect(loadSettings().collected).toEqual({
    perks: [],
    spells: [],
    enemies: [],
  });
});

test("round-trips the settings through localStorage", () => {
  const settings = {
    selectMode: true,
    spoilers: true,
    collected: { perks: ["A"], spells: ["B"], enemies: ["C"] },
  };
  saveSettings(settings);

  expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY))).toEqual(settings);
  expect(loadSettings()).toEqual(settings);
});

test("ignores unknown and malformed stored values", () => {
  window.localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      selectMode: 1,
      collected: { perks: ["A", 42, null], spells: "nope", junk: ["x"] },
      junk: true,
    })
  );

  expect(loadSettings()).toEqual({
    selectMode: true,
    spoilers: false,
    collected: { perks: ["A"], spells: [], enemies: [] },
  });
});

test("migrates the flat perk list of older builds", () => {
  window.localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ selectMode: true, collectedPerks: ["A", "B"] })
  );

  expect(loadSettings().collected).toEqual({
    perks: ["A", "B"],
    spells: [],
    enemies: [],
  });
});

test("survives a corrupted value", () => {
  window.localStorage.setItem(STORAGE_KEY, "{not json");

  expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
});

test("toggles an entry of one collection", () => {
  const perk = toggleCollected(DEFAULT_SETTINGS, "perks", "A");
  expect(perk.collected.perks).toEqual(["A"]);
  // The other collections stay untouched.
  expect(perk.collected.spells).toEqual([]);

  const spell = toggleCollected(perk, "spells", "B");
  expect(spell.collected).toEqual({ perks: ["A"], spells: ["B"], enemies: [] });
  expect(toggleCollected(spell, "spells", "B").collected.spells).toEqual([]);

  // The original objects are left untouched.
  expect(perk.collected.perks).toEqual(["A"]);
  expect(spell.collected.spells).toEqual(["B"]);
});

test("ignores an unknown collection", () => {
  expect(toggleCollected(DEFAULT_SETTINGS, "junk", "A")).toBe(DEFAULT_SETTINGS);
});
