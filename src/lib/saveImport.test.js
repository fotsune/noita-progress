import {
  classifyFlag,
  knownIds,
  parseStats,
  readSaveFiles,
  readTotals,
} from "./saveImport";

// The totals of a save without any, which is what the tiny files here have.
const noTotals = {
  wins: 0,
  deaths: 0,
  streak: 0,
  playtime: "",
  hp: 0,
  gold: 0,
  kills: 0,
  items: 0,
  places: 0,
  heartContainers: 0,
  best: { playtime: "", hp: 0, gold: 0, kills: 0, streak: 0 },
};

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

  expect(found.collected).toBeUndefined();
  expect(found.spells).toEqual(["BOMB"]);
  expect(found.enemies).toEqual(["zombie"]);
  // The counters become the site ids, and the totals come along with them.
  expect(found.counts).toEqual({ spells: { BOMB: 3 }, enemies: { zombie: 7 } });
  expect(found.totals).toEqual(noTotals);
});

test("reads unlocked spells and picked perks out of the flag files", async () => {
  const found = await readSaveFiles(
    [flagFile("action_alpha"), flagFile("perk_picked_attack_foot")],
    known
  );

  expect(found).toEqual({
    perks: ["ATTACK_FOOT"],
    spells: ["ALPHA"],
    enemies: [],
    counts: { spells: {}, enemies: {} },
    totals: null,
  });
});

test("ignores files and ids the site does not know", async () => {
  const found = await readSaveFiles(
    [flagFile("action_unknown"), flagFile("mod_config.xml")],
    known
  );

  expect(found).toEqual({
    perks: [],
    spells: [],
    enemies: [],
    counts: { spells: {}, enemies: {} },
    totals: null,
  });
});

test("ignores a .salakieli file that is not the stats file", async () => {
  const other = {
    name: "session_numbers.salakieli",
    arrayBuffer: async () => Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8]).buffer,
  };

  const found = await readSaveFiles([other], known);
  expect(found.spells).toEqual([]);
  expect(found.totals).toBeNull();
});

test("parses the counters of the stats xml", () => {
  const xml = [
    '<E key="action_bomb" value="3" >',
    '<E key="action_alpha" value="0" >',
    '<E key="zombie" value="7" >',
    '<E key="progress_ending0" value="1" >',
  ].join("\n");

  const parsed = parseStats(xml);
  expect(parsed.spells).toEqual([{ key: "bomb", count: 3 }]);
  expect(parsed.enemies).toEqual([{ key: "zombie", count: 7 }]);
  // An ending is a win, not an enemy that was killed.
  expect(parsed.totals.wins).toBe(1);
});

test("reads the totals and the best run of the stats xml", () => {
  const xml = [
    '<GameStats STATS_VERSION="4" >',
    '<global dead="0" death_count="195" enemies_killed="7721" gold="192115"',
    ' hp="22553" items="1223" places_visited="284" playtime="150940"',
    ' playtime_str="41:55:40" streaks="0" heart_containers="3" >',
    '</global>',
    '<highest death_count="0" enemies_killed="4871" gold="164126" hp="545"',
    ' playtime_str="2:43:45" streaks="1" >',
    '</highest>',
    '<E key="progress_ending0" value="1" >',
    '<E key="progress_ending1" value="2" >',
  ].join("\n");

  const totals = readTotals(xml);
  expect(totals.deaths).toBe(195);
  expect(totals.kills).toBe(7721);
  expect(totals.gold).toBe(192115);
  expect(totals.hp).toBe(22553);
  expect(totals.items).toBe(1223);
  expect(totals.places).toBe(284);
  expect(totals.playtime).toBe("41:55:40");
  expect(totals.best).toEqual({
    playtime: "2:43:45",
    hp: 545,
    gold: 164126,
    kills: 4871,
    streak: 1,
  });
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
