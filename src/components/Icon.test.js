import { fireEvent, render, screen } from "@testing-library/react";

import Icon, { biomeLabel, statGroups } from "./Icon";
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

test("names the biome of a health value, except for the default one", () => {
  expect(biomeLabel(null)).toBeNull();
  expect(biomeLabel("Normal")).toBeNull();
  expect(biomeLabel("The Vault")).toBe("The Vault");
});

test("shows the health and the spawn locations of an enemy", () => {
  render(<Icon prefix="Enemies" icon={enemy} />);
  fireEvent.mouseEnter(screen.getByAltText(enemy.name));

  const text = document.body.textContent;
  expect(text).toContain("Health");
  // Every value gets its own heart, and the biome is named only when it differs.
  expect(text).toContain("100 / 250 (The Vault)");
  expect(document.body.querySelectorAll("img.heart")).toHaveLength(2);
  expect(text).toContain("Spawns in");
  expect(text).toContain("Forest, The Tower");
});

test("leaves health and locations out of the perk tooltip", () => {
  render(<Icon prefix="Perks" icon={perk} />);
  fireEvent.mouseEnter(screen.getByAltText(perk.name));

  expect(document.body.textContent).not.toContain("Health");
  expect(document.body.textContent).not.toContain("Spawns in");
});

test("counts how often the save used a spell", () => {
  const spell = {
    ...perk,
    id: "BOMB",
    name: "Bomb",
    stats: [
      { label: "Type", value: "Projectile", icon: "img/spell_stats/Inventory_Icon_action_type.png" },
      { label: "Mana Drain", value: "50", icon: "img/spell_stats/Inventory_Icon_mana_drain.png" },
    ],
  };

  render(<Icon prefix="Spells" icon={spell} usage={3} countLabel="Used" />);
  fireEvent.mouseEnter(screen.getByAltText(spell.name));

  const text = document.body.textContent;
  expect(text).toContain("Used");
  expect(text).toContain("3 times");
});

const stat = (source, label, value) => ({
  source,
  label,
  value,
  icon: "img/spell_stats/Inventory_Icon_action_type.png",
});

const bomb = {
  ...perk,
  id: "BOMB",
  name: "Bomb",
  stats: [
    stat("name", "Type", "Projectile"),
    stat("manaDrain", "Mana Drain", "50"),
    stat("radius", "Explosion Radius", "60"),
    stat("castDelay", "Cast Delay", "0.33s"),
    stat("speedMin", "Initial Speed", "60"),
    // Not worth showing next to the rest.
    stat("gravity", "Gravity", "120"),
    stat("mass", "Mass", "0.2"),
  ],
};

test("shows only the numbers of a spell that tell the most", () => {
  render(<Icon prefix="Spells" icon={bomb} />);
  fireEvent.mouseEnter(screen.getByAltText(bomb.name));

  const text = document.body.textContent;
  expect(text).toContain("Type");
  expect(text).toContain("Projectile");
  expect(text).toContain("Mana Drain");
  expect(text).toContain("Explosion Radius");
  expect(text).toContain("Cast Delay");
  expect(text).toContain("Initial Speed");
  expect(text).not.toContain("Gravity");
  expect(text).not.toContain("Mass");
  // Each number gets its own copy of the icon the game uses for it.
  expect(document.body.querySelectorAll('img[alt=""]')).toHaveLength(5);
});

test("keeps the wiki order inside a group and a gap between the groups", () => {
  const { container } = render(<Icon prefix="Spells" icon={bomb} />);
  fireEvent.mouseEnter(screen.getByAltText(bomb.name));

  const labels = [...container.ownerDocument.body.querySelectorAll('img[alt=""] + span')].map(
    (node) => node.textContent
  );
  expect(labels).toEqual([
    "Type",
    "Mana Drain",
    "Explosion Radius",
    "Cast Delay",
    "Initial Speed",
  ]);

  // Three groups of numbers, the empty line between them being a margin.
  expect(statGroups(bomb.stats)).toHaveLength(3);
  expect(statGroups(bomb.stats).map((group) => group.length)).toEqual([2, 1, 2]);
});

test("shows no spell numbers for a perk", () => {
  render(<Icon prefix="Perks" icon={perk} />);
  fireEvent.mouseEnter(screen.getByAltText(perk.name));

  expect(document.body.querySelectorAll('img[alt=""]')).toHaveLength(0);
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
