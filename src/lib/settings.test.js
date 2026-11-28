import {
  DEFAULT_SETTINGS,
  STORAGE_KEY,
  clearProgress,
  hasProgress,
  loadSettings,
  mergeSave,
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
    counts: { spells: { B: 3 }, enemies: {} },
    stats: {
      wins: 1,
      deaths: 195,
      streak: 0,
      playtime: "41:55:40",
      hp: 22553,
      gold: 192115,
      kills: 7721,
      items: 1223,
      places: 284,
      heartContainers: 0,
      best: { playtime: "2:43:45", hp: 545, gold: 164126, kills: 4871, streak: 1 },
    },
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
    counts: { spells: {}, enemies: {} },
    stats: null,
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

const totals = {
  wins: 1,
  deaths: 195,
  streak: 0,
  playtime: "41:55:40",
  hp: 22553,
  gold: 192115,
  kills: 7721,
  items: 1223,
  places: 284,
  heartContainers: 0,
  best: { playtime: "2:43:45", hp: 545, gold: 164126, kills: 4871, streak: 1 },
};

test("merges what a save brought and keeps the bigger counter", () => {
  const first = mergeSave(DEFAULT_SETTINGS, {
    perks: ["A"],
    spells: ["B"],
    enemies: ["zombie"],
    counts: { spells: { B: 3 }, enemies: { zombie: 7 } },
    totals,
  });

  expect(first.collected).toEqual({ perks: ["A"], spells: ["B"], enemies: ["zombie"] });
  expect(first.counts).toEqual({ spells: { B: 3 }, enemies: { zombie: 7 } });
  expect(first.stats).toEqual(totals);

  // A second, older import must not undo the numbers of the newer one.
  const second = mergeSave(first, {
    perks: [],
    spells: ["C"],
    enemies: [],
    counts: { spells: { B: 1, C: 2 }, enemies: {} },
    totals: null,
  });

  expect(second.collected.spells).toEqual(["B", "C"]);
  expect(second.counts.spells).toEqual({ B: 3, C: 2 });
  expect(second.counts.enemies).toEqual({ zombie: 7 });
  // A save without a stats file leaves the totals of the last one alone.
  expect(second.stats).toEqual(totals);
});

test("forgets counters that are not numbers once they are read back", () => {
  window.localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ counts: { spells: { A: 2, B: "3", C: -1, D: 1.4 } } })
  );

  expect(loadSettings().counts).toEqual({ spells: { A: 2, D: 1 }, enemies: {} });
});

test("tells whether a save left anything behind", () => {
  const withStats = { ...DEFAULT_SETTINGS, stats: { wins: 1 } };
  const withPerk = {
    ...DEFAULT_SETTINGS,
    collected: { perks: ["A"], spells: [], enemies: [] },
  };
  const withCount = {
    ...DEFAULT_SETTINGS,
    counts: { spells: { A: 2 }, enemies: {} },
  };

  expect(hasProgress(DEFAULT_SETTINGS)).toBe(false);
  expect(hasProgress(withStats)).toBe(true);
  expect(hasProgress(withPerk)).toBe(true);
  expect(hasProgress(withCount)).toBe(true);
});

test("clears the progress of a save and keeps the two toggles", () => {
  const settings = {
    selectMode: true,
    spoilers: true,
    collected: { perks: ["A"], spells: ["B"], enemies: ["C"] },
    counts: { spells: { B: 3 }, enemies: { C: 2 } },
    stats: { wins: 1 },
  };

  expect(clearProgress(settings)).toEqual({
    selectMode: true,
    spoilers: true,
    collected: { perks: [], spells: [], enemies: [] },
    counts: { spells: {}, enemies: {} },
    stats: null,
  });
});
