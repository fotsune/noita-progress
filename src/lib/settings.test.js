import {
  DEFAULT_SETTINGS,
  STORAGE_KEY,
  loadSettings,
  saveSettings,
  toggleCollectedPerk,
} from "./settings";

beforeEach(() => {
  window.localStorage.clear();
});

test("falls back to the defaults when nothing is stored", () => {
  expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
});

test("round-trips the settings through localStorage", () => {
  const settings = { selectMode: true, spoilers: true, collectedPerks: ["A", "B"] };
  saveSettings(settings);

  expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY))).toEqual(settings);
  expect(loadSettings()).toEqual(settings);
});

test("ignores unknown and malformed stored values", () => {
  window.localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ selectMode: 1, collectedPerks: ["A", 42, null], junk: true })
  );

  expect(loadSettings()).toEqual({
    selectMode: true,
    spoilers: false,
    collectedPerks: ["A"],
  });
});

test("survives a corrupted value", () => {
  window.localStorage.setItem(STORAGE_KEY, "{not json");

  expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
});

test("toggles a perk in and out of the collected list", () => {
  const collected = toggleCollectedPerk(DEFAULT_SETTINGS, "A");
  expect(collected.collectedPerks).toEqual(["A"]);

  expect(toggleCollectedPerk(collected, "A").collectedPerks).toEqual([]);
  // The original object is left untouched.
  expect(collected.collectedPerks).toEqual(["A"]);
});
