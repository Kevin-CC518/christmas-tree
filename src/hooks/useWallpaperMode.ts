declare global {
  interface Window {
    isElectron?: boolean;
    wallpaperEngineAPI?: unknown;
  }
}

export function useWallpaperMode() {
  const isElectron = typeof window !== 'undefined' && window.isElectron === true;
  const isWallpaperEngine = typeof window !== 'undefined' && typeof window.wallpaperEngineAPI !== 'undefined';

  return {
    isElectron,
    isWallpaperEngine,
    isWallpaperMode: isWallpaperEngine,
    hasDesktopBridge: isElectron,
  };
}