import React, { useState, Suspense, useEffect, useRef, useCallback } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { Loader } from '@react-three/drei';
import { Experience } from './components/Experience';
import { UIOverlay } from './components/UIOverlay';
import { useGestureController } from './components/GestureController';
import { TreeMode, type CameraControlsApi } from './types';
import { CAMERA, LAYERS, getTheme, withAlpha } from './constants';
import { resolveScene } from './scenes/festival';
import { SCENE_LIST } from './scenes/registry';
import { CITY_GROUPS, DEFAULT_CITY_ID } from './scenes/cities';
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
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 text-[var(--accent)] font-serif p-8 text-center">
          <div>
            <h2 className="text-2xl mb-2">Something went wrong</h2>
            <p className="opacity-70">A resource failed to load (likely a missing image). Check the console for details.</p>
            <button
              onClick={() => this.setState({ hasError: false })}
              className="mt-4 px-4 py-2 border border-[var(--accent)] hover:bg-[var(--accent)] hover:text-black transition-colors"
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

function FrameLimiter({ fps, enabled }: { fps: number | null; enabled: boolean }) {
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    if (!enabled || !fps) return;
    const interval = 1000 / fps;
    let raf = 0;
    let last = 0;
    const loop = (time: number) => {
      raf = requestAnimationFrame(loop);
      if (!last) {
        last = time;
        invalidate();
        return;
      }
      const elapsed = time - last;
      if (elapsed >= interval) {
        last = time - (elapsed % interval);
        invalidate();
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [fps, enabled, invalidate]);

  return null;
}

const MAX_DROP_PHOTOS = 50;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

async function collectFilesFromEntry(entry: any, files: File[]): Promise<void> {
  if (!entry) return;
  if (entry.isFile) {
    await new Promise<void>((resolve) => {
      entry.file((file: File) => { files.push(file); resolve(); }, () => resolve());
    });
    return;
  }
  if (entry.isDirectory) {
    const reader = entry.createReader();
    for (;;) {
      const batch: any[] = await new Promise((resolve) => reader.readEntries(resolve, () => resolve([])));
      if (!batch.length) break;
      for (const child of batch) await collectFilesFromEntry(child, files);
    }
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
  const [isDragging, setIsDragging] = useState(false);
  const [weProps, setWeProps] = useState<{
    theme?: string;
    scene?: string;
    sceneText?: string;
    city?: string;
    particleDensity?: number;
    frameRate?: string;
    gestureMode?: string;
    enableCamera?: boolean;
    enableAudio?: boolean;
  }>({});
  const [appVersion, setAppVersion] = useState('');
  const [updateStatus, setUpdateStatus] = useState('');
  const [sceneClock, setSceneClock] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setSceneClock(new Date()), 10 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, []);

  const videoRef = useRef<HTMLVideoElement>(null);
  const cameraApiRef = useRef<CameraControlsApi | null>(null);

  const { isWallpaperEngine, isElectron } = useWallpaperMode();
  const { settings, setSetting } = useDesktopBridge();
  const gestureMode = weProps.gestureMode ?? settings?.gestureMode ?? 'all';

  const handleGestureError = useCallback((message: string | null) => {
    setGestureError(message);
    setIsEnablingGesture(false);
  }, []);

  const { handPosition, twoHandsDetected } = useGestureController({
    videoRef,
    enabled: gestureEnabled && (gestureMode === 'all' || gestureMode === 'camera'),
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
    if (!isWallpaperEngine) return;

    const listener = {
      applyUserProperties(properties: Record<string, { value?: unknown }> = {}) {
        const next: typeof weProps = {};
        if (properties.theme) next.theme = String(properties.theme.value ?? 'iceBlue');
        if (properties.scene) next.scene = String(properties.scene.value ?? 'auto');
        if (properties.sceneText) next.sceneText = String(properties.sceneText.value ?? 'LOVE');
        if (properties.city) next.city = String(properties.city.value ?? DEFAULT_CITY_ID);
        if (properties.particleDensity) next.particleDensity = Number(properties.particleDensity.value);
        if (properties.frameRate) next.frameRate = String(properties.frameRate.value ?? 'unlimited');
        if (properties.gestureMode) next.gestureMode = String(properties.gestureMode.value ?? 'all');
        if (properties.enableCamera) next.enableCamera = Boolean(properties.enableCamera.value);
        if (properties.enableAudio) next.enableAudio = Boolean(properties.enableAudio.value);
        if (Object.keys(next).length > 0) {
          setWeProps((prev) => ({ ...prev, ...next }));
        }

        if (properties.photoUrls) {
          const raw = String(properties.photoUrls.value ?? '');
          const urls = raw
            .split(/[\s,]+/)
            .map((item) => item.trim())
            .filter(Boolean)
            .slice(0, 50);
          setUploadedPhotos(urls);
        }

        if (properties.enableCamera) {
          setGestureEnabled(Boolean(properties.enableCamera.value));
        }
      },
    };

    (window as any).wallpaperPropertyListener = listener;
    return () => {
      if ((window as any).wallpaperPropertyListener === listener) {
        delete (window as any).wallpaperPropertyListener;
      }
    };
  }, [isWallpaperEngine]);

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
    (window as any).electronAPI?.syncPhotos?.(photos);
  };

  const handleDragOver = (e: React.DragEvent) => {
    if (!e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node)) setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files: File[] = [];
    const items = Array.from(e.dataTransfer.items ?? []);
    const entries = items
      .map((item) => (item.kind === 'file' ? item.webkitGetAsEntry?.() : null))
      .filter(Boolean);

    if (entries.length > 0) {
      for (const entry of entries) {
        await collectFilesFromEntry(entry, files);
      }
    } else {
      files.push(...Array.from(e.dataTransfer.files ?? []));
    }

    const images = files.filter((file) => file.type.startsWith('image/')).slice(0, MAX_DROP_PHOTOS);
    if (images.length === 0) return;

    const urls = await Promise.all(images.map(readFileAsDataUrl));
    handlePhotosUpload(urls);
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
  }, gestureMode === 'all' || gestureMode === 'keyboard');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyQ') {
        e.preventDefault();
        (window as any).electronAPI?.quitApp?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useTrackpadGestures({
    onPinch: (deltaFov) => cameraApiRef.current?.zoom(deltaFov),
    onThreeFingerTap: toggleMode,
    enabled: gestureMode === 'all' || gestureMode === 'mouse',
  });

  const isIdlePaused = isSystemIdle && !gestureEnabled;
  const isPaused = isSystemPaused || isIdlePaused || isDocumentHidden || isWeHidden;
  const effectiveDpr = (isSystemPaused || isIdlePaused || isBlurred) ? 1 : [1, 2] as [number, number];
  const frameRate = weProps.frameRate ?? settings?.frameRate ?? 'unlimited';
  const fpsLimit = frameRate === '30' ? 30 : frameRate === '60' ? 60 : null;
  const canvasFrameloop: 'never' | 'demand' | 'always' = isPaused
    ? 'never'
    : fpsLimit
      ? 'demand'
      : 'always';

  const particleCount = weProps.particleDensity ?? settings?.particleDensity ?? 12000;
  const urlScene = typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('scene')
    : null;
  const sceneSetting = urlScene ?? weProps.scene ?? settings?.scene ?? 'auto';
  const sceneId = resolveScene(sceneSetting, sceneClock);
  const sceneText = weProps.sceneText ?? settings?.sceneText ?? 'LOVE';
  const cityId = weProps.city ?? settings?.city ?? DEFAULT_CITY_ID;
  const audioEnabled = weProps.enableAudio ?? settings?.audioEnabled ?? false;
  const themePalette = getTheme(weProps.theme ?? settings?.theme);
  const accent = themePalette.accent;
  const uiThemeVars = {
    '--accent': accent,
    '--accent-strong': themePalette.ice,
    '--accent-10': withAlpha(accent, 0.1),
    '--accent-20': withAlpha(accent, 0.2),
    '--accent-30': withAlpha(accent, 0.3),
    '--accent-40': withAlpha(accent, 0.4),
    '--accent-50': withAlpha(accent, 0.5),
    '--accent-60': withAlpha(accent, 0.6),
    '--accent-70': withAlpha(accent, 0.7),
    '--accent-80': withAlpha(accent, 0.8),
    '--fg': themePalette.silver,
    '--fg-50': withAlpha(themePalette.silver, 0.5),
    '--panel': withAlpha(themePalette.night, 0.95),
  } as React.CSSProperties;

  return (
    <div
      className="w-full h-screen relative ui-themed bg-gradient-to-b from-black via-[#020810] to-[#0D2833]"
      data-frame-rate={frameRate}
      data-theme={weProps.theme ?? settings?.theme ?? 'iceBlue'}
      data-scene={sceneId}
      style={{
        ...uiThemeVars,
        background: isWallpaperEngine
          ? 'transparent'
          : `linear-gradient(to bottom, ${themePalette.night}, ${themePalette.night} 35%, ${themePalette.deep})`,
      }}
      onDoubleClick={(e) => {
        if ((e.target as HTMLElement).tagName !== 'CANVAS') return;
        toggleMode();
      }}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <ErrorBoundary>
        <Canvas
          dpr={effectiveDpr}
          frameloop={canvasFrameloop}
          camera={{ position: CAMERA.INITIAL_POSITION, fov: CAMERA.FOV }}
          gl={{ antialias: false, stencil: false, alpha: isWallpaperEngine }}
          shadows
        >
          <FrameLimiter fps={fpsLimit} enabled={!isPaused} />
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
              sceneId={sceneId}
              sceneText={sceneText}
              cityId={cityId}
              audioEnabled={audioEnabled}
              mouseGesturesEnabled={gestureMode === 'all' || gestureMode === 'mouse'}
              frameRateLimited={fpsLimit !== null}
              controlsApiRef={cameraApiRef}
            />
          </Suspense>
        </Canvas>
      </ErrorBoundary>

      {!isWallpaperEngine && (
        <Loader
          containerStyles={{ background: '#000' }}
          innerStyles={{ width: '300px', height: '10px', background: '#333' }}
          barStyles={{ background: accent, height: '10px' }}
          dataStyles={{ color: accent, fontFamily: 'Cinzel' }}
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

      {isDragging && !isWallpaperEngine && (
        <div className="absolute inset-0 z-[115] flex items-center justify-center pointer-events-none">
          <div className="absolute inset-4 border-4 border-dashed border-[var(--accent)] bg-black/40" />
          <p className="relative text-[var(--accent)] font-serif text-2xl tracking-wider">
            松开以载入照片文件夹
          </p>
        </div>
      )}

      {showSettings && !isWallpaperEngine && (
        <div className="absolute inset-0 z-[110] flex items-center justify-center bg-black/80 backdrop-blur-sm" onClick={() => setShowSettings(false)}>
          <div className="bg-[var(--panel)] border-2 border-[var(--accent)] p-8 w-[min(32rem,92vw)] max-h-[88vh] overflow-y-auto font-serif text-[var(--fg)]" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-2xl mb-6 text-[var(--accent)] font-bold">设置</h2>
            <div className="space-y-6 text-sm">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span>粒子密度</span>
                  <span className="text-[var(--accent)] tabular-nums">{particleCount}</span>
                </div>
                <input
                  type="range"
                  min={3000}
                  max={24000}
                  step={1000}
                  value={particleCount}
                  onChange={(e) => setSetting('particleDensity', Number(e.target.value))}
                  className="w-full accent-[var(--accent)]"
                />
                <p className="mt-2 text-xs text-[var(--accent-60)]">低配设备建议 3000–8000</p>
              </div>

              <label className="flex items-center justify-between gap-4">
                <span>场景</span>
                <select
                  value={settings?.scene ?? 'auto'}
                  onChange={(e) => setSetting('scene', e.target.value)}
                  className="bg-black/60 border border-[var(--accent-50)] text-[var(--accent)] px-2 py-1 text-sm"
                >
                  <option value="auto">自动（按节日）</option>
                  {SCENE_LIST.map((scene) => (
                    <option key={scene.id} value={scene.id}>{scene.name}</option>
                  ))}
                </select>
              </label>

              <label className="flex items-center justify-between gap-4">
                <span>城市（天际线）</span>
                <select
                  value={settings?.city ?? DEFAULT_CITY_ID}
                  onChange={(e) => setSetting('city', e.target.value)}
                  className="bg-black/60 border border-[var(--accent-50)] text-[var(--accent)] px-2 py-1 text-sm max-w-[14rem]"
                >
                  {CITY_GROUPS.map((group) => (
                    <optgroup key={group.region} label={group.region}>
                      {group.cities.map((city) => (
                        <option key={city.id} value={city.id}>{city.name} · {city.landmark.label}</option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>

              <label className="flex items-center justify-between gap-4">
                <span>场景文字</span>
                <input
                  type="text"
                  maxLength={16}
                  value={settings?.sceneText ?? 'LOVE'}
                  onChange={(e) => setSetting('sceneText', e.target.value)}
                  className="w-40 bg-black/60 border border-[var(--accent-50)] text-[var(--accent)] px-2 py-1 text-sm text-right"
                />
              </label>

              <label className="flex items-center justify-between gap-4">
                <span>手势模式</span>
                <select
                  value={settings?.gestureMode ?? 'all'}
                  onChange={(e) => setSetting('gestureMode', e.target.value)}
                  className="bg-black/60 border border-[var(--accent-50)] text-[var(--accent)] px-2 py-1 text-sm"
                >
                  <option value="all">全部开启</option>
                  <option value="camera">仅摄像头</option>
                  <option value="mouse">仅鼠标</option>
                  <option value="keyboard">仅键盘</option>
                  <option value="none">全部关闭</option>
                </select>
              </label>

              <label className="flex items-center justify-between gap-4">
                <span>颜色主题</span>
                <select
                  value={settings?.theme ?? 'iceBlue'}
                  onChange={(e) => setSetting('theme', e.target.value)}
                  className="bg-black/60 border border-[var(--accent-50)] text-[var(--accent)] px-2 py-1 text-sm"
                >
                  <option value="iceBlue">冰蓝银白</option>
                  <option value="goldRed">金红圣诞</option>
                  <option value="sapphire">深蓝夜空</option>
                </select>
              </label>

              <label className="flex items-center justify-between gap-4">
                <span>帧率上限</span>
                <select
                  value={settings?.frameRate ?? 'unlimited'}
                  onChange={(e) => setSetting('frameRate', e.target.value)}
                  className="bg-black/60 border border-[var(--accent-50)] text-[var(--accent)] px-2 py-1 text-sm"
                >
                  <option value="unlimited">不限</option>
                  <option value="60">60 FPS</option>
                  <option value="30">30 FPS</option>
                </select>
              </label>

              <label className="flex items-center justify-between cursor-pointer">
                <span>后处理（辉光 / 暗角 / 噪点）</span>
                <input
                  type="checkbox"
                  checked={settings?.postprocessing ?? true}
                  onChange={(e) => setSetting('postprocessing', e.target.checked)}
                  className="w-4 h-4 accent-[var(--accent)]"
                />
              </label>

              <label className="flex items-center justify-between cursor-pointer gap-4">
                <span className="flex flex-col">
                  <span>麦克风律动（实验）</span>
                  <span className="text-xs text-[var(--accent-50)]">仅本地频谱分析，不录音、不回放</span>
                </span>
                <input
                  type="checkbox"
                  checked={settings?.audioEnabled ?? false}
                  onChange={(e) => setSetting('audioEnabled', e.target.checked)}
                  className="w-4 h-4 accent-[var(--accent)]"
                />
              </label>

              {isElectron && (
                <label className="flex items-center justify-between cursor-pointer">
                  <span>窗口置顶</span>
                  <input
                    type="checkbox"
                    checked={settings?.alwaysOnTop ?? true}
                    onChange={(e) => setSetting('alwaysOnTop', e.target.checked)}
                    className="w-4 h-4 accent-[var(--accent)]"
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
                  setSetting('audioEnabled', false);
                  setSetting('gestureMode', 'all');
                  setSetting('theme', 'iceBlue');
                  setSetting('scene', 'auto');
                  setSetting('sceneText', 'LOVE');
                  setSetting('city', DEFAULT_CITY_ID);
                  setSetting('frameRate', 'unlimited');
                }}
                className="px-4 py-2 border border-[var(--accent-50)] text-[var(--accent-80)] text-xs hover:bg-[var(--accent-10)] transition-colors"
              >
                恢复默认
              </button>
              <button
                onClick={() => setShowSettings(false)}
                className="px-6 py-2 border-2 border-[var(--accent)] text-[var(--accent)] text-sm hover:bg-[var(--accent)] hover:text-black transition-colors"
              >
                关闭
              </button>
            </div>
            <div className="mt-6 pt-4 border-t border-[var(--accent-30)] text-xs space-y-1">
              <p className="text-[var(--accent-70)]">关于</p>
              <p className="text-[var(--accent-50)]">Live Memory Wallpaper{appVersion ? ` v${appVersion}` : ''} · 受控动态壁纸</p>
              <p className="text-[var(--accent-40)]">Copyright © 2026</p>
              {isElectron && (
                <button
                  onClick={() => (window as any).electronAPI?.openExternal?.('https://github.com/Kevin-CC518/live-memory-wallpaper')}
                  className="text-[var(--accent)] underline underline-offset-2 hover:text-[var(--fg)]"
                >
                  项目主页
                </button>
              )}
              <p className="text-[var(--accent-50)]">鼠标穿透请在系统托盘切换</p>
            </div>
            {isElectron && (
              <div className="mt-4 flex items-center justify-between text-xs">
                <div className="flex items-center gap-3">
                  <button
                    onClick={handleCheckUpdate}
                    className="px-4 py-2 border border-[var(--accent-50)] text-[var(--accent-80)] hover:bg-[var(--accent-10)] transition-colors"
                  >
                    检查更新
                  </button>
                  {updateStatus && <span className="text-[var(--accent-60)]">{updateStatus}</span>}
                </div>
                <button
                  onClick={() => (window as any).electronAPI?.quitApp?.()}
                  className="px-4 py-2 border border-red-500/60 text-red-400 hover:bg-red-500/20 transition-colors"
                >
                  退出应用
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {showHelp && !isWallpaperEngine && (
        <div className="absolute inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm" onClick={() => setShowHelp(false)}>
          <div className="bg-[var(--panel)] border-2 border-[var(--accent)] p-8 max-w-md font-serif text-[var(--fg)]" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-2xl mb-4 text-[var(--accent)] font-bold">键盘快捷键</h2>
            <ul className="space-y-2 text-sm">
              <li><kbd className="bg-black/60 px-2 py-1 border border-[var(--accent-50)]">Space</kbd> — 切换圣诞树模式</li>
              <li><kbd className="bg-black/60 px-2 py-1 border border-[var(--accent-50)]">Q</kbd> / <kbd className="bg-black/60 px-2 py-1 border border-[var(--accent-50)]">←</kbd> — 左旋</li>
              <li><kbd className="bg-black/60 px-2 py-1 border border-[var(--accent-50)]">W</kbd> / <kbd className="bg-black/60 px-2 py-1 border border-[var(--accent-50)]">→</kbd> — 右旋</li>
              <li><kbd className="bg-black/60 px-2 py-1 border border-[var(--accent-50)]">E</kbd> — 重置相机</li>
              <li><kbd className="bg-black/60 px-2 py-1 border border-[var(--accent-50)]">F</kbd> — 切换手势控制</li>
              <li><kbd className="bg-black/60 px-2 py-1 border border-[var(--accent-50)]">?</kbd> — 显示/隐藏帮助</li>
              <li><kbd className="bg-black/60 px-2 py-1 border border-[var(--accent-50)]">Ctrl</kbd> + <kbd className="bg-black/60 px-2 py-1 border border-[var(--accent-50)]">Q</kbd> — 退出应用</li>
            </ul>
            <h3 className="text-lg mt-6 mb-2 text-[var(--accent)] font-bold">触控板</h3>
            <ul className="space-y-2 text-sm">
              <li>双指捏合 — 缩放视野（FOV）</li>
              <li>三指轻点 — 切换圣诞树模式（触屏或支持触摸上报的触控板）</li>
            </ul>
            <p className="mt-4 text-xs text-[var(--accent-70)]">按任意键或点击关闭</p>
          </div>
        </div>
      )}

      {isLoadingShare && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80">
          <div className="text-[var(--accent)] font-serif text-xl">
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
            className="w-24 h-16 rounded border-2 border-[var(--accent-50)] object-cover"
            style={{ transform: 'scaleX(-1)' }}
          />
          <div className="text-center text-[var(--accent)] text-xs font-serif mt-1">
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
              <div
                className="absolute top-0 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-12 h-6 rounded-sm shadow-lg"
                style={{
                  background: `linear-gradient(to bottom, ${themePalette.accent}, ${themePalette.ice})`,
                }}
              ></div>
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