import { fireEvent, render, screen } from "@testing-library/react";

import Icon, { formatHealth } from "./Icon";
import IconTable from "./IconTable";

const perk = {
  id: "CRITICAL_HIT",
  name: "Critical Hit +",
  description: "You get more critical hits",
  image_path: "img/longleg.png",
  background_path: null,
  wiki_url: "https://noita.wiki.gg/wiki/Critical_Hit_+",
};

const enemy = {
  id: "zombie",
  name: "Hurtta",
  description: null,
  image_path: "img/longleg.png",
  background_path: null,
  wiki_url: "https://noita.wiki.gg/wiki/Hurtta",
  health: [
    { where: "Normal", health: "100" },
    { where: "The Vault", health: "250" },
  ],
  spawn_locations: ["Forest", "The Tower"],
};

afterEach(() => {
  jest.restoreAllMocks();
});

test("opens the wiki page when select mode is off", () => {
  const open = jest.spyOn(window, "open").mockImplementation(() => null);
  const onToggle = jest.fn();

  render(<Icon prefix="Perks" icon={perk} onToggle={onToggle} />);
  fireEvent.click(screen.getByAltText(perk.name));

  expect(open).toHaveBeenCalledWith(perk.wiki_url, "_blank");
  expect(onToggle).not.toHaveBeenCalled();
});

test("marks the perk instead of leaving the page in select mode", () => {
  const open = jest.spyOn(window, "open").mockImplementation(() => null);
  const onToggle = jest.fn();

  render(<Icon prefix="Perks" icon={perk} selectMode onToggle={onToggle} />);
  fireEvent.click(screen.getByAltText(perk.name));

  expect(onToggle).toHaveBeenCalledWith(perk.id);
  expect(open).not.toHaveBeenCalled();
});

test("formats enemy health, naming the biome whenever it differs", () => {
  expect(formatHealth([{ where: null, health: "2.5" }])).toBe("2.5");
  expect(formatHealth(enemy.health)).toBe("100 \u00b7 250 (The Vault)");
  expect(formatHealth(undefined)).toBe("");
});

test("shows the health and the spawn locations of an enemy", () => {
  render(<Icon prefix="Enemies" icon={enemy} />);
  fireEvent.mouseEnter(screen.getByAltText(enemy.name));

  const text = document.body.textContent;
  expect(text).toContain("Health");
  expect(text).toContain("100 \u00b7 250 (The Vault)");
  expect(text).toContain("Spawns in");
  expect(text).toContain("Forest, The Tower");
  // The health value is followed by the little heart icon.
  expect(document.body.querySelector("img.heart")).not.toBeNull();
});

test("leaves health and locations out of the perk tooltip", () => {
  render(<Icon prefix="Perks" icon={perk} />);
  fireEvent.mouseEnter(screen.getByAltText(perk.name));

  expect(document.body.textContent).not.toContain("Health");
  expect(document.body.textContent).not.toContain("Spawns in");
});

test("hides uncollected perks while spoilers are off", () => {
  const { container } = render(
    <IconTable
      name="Perks"
      icons={[perk]}
      columns={1}
      collected={new Set()}
      spoilers={false}
    />
  );

  expect(container.querySelector('[data-hidden="true"]')).not.toBeNull();
});

test("shows every perk when spoilers are on", () => {
  const { container } = render(
    <IconTable
      name="Perks"
      icons={[perk]}
      columns={1}
      collected={new Set()}
      spoilers
    />
  );

  expect(container.querySelector("[data-hidden]")).toBeNull();
});

test("counts the collected perks in the header", () => {
  render(
    <IconTable
      name="Perks"
      icons={[perk, { ...perk, id: "OTHER", name: "Other" }]}
      columns={2}
      collected={new Set([perk.id])}
      spoilers
    />
  );

  expect(screen.getByText("Perks - 50%")).toBeInTheDocument();
  expect(screen.getByText("1/2")).toBeInTheDocument();
});
