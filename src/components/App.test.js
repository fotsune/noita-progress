import { fireEvent, render, screen } from "@testing-library/react";

import App from "./App";
import { STORAGE_KEY, loadSettings } from "../lib/settings";

// A tiny dataset: rendering the real icons.json in jsdom is far too slow for a test.
jest.mock("../icons.json", () => {
  const perk = (id, name) => ({
    id,
    name,
    description: `${name} description`,
    image_path: "img/longleg.png",
    background_path: null,
    wiki_url: `https://noita.wiki.gg/wiki/${name.replace(" ", "_")}`,
  });

  return {
    perks: [perk("CRITICAL_HIT", "Critical Hit +"), perk("EXTRA_HP", "Extra HP"), perk("SLOW_METABOLISM", "Slow Metabolism")],
    spells: [],
    enemies: [],
  };
});

const perkSelector = "#Perks-CRITICAL_HIT";

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  jest.restoreAllMocks();
});

test("both checkboxes start off and uncollected perks are hidden", () => {
  const { container } = render(<App />);

  expect(screen.getByLabelText("Select")).not.toBeChecked();
  expect(screen.getByLabelText("Spoilers")).not.toBeChecked();
  expect(container.querySelector(`${perkSelector}[data-hidden="true"]`)).not.toBeNull();
});

test("a click opens the wiki page while select mode is off", () => {
  const open = jest.spyOn(window, "open").mockImplementation(() => null);
  const { container } = render(<App />);

  fireEvent.click(container.querySelector(perkSelector));

  expect(open).toHaveBeenCalledTimes(1);
  expect(open.mock.calls[0][0]).toContain("Critical_Hit");
  expect(open.mock.calls[0][1]).toBe("_blank");
  expect(loadSettings().collectedPerks).toEqual([]);
});

test("select mode marks the perk and keeps it across reloads", () => {
  const open = jest.spyOn(window, "open").mockImplementation(() => null);
  const first = render(<App />);

  fireEvent.click(screen.getByLabelText("Select"));
  fireEvent.click(first.container.querySelector(perkSelector));

  expect(open).not.toHaveBeenCalled();
  const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
  expect(stored.selectMode).toBe(true);
  expect(stored.collectedPerks).toEqual(["CRITICAL_HIT"]);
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

test("the spoilers checkbox reveals every perk and is persisted", () => {
  const { container } = render(<App />);
  expect(container.querySelectorAll('[data-hidden="true"]').length).toBe(3);

  fireEvent.click(screen.getByLabelText("Spoilers"));

  expect(container.querySelectorAll('[data-hidden="true"]').length).toBe(0);
  expect(loadSettings().spoilers).toBe(true);
});
