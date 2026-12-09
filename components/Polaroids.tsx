
import React, { useMemo, useRef, useState, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import { TreeMode } from '../types';

/**
 * ==================================================================================
 *  INSTRUCTIONS FOR LOCAL PHOTOS
 * ==================================================================================
 * 1. Create a folder named "photos" inside your "public" directory.
 *    (e.g., public/photos/)
 * 
 * 2. Place your JPG images in there.
 * 
 * 3. Rename them sequentially:
 *    1.jpg, 2.jpg, 3.jpg ... up to 13.jpg
 * 
 *    If a file is missing (e.g., you only have 5 photos), the frame will 
 *    display a placeholder instead of crashing the app.
 * ==================================================================================
 */

const PHOTO_COUNT = 22; // How many polaroid frames to generate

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

const PolaroidItem: React.FC<{ data: PhotoData; mode: TreeMode; index: number }> = ({ data, mode, index }) => {
  const groupRef = useRef<THREE.Group>(null);
  const [texture, setTexture] = useState<THREE.Texture | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const loader = new THREE.TextureLoader();
    loader.load(
      data.url,
      (loadedTex) => {
        loadedTex.colorSpace = THREE.SRGBColorSpace;
        setTexture(loadedTex);
        setError(false);
      },
      undefined,
      (err) => {
        console.warn(`Failed to load image: ${data.url}`, err);
        setError(true);
      }
    );
  }, [data.url]);

  const swayOffset = useMemo(() => Math.random() * 100, []);

  const dummyObj = useMemo(() => new THREE.Object3D(), []);
  const eulerTmp = useMemo(() => new THREE.Euler(), []);

  useFrame((state, delta) => {
    if (!groupRef.current) return;

    const isFormed = mode === TreeMode.FORMED;
    const time = state.clock.elapsedTime;

    const targetPos = isFormed ? data.targetPos : data.chaosPos;
    const step = delta * data.speed;

    groupRef.current.position.lerp(targetPos, step);

    if (isFormed) {
      dummyObj.position.copy(groupRef.current.position);
      dummyObj.lookAt(0, groupRef.current.position.y, 0);
      dummyObj.rotateY(Math.PI);

      groupRef.current.quaternion.slerp(dummyObj.quaternion, step);

      const swayAngle = Math.sin(time * 2.0 + swayOffset) * 0.08;
      const tiltAngle = Math.cos(time * 1.5 + swayOffset) * 0.05;

      groupRef.current.quaternion.setFromEuler(
        eulerTmp.setFromQuaternion(groupRef.current.quaternion)
      );
      const e = eulerTmp.setFromQuaternion(groupRef.current.quaternion);
      groupRef.current.rotation.z = e.z + swayAngle * 0.05;
      groupRef.current.rotation.x = e.x + tiltAngle * 0.05;
    } else {
      dummyObj.position.copy(groupRef.current.position);
      dummyObj.lookAt(0, 9, 20);

      groupRef.current.quaternion.slerp(dummyObj.quaternion, delta * 3);

      const wobbleX = Math.sin(time * 1.5 + swayOffset) * 0.03;
      const wobbleZ = Math.cos(time * 1.2 + swayOffset) * 0.03;

      const e = eulerTmp.setFromQuaternion(groupRef.current.quaternion);
      groupRef.current.rotation.x = e.x + wobbleX;
      groupRef.current.rotation.z = e.z + wobbleZ;
    }
  });

  return (
    <group ref={groupRef}>
      
      {/* The Hanging String (Visual only) - fades out at top */}
      <mesh position={[0, 1.2, -0.1]}>
        <cylinderGeometry args={[0.005, 0.005, 1.5]} />
        <meshStandardMaterial color="#D4AF37" metalness={1} roughness={0.2} transparent opacity={0.6} />
      </mesh>

      {/* Frame Group (Offset slightly so string connects to top center) */}
      <group position={[0, 0, 0]}>
        
        {/* White Paper Backing */}
        <mesh position={[0, 0, 0]}>
          <boxGeometry args={[1.2, 1.5, 0.02]} />
          <meshStandardMaterial color="#fdfdfd" roughness={0.8} />
        </mesh>

        {/* The Photo Area */}
        <mesh position={[0, 0.15, 0.025]}>
          <planeGeometry args={[1.0, 1.0]} />
          {texture && !error ? (
            <meshBasicMaterial map={texture} />
          ) : (
            // Fallback Material (Red for error, Grey for loading)
            <meshStandardMaterial color={error ? "#550000" : "#cccccc"} />
          )}
        </mesh>
        
        {/* "Tape" or Gold Clip */}
        <mesh position={[0, 0.7, 0.025]} rotation={[0,0,0]}>
           <boxGeometry args={[0.1, 0.05, 0.05]} />
           <meshStandardMaterial color="#D4AF37" metalness={1} roughness={0.2} />
        </mesh>

        {/* Text Label */}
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

  const photoData = useMemo(() => {
    if (uploadedPhotos.length === 0) {
      return [];
    }

    const data: PhotoData[] = [];
    const height = 9;
    const maxRadius = 5.0;

    const count = uploadedPhotos.length;

    for (let i = 0; i < count; i++) {
      const yNorm = 0.2 + (i / count) * 0.6;
      const y = yNorm * height;

      const r = maxRadius * (1 - yNorm) + 0.8;

      const theta = i * 2.39996;

      const targetPos = new THREE.Vector3(
        r * Math.cos(theta),
        y,
        r * Math.sin(theta)
      );

      const relativeY = 5;
      const relativeZ = 20;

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
        speed: 0.8 + Math.random() * 1.5
      });
    }
    return data;
  }, [uploadedPhotos]);

  const photoDataRef = useRef(photoData);
  photoDataRef.current = photoData;

  const worldPosTmp = useMemo(() => new THREE.Vector3(), []);
  const lastNotifiedRef = useRef<string | null>(null);

  useFrame((state) => {
    const twoHands = twoHandsRef.current;
    const photos = photosRef.current;
    const pData = photoDataRef.current;
    const cb = callbackRef.current;

    if (twoHands && groupRef.current && pData.length > 0) {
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

      const url = photos[closestIndex];
      if (url && url !== lastNotifiedRef.current) {
        lastNotifiedRef.current = url;
        if (cb) cb(url);
      }
    } else {
      if (lastNotifiedRef.current !== null) {
        lastNotifiedRef.current = null;
        if (cb) cb(null);
      }
    }
  });

  return (
    <group ref={groupRef}>
      {photoData.map((data, i) => (
        <PolaroidItem 
          key={i} 
          index={i} 
          data={data} 
          mode={mode}
        />
      ))}
    </group>
  );
};