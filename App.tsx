import React, { useState, Suspense, useEffect, useRef, useCallback } from 'react';
import { Canvas } from '@react-three/fiber';
import { Loader } from '@react-three/drei';
import { Experience } from './components/Experience';
import { UIOverlay } from './components/UIOverlay';
import { useGestureController } from './components/GestureController';
import { TreeMode, type CameraControlsApi } from './types';
import { CAMERA, LAYERS } from './constants';
import { useWallpaperMode } from './src/hooks/useWallpaperMode';
import { useDesktopBridge } from './src/hooks/useDesktopBridge';
import { useKeyboardGestures } from './src/hooks/useKeyboardGestures';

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

  const videoRef = useRef<HTMLVideoElement>(null);
  const cameraApiRef = useRef<CameraControlsApi | null>(null);

  const { isWallpaperEngine, isElectron } = useWallpaperMode();
  const { settings } = useDesktopBridge();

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

  const effectiveDpr = isSystemPaused ? 1 : [1, settings?.particleDensity ? 2 : 2] as [number, number];

  const particleCount = settings?.particleDensity || 12000;

  return (
    <div
      className="w-full h-screen relative bg-gradient-to-b from-black via-[#020810] to-[#0D2833]"
      style={{ background: isWallpaperEngine ? 'transparent' : undefined }}
      onDoubleClick={(e) => {
        if ((e.target as HTMLElement).tagName !== 'CANVAS') return;
        toggleMode();
      }}
    >
      <ErrorBoundary>
        <Canvas
          dpr={effectiveDpr}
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
        />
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