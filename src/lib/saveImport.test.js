import { classifyFlag, knownIds, parseStats, readSaveFiles } from "./saveImport";

// A tiny stats file, encrypted the way the game does it: AES-128-CTR with the
// key and IV from the wiki. Generated once, so a wrong key fails loudly here.
const STATS_BASE64 =
  "0FF+TsdPv9kURnD/Iv9rvrPuAFedffobJscmhSk/245ncP0UFhKsAhnv8HAVZgwQCk1AFfrAhVHYrYePQ+qLUw8s6ZBfAj+cjfwxgCJGeTTXW7J9bu1tmaz0Wm/RlLstAb2Nn4Xy9jLF3yQbb1mmHzYVzCeUGFFnqCp0wR8CZMT4HQtSOyc9NwHVeGBQ4ufDbzqPUeWb1wWemUEOAiW6yCAYpYcXhe3hV1YTaYVE+hianW41SpatNKkhJCh7GmcZvWevQjsingQ2BIfwmm+eubcvCfE+Yg695iEdtLbP+Az8ngLy14cFh0ASLLgV7oqSO7dCY1c5jcoMrX8cjgfr8//8W1oQaw9e9w==";

const known = {
  perks: new Map([["attack_foot", "ATTACK_FOOT"]]),
  spells: new Map([
    ["bomb", "BOMB"],
    ["alpha", "ALPHA"],
  ]),
  enemies: new Map([
    ["zombie", "zombie"],
    ["acidshooter", "acidshooter"],
  ]),
};

function statsFile(name = "_stats.salakieli") {
  const bytes = Uint8Array.from(atob(STATS_BASE64), (c) => c.charCodeAt(0));
  return { name, arrayBuffer: async () => bytes.buffer };
}

function flagFile(name) {
  return { name, arrayBuffer: async () => new ArrayBuffer(0) };
}

test("decrypts the stats file and keeps the counters that are not zero", async () => {
  const found = await readSaveFiles([statsFile()], known);

  expect(found).toEqual({ perks: [], spells: ["BOMB"], enemies: ["zombie"] });
});

test("reads unlocked spells and picked perks out of the flag files", async () => {
  const found = await readSaveFiles(
    [flagFile("action_alpha"), flagFile("perk_picked_attack_foot")],
    known
  );

  expect(found).toEqual({ perks: ["ATTACK_FOOT"], spells: ["ALPHA"], enemies: [] });
});

test("ignores files and ids the site does not know", async () => {
  const found = await readSaveFiles(
    [flagFile("action_unknown"), flagFile("mod_config.xml")],
    known
  );

  expect(found).toEqual({ perks: [], spells: [], enemies: [] });
});

test("ignores a .salakieli file that is not the stats file", async () => {
  const other = {
    name: "session_numbers.salakieli",
    arrayBuffer: async () => Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8]).buffer,
  };

  expect(await readSaveFiles([other], known)).toEqual({
    perks: [],
    spells: [],
    enemies: [],
  });
});

test("parses the counters of the stats xml", () => {
  const xml = [
    '<E key="action_bomb" value="3" >',
    '<E key="action_alpha" value="0" >',
    '<E key="zombie" value="7" >',
  ].join("\n");

  expect(parseStats(xml)).toEqual({ spells: ["bomb"], enemies: ["zombie"] });
});

test("classifies a marker file by its name", () => {
  expect(classifyFlag("perk_picked_attack_foot")).toEqual({
    category: "perks",
    key: "attack_foot",
  });
  expect(classifyFlag("action_alpha")).toEqual({ category: "spells", key: "alpha" });
  expect(classifyFlag("boss_centipede")).toEqual({
    category: "enemies",
    key: "boss_centipede",
  });
});

test("keys the site ids the way a save spells them", () => {
  const ids = knownIds({
    perks: [{ id: "ATTACK_FOOT" }],
    spells: [{ id: "BOMB" }],
    enemies: [{ id: "zombie" }],
  });

  expect(ids.perks.get("attack_foot")).toBe("ATTACK_FOOT");
  expect(ids.spells.get("bomb")).toBe("BOMB");
  expect(ids.enemies.get("zombie")).toBe("zombie");
});
