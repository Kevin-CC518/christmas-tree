import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TreeMode } from '../types';
import { TREE_STAR, type ThemePalette } from '../constants';

interface TreeStarProps {
  mode: TreeMode;
  theme: ThemePalette;
}

const FORMED_POS = new THREE.Vector3(0, TREE_STAR.FORMED_Y, 0);

export const TreeStar: React.FC<TreeStarProps> = ({ mode, theme }) => {
  const starRef = useRef<THREE.Group>(null);
  const lightRef = useRef<THREE.PointLight>(null);

  const starShape = useMemo(() => {
    const shape = new THREE.Shape();
    const { OUTER_RADIUS, INNER_RADIUS, POINTS } = TREE_STAR;

    for (let i = 0; i < POINTS * 2; i++) {
      const angle = (i * Math.PI) / POINTS - Math.PI / 2;
      const radius = i % 2 === 0 ? OUTER_RADIUS : INNER_RADIUS;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;

      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();

    return shape;
  }, []);

  const extrudeSettings = useMemo(() => ({
    depth: 0.15,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.08,
    bevelSegments: 3,
  }), []);

  const chaosPos = useMemo(() => new THREE.Vector3(
    Math.random() * 20 - 10,
    15 + Math.random() * 10,
    Math.random() * 20 - 10
  ), []);

  useFrame((state, delta) => {
    if (!starRef.current) return;

    const isFormed = mode === TreeMode.FORMED;
    const time = state.clock.elapsedTime;
    const { PULSE_BASE, PULSE_STRENGTH } = TREE_STAR;

    const targetPos = isFormed ? FORMED_POS : chaosPos;
    starRef.current.position.lerp(targetPos, delta * TREE_STAR.PROGRESS_LERP);

    if (isFormed) {
      starRef.current.rotation.z = time * 0.5;
      starRef.current.position.y = TREE_STAR.FORMED_Y + Math.sin(time * 2) * 0.1;
    } else {
      starRef.current.rotation.x += delta * 2;
      starRef.current.rotation.y += delta * 3;
    }

    if (lightRef.current) {
      lightRef.current.intensity = PULSE_BASE + Math.sin(time * 3) * PULSE_STRENGTH;
    }
  });

  return (
    <group ref={starRef} position={[0, TREE_STAR.FORMED_Y, 0]}>
      <mesh>
        <extrudeGeometry args={[starShape, extrudeSettings]} />
        <meshStandardMaterial
          color={theme.silver}
          emissive={theme.accent}
          emissiveIntensity={2}
          metalness={0.9}
          roughness={0.1}
          toneMapped={false}
        />
      </mesh>

      <pointLight
        ref={lightRef}
        color={theme.accent}
        intensity={2}
        distance={5}
        decay={2}
      />
    </group>
  );
};