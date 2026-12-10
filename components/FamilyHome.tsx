import React, { useEffect, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TreeMode } from '../types';

interface FamilyHomeProps {
  mode: TreeMode;
  photos: string[];
}

const MAX_PHOTOS = 4;

const SLOTS = [
  { x: -2.35, y: 8.0 },
  { x: 2.35, y: 8.0 },
  { x: -2.35, y: 5.65 },
  { x: 2.35, y: 5.65 },
];

export const FamilyHome: React.FC<FamilyHomeProps> = ({ mode, photos }) => {
  const groupRef = useRef<THREE.Group>(null);
  const [textures, setTextures] = useState<Array<THREE.Texture | null>>([]);
  const photoKey = photos.slice(0, MAX_PHOTOS).join('\u0001');

  useEffect(() => {
    const urls = photos.slice(0, MAX_PHOTOS);
    setTextures([]);
    if (urls.length === 0) return;

    let disposed = false;
    const loader = new THREE.TextureLoader();
    const loaded: Array<THREE.Texture | null> = new Array(urls.length).fill(null);
    let remaining = urls.length;

    const settle = () => {
      remaining -= 1;
      if (remaining === 0 && !disposed) {
        setTextures([...loaded]);
      }
    };

    urls.forEach((url, index) => {
      loader.load(
        url,
        (texture) => {
          if (disposed) {
            texture.dispose();
            return;
          }
          texture.colorSpace = THREE.SRGBColorSpace;
          texture.anisotropy = 4;
          loaded[index] = texture;
          settle();
        },
        undefined,
        () => settle()
      );
    });

    return () => {
      disposed = true;
      loaded.forEach((texture) => texture?.dispose());
    };
  }, [photoKey]);

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    const target = mode === TreeMode.FORMED ? 1 : 0.001;
    const next = THREE.MathUtils.damp(groupRef.current.scale.x, target, 3, delta);
    groupRef.current.scale.setScalar(next);
  });

  return (
    <group ref={groupRef}>
      <pointLight position={[0, 9, 4]} intensity={6} distance={18} color="#ffc38a" />
      {SLOTS.map((slot, index) => {
        const texture = textures[index];
        return (
          <group key={index} position={[slot.x, slot.y, 0.45]}>
            <mesh>
              <boxGeometry args={[2.2, 1.65, 0.12]} />
              <meshStandardMaterial
                color="#b07a45"
                roughness={0.7}
                metalness={0.08}
                emissive="#2a1608"
                emissiveIntensity={0.4}
              />
            </mesh>
            <mesh position={[0, 0, 0.07]}>
              <planeGeometry args={[1.95, 1.4]} />
              {texture ? (
                <meshBasicMaterial map={texture} toneMapped={false} />
              ) : (
                <meshStandardMaterial
                  color="#1b120c"
                  emissive="#d9a066"
                  emissiveIntensity={0.15}
                />
              )}
            </mesh>
          </group>
        );
      })}
    </group>
  );
};
