import { useCallback, useEffect, useState } from "react";

import { loadSettings, saveSettings, toggleCollectedPerk } from "../lib/settings";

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

  const togglePerk = useCallback((perkId) => {
    setSettings((current) => toggleCollectedPerk(current, perkId));
  }, []);

  return { settings, setSelectMode, setSpoilers, togglePerk };
}
