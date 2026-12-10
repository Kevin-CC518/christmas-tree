import * as React from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TreeMode } from '../types';
import { buildPhotoSlots, type MemoryPhotoLayout, type PhotoSlot } from '../scenes/photoLayouts';
import { acquireTexture } from './Polaroids';

interface MemoryPhotosProps {
  mode: TreeMode;
  photos: string[];
  layout: MemoryPhotoLayout;
  frameColor: string;
  placeholderColor: string;
}

interface MemoryPhotoItemProps {
  mode: TreeMode;
  slot: PhotoSlot;
  url?: string;
  frameColor: string;
  placeholderColor: string;
}

const MemoryPhotoItem: React.FC<MemoryPhotoItemProps> = ({ mode, slot, url, frameColor, placeholderColor }) => {
  const groupRef = React.useRef<THREE.Group>(null);
  const [loaded, setLoaded] = React.useState<{ url: string; texture: THREE.Texture } | null>(null);

  React.useEffect(() => {
    if (!url) {
      setLoaded(null);
      return;
    }

    let cancelled = false;
    const release = acquireTexture(
      url,
      (texture) => {
        if (!cancelled) setLoaded({ url, texture });
      },
      () => {
        if (!cancelled) setLoaded(null);
      }
    );

    return () => {
      cancelled = true;
      release();
    };
  }, [url]);

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;
    const formed = mode === TreeMode.FORMED;
    const position = formed ? slot.position : slot.chaosPosition;
    const rotation = formed ? slot.rotation : slot.chaosRotation;

    group.position.x = THREE.MathUtils.damp(group.position.x, position[0], 4.5, delta);
    group.position.y = THREE.MathUtils.damp(group.position.y, position[1], 4.5, delta);
    group.position.z = THREE.MathUtils.damp(group.position.z, position[2], 4.5, delta);
    group.rotation.x = THREE.MathUtils.damp(group.rotation.x, rotation[0], 4.5, delta);
    group.rotation.y = THREE.MathUtils.damp(group.rotation.y, rotation[1], 4.5, delta);
    group.rotation.z = THREE.MathUtils.damp(group.rotation.z, rotation[2], 4.5, delta);
  });

  const texture = url && loaded?.url === url ? loaded.texture : null;

  return (
    <group ref={groupRef} position={slot.chaosPosition} rotation={slot.chaosRotation}>
      <mesh position={[0, 0, -0.055]}>
        <boxGeometry args={[slot.size[0] + 0.16, slot.size[1] + 0.16, 0.09]} />
        <meshStandardMaterial
          color={frameColor}
          emissive={frameColor}
          emissiveIntensity={0.22}
          metalness={0.5}
          roughness={0.38}
        />
      </mesh>
      <mesh>
        <planeGeometry args={slot.size} />
        {texture ? (
          <meshBasicMaterial map={texture} toneMapped={false} />
        ) : (
          <meshStandardMaterial
            color={placeholderColor}
            emissive={placeholderColor}
            emissiveIntensity={0.32}
            roughness={0.65}
          />
        )}
      </mesh>
    </group>
  );
};

export const MemoryPhotos: React.FC<MemoryPhotosProps> = ({ mode, photos, layout, frameColor, placeholderColor }) => {
  const slots = React.useMemo(() => buildPhotoSlots(layout), [layout]);

  return (
    <group>
      {slots.map((slot, index) => (
        <MemoryPhotoItem
          key={slot.id}
          mode={mode}
          slot={slot}
          url={photos[index]}
          frameColor={frameColor}
          placeholderColor={placeholderColor}
        />
      ))}
    </group>
  );
};
