import { useCallback, useEffect, useState } from "react";

import {
  clearProgress as clearedSettings,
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

  // Forget what a save file brought: the totals, the counters and every unlock.
  const clearProgress = useCallback(() => {
    setSettings((current) => clearedSettings(current));
  }, []);

  return {
    settings,
    setSelectMode,
    setSpoilers,
    toggleItem,
    addSave,
    clearProgress,
  };
}
