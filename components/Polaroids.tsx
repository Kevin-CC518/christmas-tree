import React, { useMemo, useRef, useState, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import { TreeMode } from '../types';
import { POLAROIDS } from '../constants';

interface PolaroidsProps {
  mode: TreeMode;
  uploadedPhotos: string[];
  twoHandsDetected: boolean;
  onClosestPhotoChange?: (photoUrl: string | null) => void;
}

interface PhotoData {
  id: number;
  url: string;
  chaosPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  speed: number;
}

interface CachedTexture {
  texture: THREE.Texture;
  lastUsed: number;
  refs: number;
}

interface PendingLoad {
  onLoad: (texture: THREE.Texture) => void;
  onError: () => void;
  cancelled: boolean;
}

const MAX_CACHED_TEXTURES = 50;
const textureCache = new Map<string, CachedTexture>();
const pendingLoads = new Map<string, PendingLoad[]>();

function evictTextures() {
  while (textureCache.size > MAX_CACHED_TEXTURES) {
    let oldestKey: string | null = null;
    let oldest = Infinity;
    for (const [key, entry] of textureCache) {
      if (entry.refs > 0) continue;
      if (entry.lastUsed < oldest) {
        oldest = entry.lastUsed;
        oldestKey = key;
      }
    }
    if (!oldestKey) break;
    textureCache.get(oldestKey)?.texture.dispose();
    textureCache.delete(oldestKey);
  }
}

export function acquireTexture(
  url: string,
  onLoad: (texture: THREE.Texture) => void,
  onError: () => void
): () => void {
  const cached = textureCache.get(url);
  if (cached) {
    cached.refs++;
    cached.lastUsed = performance.now();
    onLoad(cached.texture);
    let released = false;
    return () => {
      if (released) return;
      released = true;
      releaseTexture(url);
    };
  }

  let released = false;
  let stored = false;
  const entry: PendingLoad = {
    cancelled: false,
    onLoad: (texture) => {
      stored = true;
      onLoad(texture);
    },
    onError,
  };
  const pending = pendingLoads.get(url);
  if (pending) {
    pending.push(entry);
  } else {
    pendingLoads.set(url, [entry]);
    const loader = new THREE.TextureLoader();
    loader.load(
      url,
      (loadedTex) => {
        loadedTex.colorSpace = THREE.SRGBColorSpace;
        const waiters = (pendingLoads.get(url) ?? []).filter((waiter) => !waiter.cancelled);
        pendingLoads.delete(url);
        if (waiters.length === 0) {
          loadedTex.dispose();
          return;
        }
        textureCache.set(url, { texture: loadedTex, lastUsed: performance.now(), refs: waiters.length });
        evictTextures();
        waiters.forEach((waiter) => waiter.onLoad(loadedTex));
      },
      undefined,
      (err) => {
        console.warn(`Failed to load image: ${url}`, err);
        const waiters = (pendingLoads.get(url) ?? []).filter((waiter) => !waiter.cancelled);
        pendingLoads.delete(url);
        waiters.forEach((waiter) => waiter.onError());
      }
    );
  }

  return () => {
    if (released) return;
    released = true;
    if (stored) {
      releaseTexture(url);
      return;
    }
    entry.cancelled = true;
    const waiters = pendingLoads.get(url);
    if (waiters) {
      const remaining = waiters.filter((waiter) => !waiter.cancelled);
      if (remaining.length > 0) pendingLoads.set(url, remaining);
    }
  };
}

function releaseTexture(url: string) {
  const cached = textureCache.get(url);
  if (!cached) return;
  cached.refs = Math.max(0, cached.refs - 1);
  cached.lastUsed = performance.now();
  evictTextures();
}

interface PolaroidItemMeshProps {
  data: PhotoData;
  mode: TreeMode;
}

const PolaroidItemMesh: React.FC<PolaroidItemMeshProps> = ({ data, mode }) => {
  const groupRef = useRef<THREE.Group>(null);
  const [texture, setTexture] = useState<THREE.Texture | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const release = acquireTexture(
      data.url,
      (loadedTex) => {
        if (cancelled) return;
        setTexture(loadedTex);
        setError(false);
      },
      () => {
        if (cancelled) return;
        setError(true);
      }
    );
    return () => {
      cancelled = true;
      release();
    };
  }, [data.url]);

  const swayOffset = useMemo(() => Math.random() * 100, []);
  const dummyObj = useMemo(() => new THREE.Object3D(), []);
  const eulerTmp = useMemo(() => new THREE.Euler(), []);

  useFrame((state, delta) => {
    if (!groupRef.current) return;

    const isFormed = mode === TreeMode.FORMED;
    const time = state.clock.elapsedTime;
    const step = delta * data.speed;

    const targetPos = isFormed ? data.targetPos : data.chaosPos;
    groupRef.current.position.lerp(targetPos, step);

    dummyObj.position.copy(groupRef.current.position);

    if (isFormed) {
      dummyObj.lookAt(0, groupRef.current.position.y, 0);
      dummyObj.rotateY(Math.PI);
      groupRef.current.quaternion.slerp(dummyObj.quaternion, step);

      const e = eulerTmp.setFromQuaternion(groupRef.current.quaternion);
      const swayAngle = Math.sin(time * 2.0 + swayOffset) * 0.08;
      const tiltAngle = Math.cos(time * 1.5 + swayOffset) * 0.05;
      groupRef.current.rotation.z = e.z + swayAngle * 0.05;
      groupRef.current.rotation.x = e.x + tiltAngle * 0.05;
    } else {
      dummyObj.lookAt(0, 9, 20);
      groupRef.current.quaternion.slerp(dummyObj.quaternion, delta * 3);

      const e = eulerTmp.setFromQuaternion(groupRef.current.quaternion);
      const wobbleX = Math.sin(time * 1.5 + swayOffset) * 0.03;
      const wobbleZ = Math.cos(time * 1.2 + swayOffset) * 0.03;
      groupRef.current.rotation.x = e.x + wobbleX;
      groupRef.current.rotation.z = e.z + wobbleZ;
    }
  });

  return (
    <group ref={groupRef}>
      <mesh position={[0, 1.2, -0.1]}>
        <cylinderGeometry args={[0.005, 0.005, 1.5]} />
        <meshStandardMaterial color="#4FC3F7" metalness={1} roughness={0.2} transparent opacity={0.6} />
      </mesh>

      <group position={[0, 0, 0]}>
        <mesh position={[0, 0, 0]}>
          <boxGeometry args={[1.2, 1.5, 0.02]} />
          <meshStandardMaterial color="#fdfdfd" roughness={0.8} />
        </mesh>

        <mesh position={[0, 0.15, 0.025]}>
          <planeGeometry args={[1.0, 1.0]} />
          {texture && !error ? (
            <meshBasicMaterial map={texture} />
          ) : (
            <meshStandardMaterial color={error ? "#550000" : "#cccccc"} />
          )}
        </mesh>
        
        <mesh position={[0, 0.7, 0.025]}>
           <boxGeometry args={[0.1, 0.05, 0.05]} />
           <meshStandardMaterial color="#4FC3F7" metalness={1} roughness={0.2} />
        </mesh>

        <Text
          position={[0, -0.55, 0.03]}
          fontSize={0.12}
          color="#333"
          anchorX="center"
          anchorY="middle"
        >
          {error ? "Image not found" : "Happy Memories"}
        </Text>
      </group>
    </group>
  );
};

export const Polaroids: React.FC<PolaroidsProps> = ({ mode, uploadedPhotos, twoHandsDetected, onClosestPhotoChange }) => {
  const groupRef = useRef<THREE.Group>(null);

  const twoHandsRef = useRef(twoHandsDetected);
  const photosRef = useRef(uploadedPhotos);
  const callbackRef = useRef(onClosestPhotoChange);

  twoHandsRef.current = twoHandsDetected;
  photosRef.current = uploadedPhotos;
  callbackRef.current = onClosestPhotoChange;

  const photoData = useMemo<PhotoData[]>(() => {
    if (uploadedPhotos.length === 0) return [];

    const data: PhotoData[] = [];
    const { HEIGHT, MAX_RADIUS } = POLAROIDS;
    const count = uploadedPhotos.length;
    const relativeY = 5;
    const relativeZ = 20;

    for (let i = 0; i < count; i++) {
      const yNorm = 0.2 + (i / count) * 0.6;
      const y = yNorm * HEIGHT;
      const r = MAX_RADIUS * (1 - yNorm) + 0.8;
      const theta = i * 2.39996;

      const targetPos = new THREE.Vector3(
        r * Math.cos(theta),
        y,
        r * Math.sin(theta)
      );

      const angle = (i / count) * Math.PI * 2;
      const distance = 3 + Math.random() * 4;
      const heightSpread = (Math.random() - 0.5) * 8;

      const chaosPos = new THREE.Vector3(
        distance * Math.cos(angle) * 1.2,
        relativeY + heightSpread,
        relativeZ - 4 + distance * Math.sin(angle) * 0.5
      );

      data.push({
        id: i,
        url: uploadedPhotos[i],
        chaosPos,
        targetPos,
        speed: 0.8 + Math.random() * 1.5,
      });
    }
    return data;
  }, [uploadedPhotos]);

  const photoDataRef = useRef(photoData);
  photoDataRef.current = photoData;

  const worldPosTmp = useMemo(() => new THREE.Vector3(), []);
  const lastNotifiedRef = useRef<string | null>(null);
  const frameCounter = useRef(0);

  useFrame((state) => {
    const twoHands = twoHandsRef.current;
    const pData = photoDataRef.current;
    const cb = callbackRef.current;

    frameCounter.current++;

    if (twoHands && groupRef.current && pData.length > 0) {
      if (frameCounter.current % POLAROIDS.DETECTION_FRAME_INTERVAL !== 0) return;

      const cameraPos = state.camera.position;
      let minDistance = Infinity;
      let closestIndex = 0;

      const children = groupRef.current.children;
      const len = Math.min(children.length, pData.length);

      for (let i = 0; i < len; i++) {
        children[i].getWorldPosition(worldPosTmp);
        const distance = worldPosTmp.distanceTo(cameraPos);
        if (distance < minDistance) {
          minDistance = distance;
          closestIndex = i;
        }
      }

      const url = photosRef.current[closestIndex];
      if (url && url !== lastNotifiedRef.current) {
        lastNotifiedRef.current = url;
        cb?.(url);
      }
    } else if (lastNotifiedRef.current !== null) {
      lastNotifiedRef.current = null;
      cb?.(null);
    }
  });

  if (photoData.length === 0) return null;

  return (
    <group ref={groupRef}>
      {photoData.map((data) => (
        <PolaroidItemMesh key={data.id} data={data} mode={mode} />
      ))}
    </group>
  );
};