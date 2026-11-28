import { act, fireEvent, render, screen } from "@testing-library/react";

import App from "./App";
import { STORAGE_KEY, loadSettings } from "../lib/settings";

// A tiny dataset: rendering the real icons.json in jsdom is far too slow for a test.
jest.mock("../icons.json", () => {
  const entry = (id, name, withBackground) => ({
    id,
    name,
    description: `${name} description`,
    image_path: "img/longleg.png",
    background_path: withBackground ? "img/longleg.png" : null,
    wiki_url: `https://noita.wiki.gg/wiki/${name.replace(/ /g, "_")}`,
  });

  return {
    perks: [
      entry("CRITICAL_HIT", "Critical Hit +"),
      entry("EXTRA_HP", "Extra HP"),
      entry("SLOW_METABOLISM", "Slow Metabolism"),
    ],
    spells: [entry("BOMB", "Bomb", true), entry("LIGHT_BULLET", "Spark Bolt", true)],
    enemies: [entry("sheep", "Lammas"), entry("zombie", "Zombie")],
  };
});

// The totals of a stats file, as a previous import left them in localStorage.
const savedStats = {
  wins: 1,
  deaths: 195,
  streak: 0,
  playtime: "41:55:40",
  hp: 22553,
  gold: 192115,
  kills: 7721,
  items: 1223,
  places: 284,
  heartContainers: 3,
  best: { playtime: "2:43:45", hp: 545, gold: 164126, kills: 4871, streak: 1 },
};

function storeSavedStats() {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ stats: savedStats }));
}

// A save as a previous import left it, together with the entries it unlocked.
function storeSave() {
  window.localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      stats: savedStats,
      collected: { perks: ["EXTRA_HP"], spells: ["BOMB"], enemies: ["sheep"] },
      counts: { spells: { BOMB: 4 } },
    })
  );
}

const perkSelector = "#Perks-CRITICAL_HIT";
const spellSelector = "#Spells-BOMB";
const enemySelector = "#Enemies-sheep";

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  jest.restoreAllMocks();
});

test("both checkboxes start off and uncollected entries are hidden", () => {
  const { container } = render(<App />);

  expect(screen.getByLabelText("Select")).not.toBeChecked();
  expect(screen.getByLabelText("Spoilers")).not.toBeChecked();
  [perkSelector, spellSelector, enemySelector].forEach((selector) => {
    expect(container.querySelector(`${selector}[data-hidden="true"]`)).not.toBeNull();
  });
});

test("a click opens the wiki page while select mode is off", () => {
  const open = jest.spyOn(window, "open").mockImplementation(() => null);
  const { container } = render(<App />);

  fireEvent.click(container.querySelector(perkSelector));

  expect(open).toHaveBeenCalledTimes(1);
  expect(open.mock.calls[0][0]).toContain("Critical_Hit");
  expect(open.mock.calls[0][1]).toBe("_blank");
  expect(loadSettings().collected.perks).toEqual([]);
});

test("select mode marks the perk and keeps it across reloads", () => {
  const open = jest.spyOn(window, "open").mockImplementation(() => null);
  const first = render(<App />);

  fireEvent.click(screen.getByLabelText("Select"));
  fireEvent.click(first.container.querySelector(perkSelector));

  expect(open).not.toHaveBeenCalled();
  const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
  expect(stored.selectMode).toBe(true);
  expect(stored.collected.perks).toEqual(["CRITICAL_HIT"]);
  expect(
    first.container.querySelector(`${perkSelector}[data-collected="true"]`)
  ).not.toBeNull();

  first.unmount();

  // A fresh mount reads the progress back from localStorage.
  const second = render(<App />);
  expect(screen.getByLabelText("Select")).toBeChecked();
  expect(
    second.container.querySelector(`${perkSelector}[data-collected="true"]`)
  ).not.toBeNull();
  // A collected perk stays visible even with spoilers off.
  expect(
    second.container.querySelector(`${perkSelector}[data-hidden="true"]`)
  ).toBeNull();
});

test("spells and enemies are tracked separately from perks", () => {
  const { container } = render(<App />);

  fireEvent.click(screen.getByLabelText("Select"));
  fireEvent.click(container.querySelector(spellSelector));
  fireEvent.click(container.querySelector(enemySelector));
  fireEvent.click(container.querySelector(enemySelector));
  fireEvent.click(container.querySelector(enemySelector));

  expect(loadSettings().collected).toEqual({
    perks: [],
    spells: ["BOMB"],
    enemies: ["sheep"],
  });
  expect(
    container.querySelector(`${spellSelector}[data-collected="true"]`)
  ).not.toBeNull();
  expect(
    container.querySelector(`${enemySelector}[data-collected="true"]`)
  ).not.toBeNull();
  // Untouched entries of the same collections stay uncollected.
  expect(
    container.querySelector("#Spells-LIGHT_BULLET[data-collected]")
  ).toBeNull();

  // The headers count each collection on its own.
  expect(screen.getByText("Spells - 50%")).toBeInTheDocument();
  expect(screen.getByText("Enemies - 50%")).toBeInTheDocument();
  expect(screen.getByText("Perks - 0%")).toBeInTheDocument();
});

test("imports the unlocks of a save file into the progress", async () => {
  const { container } = render(<App />);
  const input = screen.getByLabelText("Import save");

  fireEvent.change(input, {
    target: {
      files: [{ name: "action_bomb" }, { name: "enemy_sheep" }, { name: "sheep" }],
    },
  });

  // The import is async, and React 18 commits what its promise set only when act
  // runs - waiting alone leaves the page on "Reading the save...".
  // eslint-disable-next-line testing-library/no-unnecessary-act
  await act(async () => {});

  expect(await screen.findByText("Imported 1 spells, 1 enemies")).toBeInTheDocument();
  expect(loadSettings().collected.spells).toEqual(["BOMB"]);
  expect(loadSettings().collected.enemies).toEqual(["sheep"]);
  expect(
    container.querySelector(`${spellSelector}[data-collected="true"]`)
  ).not.toBeNull();
});

test("shows the totals of the last imported save left of the search field", () => {
  storeSavedStats();

  render(<App />);

  const panel = screen.getByRole("group", { name: "Save statistics" });
  expect(panel.textContent).toContain("41:55:40");
  expect(panel.textContent).toContain("192115");
  expect(panel.textContent).toContain("7721");
  // The panel sits to the left of the search field, in the same row of the page.
  const search = screen.getByPlaceholderText("Search");
  expect(panel.parentElement).toBe(search.parentElement);
  expect(
    panel.compareDocumentPosition(search) & Node.DOCUMENT_POSITION_FOLLOWING
  ).toBeTruthy();
});

test("shows no totals until a save is imported", () => {
  render(<App />);

  expect(screen.queryByRole("group", { name: "Save statistics" })).toBeNull();
  // With nothing imported there is nothing to clear.
  expect(screen.getByRole("button", { name: "Clear stats" }).disabled).toBe(true);
});

test("the clear button forgets the imported save once the browser confirms", () => {
  storeSave();
  jest.spyOn(window, "confirm").mockReturnValue(true);

  const { container } = render(<App />);
  expect(container.querySelectorAll('[data-hidden="true"]').length).toBe(4);

  fireEvent.click(screen.getByRole("button", { name: "Clear stats" }));

  expect(screen.queryByRole("group", { name: "Save statistics" })).toBeNull();
  const stored = loadSettings();
  expect(stored.stats).toBeNull();
  expect(stored.collected).toEqual({ perks: [], spells: [], enemies: [] });
  expect(stored.counts).toEqual({ spells: {}, enemies: {} });
  // Every entry is uncollected again, the two toggles aside.
  expect(container.querySelectorAll('[data-hidden="true"]').length).toBe(7);
});

test("the clear button keeps the save when the browser asks and the answer is no", () => {
  storeSave();
  jest.spyOn(window, "confirm").mockReturnValue(false);

  const { container } = render(<App />);
  fireEvent.click(screen.getByRole("button", { name: "Clear stats" }));

  expect(screen.getByRole("group", { name: "Save statistics" })).toBeTruthy();
  expect(loadSettings().stats.kills).toBe(7721);
  expect(loadSettings().collected.perks).toEqual(["EXTRA_HP"]);
  expect(container.querySelectorAll('[data-hidden="true"]').length).toBe(4);
});

test("the clear button is offered for unlocked entries without an import", () => {
  window.localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ collected: { perks: ["EXTRA_HP"] } })
  );

  render(<App />);

  expect(screen.getByRole("button", { name: "Clear stats" }).disabled).toBe(
    false
  );
});

test("the spoilers checkbox reveals every entry and is persisted", () => {
  const { container } = render(<App />);
  expect(container.querySelectorAll('[data-hidden="true"]').length).toBe(7);

  fireEvent.click(screen.getByLabelText("Spoilers"));

  expect(container.querySelectorAll('[data-hidden="true"]').length).toBe(0);
  expect(loadSettings().spoilers).toBe(true);
});
