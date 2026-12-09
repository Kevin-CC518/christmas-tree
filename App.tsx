import React, { useState, Suspense, useEffect, useRef, useCallback } from 'react';
import { Canvas } from '@react-three/fiber';
import { Loader } from '@react-three/drei';
import { Experience } from './components/Experience';
import { UIOverlay } from './components/UIOverlay';
import { useGestureController } from './components/GestureController';
import { TreeMode, type CameraControlsApi } from './types';
import { CAMERA, LAYERS, getTheme } from './constants';
import { useWallpaperMode } from './src/hooks/useWallpaperMode';
import { useDesktopBridge } from './src/hooks/useDesktopBridge';
import { useKeyboardGestures } from './src/hooks/useKeyboardGestures';
import { useTrackpadGestures } from './src/hooks/useTrackpadGestures';

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean }> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(error: unknown, errorInfo: unknown) {
    console.error('Error loading 3D scene:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 text-[#4FC3F7] font-serif p-8 text-center">
          <div>
            <h2 className="text-2xl mb-2">Something went wrong</h2>
            <p className="opacity-70">A resource failed to load (likely a missing image). Check the console for details.</p>
            <button
              onClick={() => this.setState({ hasError: false })}
              className="mt-4 px-4 py-2 border border-[#4FC3F7] hover:bg-[#4FC3F7] hover:text-black transition-colors"
            >
              Try Again
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default function App() {
  const [mode, setMode] = useState<TreeMode>(TreeMode.FORMED);
  const [uploadedPhotos, setUploadedPhotos] = useState<string[]>([]);
  const [isLoadingShare, setIsLoadingShare] = useState(false);
  const [isSharedView, setIsSharedView] = useState(false);
  const [closestPhoto, setClosestPhoto] = useState<string | null>(null);
  const [gestureEnabled, setGestureEnabled] = useState(false);
  const [isEnablingGesture, setIsEnablingGesture] = useState(false);
  const [gestureError, setGestureError] = useState<string | null>(null);
  const [isSystemPaused, setIsSystemPaused] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [isSystemIdle, setIsSystemIdle] = useState(false);
  const [isBlurred, setIsBlurred] = useState(false);
  const [isDocumentHidden, setIsDocumentHidden] = useState(false);
  const [isWeHidden, setIsWeHidden] = useState(false);
  const [appVersion, setAppVersion] = useState('');
  const [updateStatus, setUpdateStatus] = useState('');

  const videoRef = useRef<HTMLVideoElement>(null);
  const cameraApiRef = useRef<CameraControlsApi | null>(null);

  const { isWallpaperEngine, isElectron } = useWallpaperMode();
  const { settings, setSetting } = useDesktopBridge();

  const handleGestureError = useCallback((message: string | null) => {
    setGestureError(message);
    setIsEnablingGesture(false);
  }, []);

  const { handPosition, twoHandsDetected } = useGestureController({
    videoRef,
    enabled: gestureEnabled && (settings?.gestureMode === 'all' || settings?.gestureMode === 'camera' || !settings?.gestureMode),
    onError: handleGestureError,
  });

  useEffect(() => {
    if (gestureEnabled && videoRef.current) {
      setIsEnablingGesture(false);
    }
  }, [gestureEnabled]);

  useEffect(() => {
    const api = (window as any).electronAPI;
    if (!api) return;

    const unsubs: Array<() => void> = [];

    unsubs.push(api.onSystemLock(() => setIsSystemPaused(true)));
    unsubs.push(api.onSystemUnlock(() => setIsSystemPaused(false)));
    unsubs.push(api.onSystemResume(() => setIsSystemPaused(false)));
    unsubs.push(api.onPhotosLoaded((photos: string[]) => {
      if (photos.length > 0) setUploadedPhotos(photos);
    }));

    return () => unsubs.forEach((u) => u());
  }, [isElectron]);

  useEffect(() => {
    const api = (window as any).electronAPI;
    if (api?.onSystemIdle) {
      return api.onSystemIdle((idle: boolean) => setIsSystemIdle(idle));
    }

    // Web / Wallpaper Engine 下没有主进程，用本地无操作计时兜底
    let timer: ReturnType<typeof setTimeout> | undefined;
    const threshold = (settings?.idleThreshold ?? 30) * 1000;
    const reset = () => {
      clearTimeout(timer);
      setIsSystemIdle(false);
      timer = setTimeout(() => setIsSystemIdle(true), threshold);
    };
    const events = ['pointerdown', 'pointermove', 'wheel', 'keydown', 'touchstart'];
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    reset();
    return () => {
      clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, reset));
    };
  }, [settings?.idleThreshold]);

  useEffect(() => {
    const api = (window as any).electronAPI;
    if (!api?.onOpenSettings) return;
    return api.onOpenSettings(() => setShowSettings(true));
  }, []);

  useEffect(() => {
    const api = (window as any).electronAPI;
    if (!api?.getAppVersion) return;
    api.getAppVersion().then((version: string) => setAppVersion(version));
  }, []);

  const handleCheckUpdate = async () => {
    const api = (window as any).electronAPI;
    if (!api?.checkForUpdates) return;
    setUpdateStatus('检查中...');
    const result = await api.checkForUpdates();
    if (result?.status === 'dev') setUpdateStatus('开发模式或未配置更新源');
    else if (result?.status === 'none') setUpdateStatus('已是最新版本');
    else if (result?.status === 'available') setUpdateStatus(`发现 v${result.version}，正在下载`);
    else setUpdateStatus('检查失败，请稍后重试');
  };

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onBlur = () => {
      clearTimeout(timer);
      timer = setTimeout(() => setIsBlurred(true), 2000);
    };
    const onFocus = () => {
      clearTimeout(timer);
      setIsBlurred(false);
    };
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  useEffect(() => {
    const onVisibilityChange = () => setIsDocumentHidden(document.hidden);
    onVisibilityChange();
    document.addEventListener('visibilitychange', onVisibilityChange);

    const weApi = (window as any).wallpaperEngineAPI;
    const onWeVisibility = (event: { detail?: { isVisible?: boolean } }) => {
      setIsWeHidden(event?.detail?.isVisible === false);
    };
    weApi?.addEventListener?.('visibility-change', onWeVisibility);

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      weApi?.removeEventListener?.('visibility-change', onWeVisibility);
    };
  }, []);

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const shareId = urlParams.get('share');
    if (!shareId) return;

    const loadSharedPhotos = async () => {
      setIsSharedView(true);
      setIsLoadingShare(true);

      try {
        try {
          const response = await fetch(`/api/share?id=${shareId}`);
          const data = await response.json();

          if (response.ok && data.success) {
            setUploadedPhotos(data.images);
            return;
          }
        } catch {
          console.log('API not available, trying localStorage fallback');
        }

        const shareDataStr = localStorage.getItem(`share_${shareId}`);
        if (shareDataStr) {
          const shareData = JSON.parse(shareDataStr);
          setUploadedPhotos(shareData.images);
        } else {
          console.error('Share not found');
        }
      } catch (error) {
        console.error('Error loading shared photos:', error);
      } finally {
        setIsLoadingShare(false);
      }
    };

    loadSharedPhotos();
  }, []);

  const toggleMode = useCallback(() => {
    setMode((prev) => (prev === TreeMode.FORMED ? TreeMode.CHAOS : TreeMode.FORMED));
  }, []);

  const toggleGesture = useCallback(() => {
    if (gestureEnabled) {
      handleDisableGesture();
    } else {
      handleEnableGesture();
    }
  }, [gestureEnabled]);

  const handleClosestPhotoChange = (photoUrl: string | null) => {
    setClosestPhoto(photoUrl);
  };

  const handlePhotosUpload = (photos: string[]) => {
    setUploadedPhotos(photos);
  };

  const handleEnableGesture = () => {
    setIsEnablingGesture(true);
    setGestureError(null);
    setGestureEnabled(true);
  };

  const handleDisableGesture = () => {
    setGestureEnabled(false);
    setGestureError(null);
  };

  useKeyboardGestures({
    onToggleMode: toggleMode,
    onToggleGesture: toggleGesture,
    onShowHelp: () => setShowHelp((v) => !v),
    onRotateLeft: () => cameraApiRef.current?.rotate(-Math.PI / 12),
    onRotateRight: () => cameraApiRef.current?.rotate(Math.PI / 12),
    onResetCamera: () => cameraApiRef.current?.reset(),
  }, true);

  useTrackpadGestures({
    onPinch: (deltaFov) => cameraApiRef.current?.zoom(deltaFov),
    onThreeFingerTap: toggleMode,
  });

  const isIdlePaused = isSystemIdle && !gestureEnabled;
  const isPaused = isSystemPaused || isIdlePaused || isDocumentHidden || isWeHidden;
  const effectiveDpr = (isSystemPaused || isIdlePaused || isBlurred) ? 1 : [1, 2] as [number, number];

  const particleCount = settings?.particleDensity ?? 12000;
  const themePalette = getTheme(settings?.theme);

  return (
    <div
      className="w-full h-screen relative bg-gradient-to-b from-black via-[#020810] to-[#0D2833]"
      style={{
        background: isWallpaperEngine
          ? 'transparent'
          : `linear-gradient(to bottom, ${themePalette.night}, ${themePalette.night} 35%, ${themePalette.deep})`,
      }}
      onDoubleClick={(e) => {
        if ((e.target as HTMLElement).tagName !== 'CANVAS') return;
        toggleMode();
      }}
    >
      <ErrorBoundary>
        <Canvas
          dpr={effectiveDpr}
          frameloop={isPaused ? 'never' : 'always'}
          camera={{ position: CAMERA.INITIAL_POSITION, fov: CAMERA.FOV }}
          gl={{ antialias: false, stencil: false, alpha: isWallpaperEngine }}
          shadows
        >
          <Suspense fallback={null}>
            <Experience
              mode={mode}
              handPosition={handPosition}
              uploadedPhotos={uploadedPhotos}
              twoHandsDetected={twoHandsDetected}
              onClosestPhotoChange={handleClosestPhotoChange}
              isSystemPaused={isSystemPaused}
              particleCount={particleCount}
              postprocessing={settings?.postprocessing ?? true}
              theme={themePalette}
              controlsApiRef={cameraApiRef}
            />
          </Suspense>
        </Canvas>
      </ErrorBoundary>

      {!isWallpaperEngine && (
        <Loader
          containerStyles={{ background: '#000' }}
          innerStyles={{ width: '300px', height: '10px', background: '#333' }}
          barStyles={{ background: '#4FC3F7', height: '10px' }}
          dataStyles={{ color: '#4FC3F7', fontFamily: 'Cinzel' }}
        />
      )}

      {!isWallpaperEngine && (
        <UIOverlay
          mode={mode}
          onToggle={toggleMode}
          onPhotosUpload={handlePhotosUpload}
          hasPhotos={uploadedPhotos.length > 0}
          uploadedPhotos={uploadedPhotos}
          isSharedView={isSharedView}
          gestureEnabled={gestureEnabled}
          onEnableGesture={handleEnableGesture}
          onDisableGesture={handleDisableGesture}
          isEnablingGesture={isEnablingGesture}
          gestureError={gestureError}
          onOpenSettings={() => setShowSettings(true)}
        />
      )}

      {showSettings && !isWallpaperEngine && (
        <div className="absolute inset-0 z-[110] flex items-center justify-center bg-black/80 backdrop-blur-sm" onClick={() => setShowSettings(false)}>
          <div className="bg-[#020810]/95 border-2 border-[#4FC3F7] p-8 w-[min(30rem,90vw)] font-serif text-[#E0F4FF]" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-2xl mb-6 text-[#4FC3F7] font-bold">设置</h2>
            <div className="space-y-6 text-sm">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span>粒子密度</span>
                  <span className="text-[#4FC3F7] tabular-nums">{particleCount}</span>
                </div>
                <input
                  type="range"
                  min={6000}
                  max={24000}
                  step={2000}
                  value={particleCount}
                  onChange={(e) => setSetting('particleDensity', Number(e.target.value))}
                  className="w-full accent-[#4FC3F7]"
                />
                <p className="mt-2 text-xs text-[#4FC3F7]/60">低配设备建议 8000–12000</p>
              </div>

              <label className="flex items-center justify-between cursor-pointer">
                <span>后处理（辉光 / 暗角 / 噪点）</span>
                <input
                  type="checkbox"
                  checked={settings?.postprocessing ?? true}
                  onChange={(e) => setSetting('postprocessing', e.target.checked)}
                  className="w-4 h-4 accent-[#4FC3F7]"
                />
              </label>

              {isElectron && (
                <label className="flex items-center justify-between cursor-pointer">
                  <span>窗口置顶</span>
                  <input
                    type="checkbox"
                    checked={settings?.alwaysOnTop ?? true}
                    onChange={(e) => setSetting('alwaysOnTop', e.target.checked)}
                    className="w-4 h-4 accent-[#4FC3F7]"
                  />
                </label>
              )}
            </div>
            <div className="mt-8 flex items-center justify-between">
              <button
                onClick={() => {
                  setSetting('particleDensity', 12000);
                  setSetting('postprocessing', true);
                  setSetting('alwaysOnTop', true);
                }}
                className="px-4 py-2 border border-[#4FC3F7]/50 text-[#4FC3F7]/80 text-xs hover:bg-[#4FC3F7]/10 transition-colors"
              >
                恢复默认
              </button>
              <button
                onClick={() => setShowSettings(false)}
                className="px-6 py-2 border-2 border-[#4FC3F7] text-[#4FC3F7] text-sm hover:bg-[#4FC3F7] hover:text-black transition-colors"
              >
                关闭
              </button>
            </div>
            {isElectron && (
              <div className="mt-4 flex items-center justify-between text-xs">
                <button
                  onClick={handleCheckUpdate}
                  className="px-4 py-2 border border-[#4FC3F7]/50 text-[#4FC3F7]/80 hover:bg-[#4FC3F7]/10 transition-colors"
                >
                  检查更新
                </button>
                {updateStatus && <span className="text-[#4FC3F7]/60">{updateStatus}</span>}
              </div>
            )}
            <p className="mt-4 text-xs text-[#4FC3F7]/50">鼠标穿透请在系统托盘切换</p>
            {appVersion && (
              <p className="mt-1 text-xs text-[#4FC3F7]/40">Christmas Tree v{appVersion}</p>
            )}
          </div>
        </div>
      )}

      {showHelp && !isWallpaperEngine && (
        <div className="absolute inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm" onClick={() => setShowHelp(false)}>
          <div className="bg-[#020810]/95 border-2 border-[#4FC3F7] p-8 max-w-md font-serif text-[#E0F4FF]" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-2xl mb-4 text-[#4FC3F7] font-bold">键盘快捷键</h2>
            <ul className="space-y-2 text-sm">
              <li><kbd className="bg-black/60 px-2 py-1 border border-[#4FC3F7]/50">Space</kbd> — 切换圣诞树模式</li>
              <li><kbd className="bg-black/60 px-2 py-1 border border-[#4FC3F7]/50">Q</kbd> / <kbd className="bg-black/60 px-2 py-1 border border-[#4FC3F7]/50">←</kbd> — 左旋</li>
              <li><kbd className="bg-black/60 px-2 py-1 border border-[#4FC3F7]/50">W</kbd> / <kbd className="bg-black/60 px-2 py-1 border border-[#4FC3F7]/50">→</kbd> — 右旋</li>
              <li><kbd className="bg-black/60 px-2 py-1 border border-[#4FC3F7]/50">E</kbd> — 重置相机</li>
              <li><kbd className="bg-black/60 px-2 py-1 border border-[#4FC3F7]/50">F</kbd> — 切换手势控制</li>
              <li><kbd className="bg-black/60 px-2 py-1 border border-[#4FC3F7]/50">?</kbd> — 显示/隐藏帮助</li>
            </ul>
            <h3 className="text-lg mt-6 mb-2 text-[#4FC3F7] font-bold">触控板</h3>
            <ul className="space-y-2 text-sm">
              <li>双指捏合 — 缩放视野（FOV）</li>
              <li>三指轻点 — 切换圣诞树模式（触屏或支持触摸上报的触控板）</li>
            </ul>
            <p className="mt-4 text-xs text-[#4FC3F7]/70">按任意键或点击关闭</p>
          </div>
        </div>
      )}

      {isLoadingShare && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80">
          <div className="text-[#4FC3F7] font-serif text-xl">
            Loading shared photos...
          </div>
        </div>
      )}

      {gestureEnabled && (
        <div
          className="absolute bottom-4 right-4 pointer-events-none z-50"
          style={{ zIndex: LAYERS.CAMERA_PREVIEW }}
        >
          <video
            ref={videoRef}
            className="w-24 h-16 rounded border-2 border-[#4FC3F7]/50 object-cover"
            style={{ transform: 'scaleX(-1)' }}
          />
          <div className="text-center text-[#4FC3F7] text-xs font-serif mt-1">
            {handPosition.detected ? (twoHandsDetected ? '✓ Two hands' : 'Tracking...') : 'No hand'}
          </div>
        </div>
      )}

      {closestPhoto && (
        <div
          className="fixed inset-0 flex items-center justify-center pointer-events-none animate-fade-in"
          style={{ zIndex: LAYERS.POLAROID_DISPLAY }}
        >
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm"></div>

          <div className="relative z-50 transform transition-all duration-500 ease-out animate-scale-in">
            <div className="bg-white p-4 pb-8 shadow-2xl" style={{ width: '60vmin', maxWidth: '600px' }}>
              <div className="absolute top-0 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-12 h-6 bg-gradient-to-b from-[#4FC3F7] to-[#2196F3] rounded-sm shadow-lg"></div>
              <img
                src={closestPhoto}
                alt="Selected Memory"
                className="w-full aspect-square object-cover"
              />
              <div className="text-center mt-4 font-serif text-gray-700 text-lg">
                Happy Memories
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}