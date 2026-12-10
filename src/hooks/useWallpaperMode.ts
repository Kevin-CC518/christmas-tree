declare global {
  interface Window {
    isElectron?: boolean;
    wallpaperEngineAPI?: unknown;
  }
}

export function useWallpaperMode() {
  const isElectron = typeof window !== 'undefined' && window.isElectron === true;
  const isWallpaperEngine =
    typeof window !== 'undefined' &&
    (typeof window.wallpaperEngineAPI !== 'undefined' ||
      new URLSearchParams(window.location.search).get('we') === '1' ||
      /wallpaper.?engine/i.test(navigator.userAgent));

  return {
    isElectron,
    isWallpaperEngine,
    isWallpaperMode: isWallpaperEngine,
    hasDesktopBridge: isElectron,
  };
}