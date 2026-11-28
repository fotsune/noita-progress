import { useCallback, useEffect, useState } from "react";

import { loadSettings, saveSettings, toggleCollected } from "../lib/settings";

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

  return { settings, setSelectMode, setSpoilers, toggleItem };
}
