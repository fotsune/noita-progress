import { useState, useMemo, useEffect, useCallback } from "react";
import data from "../icons.json";

import Hamis from "../img/longleg.png";
import styles from "./App.module.css";
import IconTable from "./IconTable";
import SaveStats from "./SaveStats";
import useSettings from "../hooks/useSettings";
import { COLLECTION_KEYS, hasProgress } from "../lib/settings";
import { knownIds, readSaveFiles } from "../lib/saveImport";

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

function describeImport(found) {
  const parts = COLLECTION_KEYS.filter((key) => found[key].length).map(
    (key) => `${found[key].length} ${key}`
  );

  return parts.length ? `Imported ${parts.join(", ")}` : "Found nothing in those files";
}

export default function App() {
  const [filter, setFilter] = useState("");
  const [importStatus, setImportStatus] = useState("");
  const {
    settings,
    setSelectMode,
    setSpoilers,
    toggleItem,
    addSave,
    clearProgress,
  } = useSettings();

  const perks = useMemo(() => data.perks.map(mapFilter(filter)), [filter]);
  const spells = useMemo(() => data.spells.map(mapFilter(filter)), [filter]);
  const enemies = useMemo(() => data.enemies.map(mapFilter(filter)), [filter]);

  // The ids of our own data, keyed the way a save file spells them.
  const known = useMemo(() => knownIds(data), []);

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

  // Read a save the player picked: the stats file and/or the marker files of the
  // flags directory. Every id found is added to what is already marked.
  const handleImport = useCallback(
    async (event) => {
      const files = Array.from(event.target.files || []);
      // Reset the input so picking the same file again still fires a change.
      event.target.value = "";
      if (!files.length) {
        return;
      }

      setImportStatus("Reading the save\u2026");
      try {
        const found = await readSaveFiles(files, known);
        addSave(found);
        setImportStatus(describeImport(found));
      } catch (error) {
        console.warn("Could not read the save", error);
        setImportStatus("Could not read that save file");
      }
    },
    [known, addSave]
  );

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

  // Forget what a save file brought, but only once the browser's own confirm agrees.
  const handleClear = () => {
    const question =
      "Clear the totals of the imported save and every unlocked perk, spell and enemy?";
    if (window.confirm(question)) {
      clearProgress();
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.filter}>
        <div className={styles.controls}>
          {settings.stats ? <SaveStats stats={settings.stats} /> : null}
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
          <label
            className={styles.import}
            title="Pick stats/_stats.salakieli from your save folder and the files in save00/persistent/flags"
          >
            <input type="file" multiple onChange={handleImport} />
            Import save
          </label>
          <button
            type="button"
            className={styles.clear}
            onClick={handleClear}
            disabled={!hasProgress(settings)}
            title="Forget the totals and the unlocked perks, spells and enemies"
          >
            Clear stats
          </button>
        </div>
        {importStatus ? (
          <div className={styles.importStatus} role="status">
            {importStatus}
          </div>
        ) : null}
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
            counts={settings.counts.spells}
            countLabel="Used"
            onToggle={toggleSpell}
          />
          <IconTable
            name="Enemies"
            icons={enemies}
            columns={9}
            collected={collected.enemies}
            selectMode={settings.selectMode}
            spoilers={settings.spoilers}
            counts={settings.counts.enemies}
            countLabel="Killed"
            onToggle={toggleEnemy}
          />
        </div>
      </div>
      <img src={Hamis} alt="Hämis" className={styles.hamis} />
    </div>
  );
}
