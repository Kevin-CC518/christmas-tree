export function useWallpaperMode() {
  const isElectron = typeof window !== 'undefined' && window.isElectron === true;
  const isWallpaperEngine = typeof window !== 'undefined' && typeof (window as any).wallpaperEngineAPI !== 'undefined';

  return {
    isElectron,
    isWallpaperEngine,
    isWallpaperMode: isWallpaperEngine,
    hasDesktopBridge: isElectron,
  };
}