import { useCallback, useEffect, useState } from "react";

import {
  loadSettings,
  mergeSave,
  saveSettings,
  toggleCollected,
} from "../lib/settings";

// Keep the settings in React state and mirror every change into localStorage.
export default function useSettings() {
  const [settings, setSettings] = useState(loadSettings);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  const setSelectMode = useCallback((selectMode) => {
    setSettings((current) => ({ ...current, selectMode }));
  }, []);

  const setSpoilers = useCallback((spoilers) => {
    setSettings((current) => ({ ...current, spoilers }));
  }, []);

  // Flip one entry of one collection, e.g. ("spells", "BOMB").
  const toggleItem = useCallback((category, id) => {
    setSettings((current) => toggleCollected(current, category, id));
  }, []);

  // Union what a save file brought with what is already marked.
  const addSave = useCallback((found) => {
    setSettings((current) => mergeSave(current, found));
  }, []);

  // Forget the totals of the last imported save.
  const clearStats = useCallback(() => {
    setSettings((current) => ({ ...current, stats: null }));
  }, []);

  return {
    settings,
    setSelectMode,
    setSpoilers,
    toggleItem,
    addSave,
    clearStats,
  };
}
