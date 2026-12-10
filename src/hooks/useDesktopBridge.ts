import { useEffect, useState, useCallback } from 'react';

interface DesktopSettings {
  gestureMode?: 'all' | 'camera' | 'mouse' | 'keyboard' | 'none';
  photoFolder?: string | null;
  particleDensity?: number;
  postprocessing?: boolean;
  frameRate?: '30' | '60' | 'unlimited';
  autoStart?: boolean;
  theme?: string;
  scene?: string;
  sceneText?: string;
  city?: string;
  alwaysOnTop?: boolean;
  audioEnabled?: boolean;
  idleThreshold?: number;
}

export function useDesktopBridge() {
  const [settings, setSettings] = useState<DesktopSettings | null>(null);
  const [isElectron, setIsElectron] = useState(false);

  useEffect(() => {
    const api = (window as any).electronAPI;
    const electron = (window as any).isElectron === true;
    setIsElectron(electron);

    if (!api) return;

    api.getSettings().then((s: DesktopSettings) => setSettings(s));

    api.onSettingsInit((s: DesktopSettings) => setSettings(s));

    api.onSettingsUpdate(({ key, value }: { key: string; value: unknown }) => {
      setSettings((prev) => (prev ? { ...prev, [key]: value } : { [key]: value }));
    });
  }, []);

  const setSetting = useCallback(async (key: string, value: unknown) => {
    const api = (window as any).electronAPI;
    if (api) {
      await api.setSetting(key, value);
    }
    setSettings((prev) => (prev ? { ...prev, [key]: value } : { [key]: value }));
  }, []);

  const updateTray = useCallback(() => {
    const api = (window as any).electronAPI;
    if (api) api.updateTray();
  }, []);

  return { settings, isElectron, setSetting, updateTray };
}