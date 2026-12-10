import { useEffect, useRef, useState } from 'react';
import type { HandLandmarker } from '@mediapipe/tasks-vision';
import { GESTURE } from '../constants';

export interface HandPositionData {
  x: number;
  y: number;
  detected: boolean;
}

export interface GestureState {
  handPosition: HandPositionData;
  twoHandsDetected: boolean;
  gestureError: string | null;
  isGestureReady: boolean;
}

interface UseGestureControllerOptions {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  enabled: boolean;
  onError?: (message: string | null) => void;
}

export function useGestureController({ videoRef, enabled, onError }: UseGestureControllerOptions): GestureState {
  const stateRef = useRef({
    videoRef,
    enabled,
    onError,
    handLandmarkerRef: null as HandLandmarker | null,
    rafId: null as number | null,
    lastTwoHands: false,
    stableFrames: 0,
    lastEmitTwoHands: false,
    modelsLoaded: false,
    cancelled: false,
  });

  stateRef.current.videoRef = videoRef;
  stateRef.current.enabled = enabled;
  stateRef.current.onError = onError;

  const [handPosition, setHandPosition] = useState<HandPositionData>({ x: 0.5, y: 0.5, detected: false });
  const [twoHandsDetected, setTwoHandsDetected] = useState(false);
  const [gestureError, setGestureError] = useState<string | null>(null);
  const [isGestureReady, setIsGestureReady] = useState(false);

  useEffect(() => {
    const s = stateRef.current;
    s.enabled = enabled;

    if (!enabled) {
      s.cancelled = true;
      if (s.rafId !== null) {
        cancelAnimationFrame(s.rafId);
        s.rafId = null;
      }
      s.handLandmarkerRef?.close();
      s.handLandmarkerRef = null;
      const v = videoRef.current;
      if (v && v.srcObject) {
        const stream = v.srcObject as MediaStream;
        stream.getTracks().forEach((t) => t.stop());
        v.srcObject = null;
      }
      s.modelsLoaded = false;
      setIsGestureReady(false);
      setHandPosition({ x: 0.5, y: 0.5, detected: false });
      setTwoHandsDetected(false);
      return;
    }

    s.cancelled = false;

    const emitError = (msg: string | null) => {
      setGestureError(msg);
      s.onError?.(msg);
    };

    const waitVideoReady = (video: HTMLVideoElement): Promise<void> => {
      return new Promise((resolve, reject) => {
        if (video.readyState >= 2) { resolve(); return; }
        const onReady = () => { cleanup(); resolve(); };
        const onErrorEvt = () => { cleanup(); reject(new Error('video load error')); };
        const cleanup = () => {
          video.removeEventListener('loadeddata', onReady);
          video.removeEventListener('error', onErrorEvt);
        };
        video.addEventListener('loadeddata', onReady);
        video.addEventListener('error', onErrorEvt);
        setTimeout(() => { cleanup(); reject(new Error('video timeout')); }, 5000);
      });
    };

    const startDetectionLoop = () => {
      const loop = () => {
        if (s.cancelled || !s.enabled) return;
        s.rafId = requestAnimationFrame(loop);

        const v = s.videoRef.current;
        const hl = s.handLandmarkerRef;
        if (!v || !hl) return;
        if (v.readyState < 2) return;

        try {
          const hands = hl.detect(v);
          if (hands.landmarks && hands.landmarks.length > 0) {
            const first = hands.landmarks[0];
            const wrist = first[0];
            const indexTip = first[8];
            const midX = (wrist.x + indexTip.x) / 2;
            const midY = (wrist.y + indexTip.y) / 2;

            setHandPosition({ x: midX, y: midY, detected: true });

            const nowTwo = hands.landmarks.length >= 2;
            if (nowTwo) {
              s.stableFrames = s.lastTwoHands ? s.stableFrames + 1 : 1;
            } else {
              s.stableFrames = 0;
            }
            s.lastTwoHands = nowTwo;

            if (s.stableFrames >= GESTURE.CONFIDENCE_FRAMES) {
              if (!s.lastEmitTwoHands) {
                s.lastEmitTwoHands = true;
                setTwoHandsDetected(true);
              }
            } else if (s.stableFrames === 0) {
              if (s.lastEmitTwoHands) {
                s.lastEmitTwoHands = false;
                setTwoHandsDetected(false);
              }
            }
          } else {
            setHandPosition((p) => ({ ...p, detected: false }));
            if (s.lastEmitTwoHands) {
              s.lastEmitTwoHands = false;
              setTwoHandsDetected(false);
            }
            s.lastTwoHands = false;
            s.stableFrames = 0;
          }
        } catch (err) {
          console.warn('Hand detection error:', err);
        }
      };
      loop();
    };

    const init = async () => {
      try {
        emitError(null);

        const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision');
        const vision = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.9/wasm'
        );
        if (s.cancelled || !s.enabled) return;

        const hl = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
            delegate: 'CPU',
          },
          numHands: 2,
          runningMode: 'VIDEO',
        });
        if (s.cancelled || !s.enabled) { hl.close(); return; }
        s.handLandmarkerRef = hl;
        s.modelsLoaded = true;

        if (!navigator.mediaDevices?.getUserMedia) {
          emitError('Webcam not supported');
          return;
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: GESTURE.WEBCAM_WIDTH },
            height: { ideal: GESTURE.WEBCAM_HEIGHT },
            facingMode: 'user',
          },
          audio: false,
        });
        if (s.cancelled || !s.enabled) { stream.getTracks().forEach((t) => t.stop()); return; }

        const video = videoRef.current;
        if (!video) { stream.getTracks().forEach((t) => t.stop()); return; }

        video.srcObject = stream;
        video.muted = true;
        video.playsInline = true;
        video.setAttribute('playsinline', '');

        await waitVideoReady(video);
        if (s.cancelled || !s.enabled) return;

        await video.play();
        if (s.cancelled || !s.enabled) return;

        setIsGestureReady(true);
        startDetectionLoop();
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.warn('Gesture init failed:', msg);
        emitError(msg.includes('Permission') || msg.includes('denied')
          ? 'Webcam permission denied'
          : `Gesture control failed: ${msg}`);
      }
    };

    init();

    return () => {
      s.cancelled = true;
      if (s.rafId !== null) {
        cancelAnimationFrame(s.rafId);
        s.rafId = null;
      }
      s.handLandmarkerRef?.close();
      s.handLandmarkerRef = null;
      const v = videoRef.current;
      if (v && v.srcObject) {
        try {
          const stream = v.srcObject as MediaStream;
          stream.getTracks().forEach((t) => t.stop());
        } catch {}
        v.srcObject = null;
      }
      setIsGestureReady(false);
    };
  }, [enabled]);

  return { handPosition, twoHandsDetected, gestureError, isGestureReady };
}