import { useState, useMemo, useEffect, useCallback } from "react";
import data from "../icons.json";

import Hamis from "../img/longleg.png";
import styles from "./App.module.css";
import IconTable from "./IconTable";
import useSettings from "../hooks/useSettings";
import { COLLECTION_KEYS } from "../lib/settings";

const MATCH_LETTER = /^[a-zA-Z]$/;

function mapFilter(text) {
  return (item) =>
    item.name.toLowerCase().includes(text) ? item : { ...item, disabled: true };
}

// A small checkbox styled like the rest of the page.
function Toggle({ label, checked, onChange }) {
  return (
    <label className={styles.toggle}>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className={styles.toggleBox} aria-hidden="true" />
      <span className={styles.toggleLabel}>{label}</span>
    </label>
  );
}

export default function App() {
  const [filter, setFilter] = useState("");
  const { settings, setSelectMode, setSpoilers, toggleItem } = useSettings();

  const perks = useMemo(() => data.perks.map(mapFilter(filter)), [filter]);
  const spells = useMemo(() => data.spells.map(mapFilter(filter)), [filter]);
  const enemies = useMemo(() => data.enemies.map(mapFilter(filter)), [filter]);

  // One Set per collection, so every tile can be checked in constant time.
  const collected = useMemo(() => {
    const sets = {};
    COLLECTION_KEYS.forEach((key) => {
      sets[key] = new Set(settings.collected[key]);
    });
    return sets;
  }, [settings.collected]);

  const togglePerk = useCallback((id) => toggleItem("perks", id), [toggleItem]);
  const toggleSpell = useCallback((id) => toggleItem("spells", id), [toggleItem]);
  const toggleEnemy = useCallback((id) => toggleItem("enemies", id), [toggleItem]);

  useEffect(() => {
    const handler = function (e) {
      if (!MATCH_LETTER.test(e.key)) return;
      var input = document.getElementById("filter");
      if (document.activeElement !== input) {
        input.focus({ preventScroll: true });
      }
    };
    document.addEventListener("keydown", handler);
    // Mainly for development, since hot-relod will rerun this useEffect
    return () => document.removeEventListener("keydown", handler);
  }, []);

  return (
    <div className={styles.container}>
      <div className={styles.filter}>
        <div className={styles.controls}>
          <input
            placeholder="Search"
            id="filter"
            value={filter}
            onInput={(e) => setFilter(e.target.value.toLowerCase())}
          />
          <Toggle
            label="Select"
            checked={settings.selectMode}
            onChange={setSelectMode}
          />
          <Toggle
            label="Spoilers"
            checked={settings.spoilers}
            onChange={setSpoilers}
          />
        </div>
        <div className={styles.tables}>
          <IconTable
            name="Perks"
            icons={perks}
            columns={9}
            collected={collected.perks}
            selectMode={settings.selectMode}
            spoilers={settings.spoilers}
            onToggle={togglePerk}
          />
          <IconTable
            name="Spells"
            icons={spells}
            columns={12}
            collected={collected.spells}
            selectMode={settings.selectMode}
            spoilers={settings.spoilers}
            onToggle={toggleSpell}
          />
          <IconTable
            name="Enemies"
            icons={enemies}
            columns={9}
            collected={collected.enemies}
            selectMode={settings.selectMode}
            spoilers={settings.spoilers}
            onToggle={toggleEnemy}
          />
        </div>
      </div>
      <img src={Hamis} alt="Hämis" className={styles.hamis} />
    </div>
  );
}
