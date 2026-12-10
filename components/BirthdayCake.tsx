import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TreeMode } from '../types';
import {
  BIRTHDAY_CANDLE_BASE_Y,
  BIRTHDAY_CANDLE_HEIGHT,
  BIRTHDAY_CANDLES,
  BIRTHDAY_FLAME_Y,
  BIRTHDAY_TIERS,
} from '../scenes/birthday';

interface BirthdayCakeProps {
  mode: TreeMode;
}

const TIER_COLORS = ['#D9788D', '#F2C9A0', '#9FC8E8'] as const;
const CANDLE_COLORS = ['#FF7B78', '#FFD166', '#75CDE8', '#C39BFF', '#FF9EC7'] as const;
const BALLOONS = [
  { position: [-5.5, 11.5, -1], color: '#FF7B78' },
  { position: [-7, 9.8, -2], color: '#FFD166' },
  { position: [-4.6, 14, -3], color: '#75CDE8' },
  { position: [5.5, 11.8, -1], color: '#C39BFF' },
  { position: [7, 10, -2], color: '#FF9EC7' },
  { position: [4.8, 14.2, -3], color: '#FFD166' },
] as const;

function Balloon({
  position,
  color,
  phase,
}: {
  position: readonly [number, number, number];
  color: string;
  phase: number;
}) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    const group = groupRef.current;
    if (!group) return;
    const time = state.clock.elapsedTime;
    group.position.y = position[1] + Math.sin(time * 0.65 + phase) * 0.35;
    group.rotation.z = Math.sin(time * 0.45 + phase) * 0.055;
  });

  return (
    <group ref={groupRef} position={[position[0], position[1], position[2]]}>
      <mesh scale={[0.7, 0.9, 0.7]}>
        <sphereGeometry args={[1, 18, 14]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.28} roughness={0.32} metalness={0.12} />
      </mesh>
      <mesh position={[0, -0.96, 0]} rotation={[0, 0, Math.PI]}>
        <coneGeometry args={[0.11, 0.2, 8]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.2} />
      </mesh>
      <mesh position={[0, -1.7, 0]}>
        <cylinderGeometry args={[0.012, 0.012, 1.4, 5]} />
        <meshStandardMaterial color="#D8C9B8" emissive="#8C7B6A" emissiveIntensity={0.15} />
      </mesh>
    </group>
  );
}

export const BirthdayCake: React.FC<BirthdayCakeProps> = ({ mode }) => {
  const cakeRef = useRef<THREE.Group>(null);
  const flamesRef = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    if (cakeRef.current) {
      const target = mode === TreeMode.FORMED ? 1 : 0.001;
      const scale = THREE.MathUtils.damp(cakeRef.current.scale.x, target, 4, delta);
      cakeRef.current.scale.setScalar(scale);
    }

    if (flamesRef.current) {
      const time = state.clock.elapsedTime;
      flamesRef.current.children.forEach((child, index) => {
        const flicker = 0.9 + Math.sin(time * 11 + index * 1.7) * 0.12;
        child.scale.set(0.11 * flicker, 0.24 * (1.05 + Math.sin(time * 13 + index) * 0.15), 0.11 * flicker);
      });
    }
  });

  return (
    <group>
      <group ref={cakeRef}>
        <mesh position={[0, 4.23, 0]}>
          <cylinderGeometry args={[4.15, 4.15, 0.12, 40]} />
          <meshStandardMaterial color="#D9C7B8" emissive="#8F7680" emissiveIntensity={0.2} metalness={0.55} roughness={0.3} />
        </mesh>

        {BIRTHDAY_TIERS.map((tier, index) => (
          <group key={index}>
            <mesh position={[0, tier.bottom + tier.height / 2, 0]}>
              <cylinderGeometry args={[tier.radius, tier.radius, tier.height, 36]} />
              <meshStandardMaterial
                color={TIER_COLORS[index]}
                emissive={TIER_COLORS[index]}
                emissiveIntensity={0.18}
                roughness={0.6}
              />
            </mesh>
            <mesh position={[0, tier.bottom + tier.height, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[tier.radius * 0.94, 0.1, 8, 48]} />
              <meshStandardMaterial color="#FFF0D5" emissive="#FFD69A" emissiveIntensity={0.55} roughness={0.5} />
            </mesh>
          </group>
        ))}

        {BIRTHDAY_CANDLES.map((candle, index) => (
          <mesh
            key={index}
            position={[candle.x, BIRTHDAY_CANDLE_BASE_Y + BIRTHDAY_CANDLE_HEIGHT / 2, candle.z]}
          >
            <cylinderGeometry args={[0.075, 0.075, BIRTHDAY_CANDLE_HEIGHT, 10]} />
            <meshStandardMaterial
              color={CANDLE_COLORS[index]}
              emissive={CANDLE_COLORS[index]}
              emissiveIntensity={0.45}
            />
          </mesh>
        ))}

        <group ref={flamesRef}>
          {BIRTHDAY_CANDLES.map((candle, index) => (
            <mesh key={index} position={[candle.x, BIRTHDAY_FLAME_Y, candle.z]} scale={[0.11, 0.24, 0.11]}>
              <sphereGeometry args={[1, 12, 10]} />
              <meshBasicMaterial color="#FFB12B" toneMapped={false} />
            </mesh>
          ))}
        </group>
        <pointLight position={[0, BIRTHDAY_FLAME_Y, 1]} intensity={9} distance={16} color="#FFB14A" />
      </group>

      {BALLOONS.map((balloon, index) => (
        <Balloon key={index} position={balloon.position} color={balloon.color} phase={index * 1.3} />
      ))}
    </group>
  );
};
