import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Billboard } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TreeMode } from '../types';
import { getCity, type CityLandmark, type CityPreset, type LandmarkKind } from '../scenes/cities';

/** 内部地面高度：与 scenes/skyline.ts 的粒子地面保持一致 */
const GROUND_Y = 4.3;
const BUILDING_COUNT = 168;
const CLEAR_RADIUS = 4.6;
const OUTER_RADIUS = 17;

interface SkylineCityProps {
  mode: TreeMode;
  cityId: string;
}

interface BuildingData {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  rotation: number;
  shade: number;
}

function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generateBuildings(seed: string): BuildingData[] {
  const rand = mulberry32(hashString(seed));
  const items: BuildingData[] = [];
  let guard = 0;

  while (items.length < BUILDING_COUNT && guard < BUILDING_COUNT * 8) {
    guard += 1;
    const radius = CLEAR_RADIUS + Math.sqrt(rand()) * (OUTER_RADIUS - CLEAR_RADIUS);
    const angle = rand() * Math.PI * 2;
    const closeness = 1 - (radius - CLEAR_RADIUS) / (OUTER_RADIUS - CLEAR_RADIUS);

    items.push({
      x: Math.cos(angle) * radius,
      z: Math.sin(angle) * radius,
      w: 0.7 + rand() * 1.5,
      d: 0.7 + rand() * 1.5,
      h: (1.0 + rand() * 2.4) * (0.65 + closeness * 0.45),
      rotation: (rand() - 0.5) * 0.4,
      shade: rand(),
    });
  }

  return items;
}

function createWindowTexture(): THREE.CanvasTexture {
  const width = 64;
  const height = 128;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#070c14';
  ctx.fillRect(0, 0, width, height);

  const cols = 6;
  const rows = 14;
  const cw = width / cols;
  const ch = height / rows;

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      if (Math.random() > 0.46) continue;
      const warm = Math.random() < 0.62;
      const alpha = 0.65 + Math.random() * 0.35;
      ctx.fillStyle = warm
        ? `rgba(255, ${180 + Math.floor(Math.random() * 50)}, 110, ${alpha})`
        : `rgba(120, 210, 255, ${alpha})`;
      ctx.fillRect(
        col * cw + cw * 0.22,
        row * ch + ch * 0.2,
        cw * 0.56,
        ch * 0.5
      );
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 3);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function createGroundTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#04070d';
  ctx.fillRect(0, 0, size, size);

  const glow = ctx.createRadialGradient(size / 2, size / 2, 8, size / 2, size / 2, size / 2);
  glow.addColorStop(0, 'rgba(70, 145, 195, 0.5)');
  glow.addColorStop(0.45, 'rgba(28, 68, 108, 0.24)');
  glow.addColorStop(1, 'rgba(4, 8, 14, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(96, 200, 255, 0.14)';
  ctx.lineWidth = 1;
  const step = size / 18;
  for (let i = 0; i <= 18; i += 1) {
    const p = i * step;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  for (let i = 0; i < 220; i += 1) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = Math.random() * 1.6 + 0.3;
    ctx.fillStyle = Math.random() < 0.7
      ? `rgba(255, 210, 150, ${Math.random() * 0.6})`
      : `rgba(150, 220, 255, ${Math.random() * 0.6})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function createLabelTexture(city: CityPreset): THREE.CanvasTexture {
  const width = 1024;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, width, height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = city.landmark.glow;
  ctx.shadowBlur = 36;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 92px "Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif';
  ctx.fillText(city.name, width / 2, 88);

  ctx.shadowBlur = 22;
  ctx.font = '44px "Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif';
  ctx.fillStyle = city.landmark.glow;
  ctx.fillText(city.landmark.label, width / 2, 178);

  ctx.shadowBlur = 0;
  ctx.strokeStyle = city.landmark.glow;
  ctx.globalAlpha = 0.7;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 210, 222);
  ctx.lineTo(width / 2 + 210, 222);
  ctx.stroke();
  ctx.globalAlpha = 1;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

interface StdMaterialProps {
  color: string;
  glow: string;
  intensity?: number;
  metalness?: number;
  roughness?: number;
}

function StdMaterial({
  color,
  glow,
  intensity = 0.2,
  metalness = 0.5,
  roughness = 0.42,
}: StdMaterialProps) {
  return (
    <meshStandardMaterial
      color={color}
      emissive={glow}
      emissiveIntensity={intensity}
      metalness={metalness}
      roughness={roughness}
    />
  );
}

interface StrutProps {
  from: [number, number, number];
  to: [number, number, number];
  radius: number;
  color: string;
  glow: string;
  intensity?: number;
}

function Strut({ from, to, radius, color, glow, intensity = 0.5 }: StrutProps) {
  const { position, quaternion, length } = useMemo(() => {
    const start = new THREE.Vector3(from[0], from[1], from[2]);
    const end = new THREE.Vector3(to[0], to[1], to[2]);
    const direction = new THREE.Vector3().subVectors(end, start);
    const len = Math.max(direction.length(), 0.0001);
    const mid = start.clone().add(end).multiplyScalar(0.5);
    const quat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      direction.clone().normalize()
    );
    return { position: mid, quaternion: quat, length: len };
  }, [from[0], from[1], from[2], to[0], to[1], to[2]]);

  return (
    <mesh position={position} quaternion={quaternion}>
      <cylinderGeometry args={[radius, radius, length, 6]} />
      <StdMaterial color={color} glow={glow} intensity={intensity} metalness={0.6} roughness={0.35} />
    </mesh>
  );
}

interface LandmarkProps {
  kind: LandmarkKind;
  h: number;
  tint: string;
  glow: string;
}

function Tower({ h, tint, glow }: Omit<LandmarkProps, 'kind'>) {
  return (
    <group>
      <mesh position={[0, h * 0.36, 0]}>
        <cylinderGeometry args={[h * 0.03, h * 0.055, h * 0.72, 10]} />
        <StdMaterial color={tint} glow={glow} intensity={0.18} />
      </mesh>
      <mesh position={[0, h * 0.73, 0]}>
        <cylinderGeometry args={[h * 0.135, h * 0.11, h * 0.09, 16]} />
        <StdMaterial color={tint} glow={glow} intensity={0.95} metalness={0.4} />
      </mesh>
      <mesh position={[0, h * 0.83, 0]}>
        <sphereGeometry args={[h * 0.075, 16, 12]} />
        <StdMaterial color={tint} glow={glow} intensity={0.7} />
      </mesh>
      <mesh position={[0, h * 0.93, 0]}>
        <coneGeometry args={[h * 0.022, h * 0.17, 8]} />
        <StdMaterial color={tint} glow={glow} intensity={0.8} />
      </mesh>
    </group>
  );
}

function Pearl({ h, tint, glow }: Omit<LandmarkProps, 'kind'>) {
  const legY = h * 0.36;
  return (
    <group>
      {[0, 1, 2].map((index) => {
        const angle = (index / 3) * Math.PI * 2;
        const x = Math.cos(angle) * h * 0.12;
        const z = Math.sin(angle) * h * 0.12;
        return (
          <Strut
            key={index}
            from={[x, 0, z]}
            to={[x * 0.35, legY, z * 0.35]}
            radius={h * 0.02}
            color={tint}
            glow={glow}
            intensity={0.4}
          />
        );
      })}
      <mesh position={[0, h * 0.5, 0]}>
        <cylinderGeometry args={[h * 0.035, h * 0.03, h * 0.42, 10]} />
        <StdMaterial color={tint} glow={glow} intensity={0.3} />
      </mesh>
      <mesh position={[0, h * 0.4, 0]}>
        <sphereGeometry args={[h * 0.15, 24, 18]} />
        <StdMaterial color={tint} glow={glow} intensity={0.9} metalness={0.3} roughness={0.25} />
      </mesh>
      <mesh position={[0, h * 0.76, 0]}>
        <sphereGeometry args={[h * 0.11, 24, 18]} />
        <StdMaterial color={tint} glow={glow} intensity={0.9} metalness={0.3} roughness={0.25} />
      </mesh>
      <mesh position={[0, h * 0.93, 0]}>
        <coneGeometry args={[h * 0.02, h * 0.18, 8]} />
        <StdMaterial color={tint} glow={glow} intensity={0.85} />
      </mesh>
    </group>
  );
}

function Pagoda({ h, tint, glow }: Omit<LandmarkProps, 'kind'>) {
  const tiers = 6;
  const tierH = h * 0.12;
  const baseW = h * 0.34;
  const nodes: React.ReactElement[] = [];

  for (let i = 0; i < tiers; i += 1) {
    const width = baseW * (1 - i * 0.11);
    nodes.push(
      <group key={i}>
        <mesh position={[0, tierH * i + tierH / 2, 0]}>
          <boxGeometry args={[width, tierH * 0.9, width]} />
          <StdMaterial color={tint} glow={glow} intensity={0.16} />
        </mesh>
        <mesh position={[0, tierH * (i + 1) + tierH * 0.08, 0]} rotation={[0, Math.PI / 4, 0]}>
          <coneGeometry args={[width * 0.92, tierH * 0.5, 4]} />
          <StdMaterial color={tint} glow={glow} intensity={0.42} metalness={0.35} roughness={0.5} />
        </mesh>
        <mesh position={[0, tierH * (i + 1) - tierH * 0.05, 0]}>
          <boxGeometry args={[width * 1.06, tierH * 0.05, width * 1.06]} />
          <StdMaterial color={glow} glow={glow} intensity={1.15} />
        </mesh>
      </group>
    );
  }

  return (
    <group>
      <mesh position={[0, h * 0.03, 0]}>
        <boxGeometry args={[h * 0.8, h * 0.06, h * 0.8]} />
        <StdMaterial color={tint} glow={glow} intensity={0.12} />
      </mesh>
      {nodes}
      <mesh position={[0, tierH * tiers + h * 0.12, 0]}>
        <coneGeometry args={[h * 0.02, h * 0.22, 8]} />
        <StdMaterial color={glow} glow={glow} intensity={1} />
      </mesh>
    </group>
  );
}

function Gate({ h, tint, glow }: Omit<LandmarkProps, 'kind'>) {
  return (
    <group>
      <mesh position={[0, h * 0.19, 0]}>
        <boxGeometry args={[h * 1.5, h * 0.38, h * 0.52]} />
        <StdMaterial color={tint} glow={glow} intensity={0.14} />
      </mesh>
      {[-0.4, 0, 0.4].map((offset, index) => (
        <mesh key={index} position={[offset * h, h * 0.14, h * 0.27]}>
          <boxGeometry args={[h * 0.16, h * 0.24, h * 0.02]} />
          <meshStandardMaterial color="#140b08" emissive="#2a1206" emissiveIntensity={0.4} />
        </mesh>
      ))}
      <mesh position={[0, h * 0.52, 0]}>
        <boxGeometry args={[h * 1.06, h * 0.26, h * 0.44]} />
        <StdMaterial color={tint} glow={glow} intensity={0.2} />
      </mesh>
      <mesh position={[0, h * 0.84, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[h * 0.95, h * 0.4, 4]} />
        <StdMaterial color={tint} glow={glow} intensity={0.45} metalness={0.35} roughness={0.5} />
      </mesh>
      <mesh position={[0, h * 0.98, 0]}>
        <boxGeometry args={[h * 0.9, h * 0.03, h * 0.03]} />
        <StdMaterial color={glow} glow={glow} intensity={1.3} />
      </mesh>
    </group>
  );
}

function Temple({ h, tint, glow }: Omit<LandmarkProps, 'kind'>) {
  return (
    <group>
      <mesh position={[0, h * 0.06, 0]}>
        <boxGeometry args={[h * 1.8, h * 0.12, h * 0.9]} />
        <StdMaterial color={tint} glow={glow} intensity={0.12} />
      </mesh>
      <mesh position={[0, h * 0.3, 0]}>
        <boxGeometry args={[h * 1.25, h * 0.36, h * 0.66]} />
        <StdMaterial color={tint} glow={glow} intensity={0.18} />
      </mesh>
      <mesh position={[0, h * 0.58, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[h * 1.15, h * 0.26, 4]} />
        <StdMaterial color={tint} glow={glow} intensity={0.4} metalness={0.35} roughness={0.5} />
      </mesh>
      <mesh position={[0, h * 0.76, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[h * 0.78, h * 0.2, 4]} />
        <StdMaterial color={tint} glow={glow} intensity={0.5} metalness={0.35} roughness={0.5} />
      </mesh>
      <mesh position={[0, h * 0.93, 0]}>
        <sphereGeometry args={[h * 0.05, 12, 10]} />
        <StdMaterial color={glow} glow={glow} intensity={1.2} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * h * 0.62, h * 0.42, h * 0.06]}>
          <cylinderGeometry args={[h * 0.05, h * 0.07, h * 0.7, 8]} />
          <StdMaterial color={tint} glow={glow} intensity={0.2} />
        </mesh>
      ))}
    </group>
  );
}

function Bridge({ h, tint, glow }: Omit<LandmarkProps, 'kind'>) {
  const deckY = h * 0.18;
  const pylonX = h * 0.7;
  const pylonTop = h * 0.98;
  const cables: React.ReactElement[] = [];

  [-1, 1].forEach((side) => {
    for (let i = 1; i <= 4; i += 1) {
      const outX = side * (pylonX + h * 0.16 * i);
      cables.push(
        <Strut
          key={`out-${side}-${i}`}
          from={[side * pylonX, pylonTop - h * 0.04, 0]}
          to={[outX, deckY, 0]}
          radius={h * 0.008}
          color={tint}
          glow={glow}
          intensity={0.6}
        />
      );
      if (i <= 3) {
        const inX = side * (pylonX - h * 0.14 * i);
        cables.push(
          <Strut
            key={`in-${side}-${i}`}
            from={[side * pylonX, pylonTop - h * 0.04, 0]}
            to={[inX, deckY, 0]}
            radius={h * 0.008}
            color={tint}
            glow={glow}
            intensity={0.6}
          />
        );
      }
    }
  });

  return (
    <group>
      <mesh position={[0, deckY, 0]}>
        <boxGeometry args={[h * 3.2, h * 0.07, h * 0.5]} />
        <StdMaterial color={tint} glow={glow} intensity={0.5} metalness={0.6} roughness={0.35} />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh position={[side * pylonX, h * 0.5, 0]}>
            <boxGeometry args={[h * 0.09, h, h * 0.12]} />
            <StdMaterial color={tint} glow={glow} intensity={0.35} metalness={0.5} roughness={0.4} />
          </mesh>
          <mesh position={[side * pylonX, pylonTop, 0]}>
            <sphereGeometry args={[h * 0.03, 10, 8]} />
            <StdMaterial color={glow} glow={glow} intensity={1.4} />
          </mesh>
        </group>
      ))}
      {cables}
    </group>
  );
}

function Dome({ h, tint, glow }: Omit<LandmarkProps, 'kind'>) {
  return (
    <group>
      <mesh position={[0, h * 0.09, 0]}>
        <cylinderGeometry args={[h * 0.8, h * 0.92, h * 0.18, 10]} />
        <StdMaterial color="#1a2230" glow={glow} intensity={0.05} />
      </mesh>
      <mesh position={[0, h * 0.44, 0]}>
        <boxGeometry args={[h * 1.14, h * 0.56, h * 0.68]} />
        <StdMaterial color={tint} glow={glow} intensity={0.2} metalness={0.25} roughness={0.6} />
      </mesh>
      <mesh position={[0, h * 0.72, 0]}>
        <sphereGeometry args={[h * 0.26, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <StdMaterial color={tint} glow={glow} intensity={0.55} metalness={0.45} roughness={0.4} />
      </mesh>
      <mesh position={[0, h * 0.86, 0]}>
        <coneGeometry args={[h * 0.03, h * 0.18, 8]} />
        <StdMaterial color={glow} glow={glow} intensity={1.2} />
      </mesh>
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}-${sz}`} position={[sx * h * 0.5, h * 0.32, sz * h * 0.34]}>
            <cylinderGeometry args={[h * 0.05, h * 0.06, h * 0.64, 8]} />
            <StdMaterial color={tint} glow={glow} intensity={0.25} />
          </mesh>
        ))
      )}
    </group>
  );
}

function Skyscraper({ h, tint, glow }: Omit<LandmarkProps, 'kind'>) {
  const levels = 5;
  const levelH = h * 0.15;
  const nodes: React.ReactElement[] = [];

  for (let i = 0; i < levels; i += 1) {
    const width = h * (0.56 - i * 0.08);
    nodes.push(
      <group key={i}>
        <mesh position={[0, h * 0.05 + i * levelH + levelH / 2, 0]}>
          <boxGeometry args={[width, levelH * 0.96, width]} />
          <StdMaterial color={tint} glow={glow} intensity={0.18} metalness={0.4} roughness={0.45} />
        </mesh>
        <mesh position={[0, h * 0.05 + (i + 1) * levelH, 0]}>
          <boxGeometry args={[width * 1.03, h * 0.012, width * 1.03]} />
          <StdMaterial color={glow} glow={glow} intensity={1.1} />
        </mesh>
      </group>
    );
  }

  const topWidth = h * (0.56 - levels * 0.08);

  return (
    <group>
      {nodes}
      <mesh
        position={[0, h * 0.05 + levels * levelH + h * 0.09, 0]}
        rotation={[0, Math.PI / 4, 0]}
      >
        <coneGeometry args={[topWidth * 0.62, h * 0.18, 4]} />
        <StdMaterial color={tint} glow={glow} intensity={0.5} metalness={0.5} />
      </mesh>
      <mesh position={[0, h * 0.05 + levels * levelH + h * 0.22, 0]}>
        <coneGeometry args={[h * 0.018, h * 0.12, 8]} />
        <StdMaterial color={glow} glow={glow} intensity={1.3} />
      </mesh>
    </group>
  );
}

function TwinTowers({ h, tint, glow }: Omit<LandmarkProps, 'kind'>) {
  const towerH = h * 0.86;
  const offset = h * 0.26;
  const levels = 4;
  const levelH = towerH / levels;

  const buildTower = (side: number) => (
    <group key={side} position={[side * offset, 0, 0]}>
      {Array.from({ length: levels }).map((_, i) => {
        const width = h * (0.28 - i * 0.03);
        return (
          <mesh key={i} position={[0, i * levelH + levelH / 2, 0]}>
            <boxGeometry args={[width, levelH * 0.96, width]} />
            <StdMaterial color={tint} glow={glow} intensity={0.2} metalness={0.4} roughness={0.45} />
          </mesh>
        );
      })}
      <mesh position={[0, towerH + h * 0.05, 0]}>
        <boxGeometry args={[h * 0.04, h * 0.1, h * 0.04]} />
        <StdMaterial color={glow} glow={glow} intensity={1.2} />
      </mesh>
    </group>
  );

  return (
    <group>
      {buildTower(-1)}
      {buildTower(1)}
      <mesh position={[0, towerH * 0.62, 0]}>
        <boxGeometry args={[offset * 2, h * 0.06, h * 0.1]} />
        <StdMaterial color={tint} glow={glow} intensity={0.7} metalness={0.5} />
      </mesh>
    </group>
  );
}

function Wheel({ h, tint, glow }: Omit<LandmarkProps, 'kind'>) {
  const centerY = h * 0.6;
  const radius = h * 0.4;
  const spokes: React.ReactElement[] = [];
  const cabins: React.ReactElement[] = [];

  for (let i = 0; i < 12; i += 1) {
    const angle = (i / 12) * Math.PI * 2;
    const x = Math.cos(angle) * radius;
    const y = centerY + Math.sin(angle) * radius;
    spokes.push(
      <Strut
        key={`spoke-${i}`}
        from={[0, centerY, 0]}
        to={[x, y, 0]}
        radius={h * 0.007}
        color={tint}
        glow={glow}
        intensity={0.5}
      />
    );
    cabins.push(
      <mesh key={`cabin-${i}`} position={[x, y, 0]}>
        <boxGeometry args={[h * 0.06, h * 0.06, h * 0.06]} />
        <StdMaterial color={glow} glow={glow} intensity={1.3} />
      </mesh>
    );
  }

  return (
    <group>
      <Strut
        from={[-radius * 0.5, 0, 0]}
        to={[0, centerY, 0]}
        radius={h * 0.03}
        color={tint}
        glow={glow}
        intensity={0.3}
      />
      <Strut
        from={[radius * 0.5, 0, 0]}
        to={[0, centerY, 0]}
        radius={h * 0.03}
        color={tint}
        glow={glow}
        intensity={0.3}
      />
      <mesh position={[0, centerY, 0]}>
        <torusGeometry args={[radius, h * 0.018, 8, 64]} />
        <StdMaterial color={tint} glow={glow} intensity={0.75} metalness={0.6} roughness={0.3} />
      </mesh>
      {spokes}
      {cabins}
      <mesh position={[0, centerY, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[h * 0.05, h * 0.05, h * 0.08, 16]} />
        <StdMaterial color={tint} glow={glow} intensity={0.9} />
      </mesh>
    </group>
  );
}

function Spiral({ h, tint, glow }: Omit<LandmarkProps, 'kind'>) {
  const rings = 9;
  const baseRadius = h * 0.38;

  return (
    <group>
      {Array.from({ length: rings }).map((_, i) => {
        const radius = baseRadius * (1 - i * 0.075);
        const y = h * 0.06 + i * h * 0.075;
        return (
          <mesh
            key={i}
            position={[Math.sin(i * 0.9) * h * 0.03, y, Math.cos(i * 0.9) * h * 0.03]}
            rotation={[Math.PI / 2, 0, i * 0.3]}
          >
            <torusGeometry args={[radius, h * 0.028, 6, 28]} />
            <StdMaterial color={tint} glow={glow} intensity={0.85} metalness={0.4} roughness={0.4} />
          </mesh>
        );
      })}
      <mesh position={[0, h * 0.86, 0]}>
        <coneGeometry args={[h * 0.03, h * 0.2, 8]} />
        <StdMaterial color={glow} glow={glow} intensity={1.3} />
      </mesh>
    </group>
  );
}

function Needle({ h, tint, glow }: Omit<LandmarkProps, 'kind'>) {
  return (
    <group>
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          position={[0, h * 0.38 + i * h * 0.14, 0]}
          rotation={[0, (i * Math.PI * 2) / 3, Math.PI * 0.18]}
        >
          <torusGeometry args={[h * (0.28 - i * 0.05), h * 0.02, 6, 40, Math.PI * 1.15]} />
          <StdMaterial color={tint} glow={glow} intensity={0.9} metalness={0.5} roughness={0.3} />
        </mesh>
      ))}
      <mesh position={[0, h * 0.78, 0]}>
        <sphereGeometry args={[h * 0.05, 16, 12]} />
        <StdMaterial color={glow} glow={glow} intensity={1.4} />
      </mesh>
    </group>
  );
}

function Arch({ h, tint, glow }: Omit<LandmarkProps, 'kind'>) {
  return (
    <group>
      <mesh position={[0, h * 0.24, 0]}>
        <boxGeometry args={[h * 0.98, h * 0.48, h * 0.18]} />
        <StdMaterial color={tint} glow={glow} intensity={0.16} metalness={0.2} roughness={0.75} />
      </mesh>
      <mesh position={[0, h * 0.62, 0]}>
        <boxGeometry args={[h * 0.72, h * 0.3, h * 0.16]} />
        <StdMaterial color={tint} glow={glow} intensity={0.16} metalness={0.2} roughness={0.75} />
      </mesh>
      <mesh position={[0, h * 0.83, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[h * 0.4, h * 0.2, 4]} />
        <StdMaterial color={tint} glow={glow} intensity={0.2} metalness={0.2} roughness={0.75} />
      </mesh>
      {[-0.3, 0, 0.3].map((offset, index) => (
        <mesh key={index} position={[offset * h, h * 0.2, h * 0.095]}>
          <boxGeometry args={[h * 0.12, h * 0.26, h * 0.02]} />
          <meshStandardMaterial color="#140f0a" emissive="#3a2a10" emissiveIntensity={0.35} />
        </mesh>
      ))}
      {[-0.45, -0.15, 0.15, 0.45].map((offset, index) => (
        <mesh key={index} position={[offset * h, h * 0.3, h * 0.1]}>
          <boxGeometry args={[h * 0.04, h * 0.42, h * 0.04]} />
          <StdMaterial color={glow} glow={glow} intensity={0.4} />
        </mesh>
      ))}
      <mesh position={[0, h * 0.99, 0]}>
        <boxGeometry args={[h * 0.02, h * 0.1, h * 0.02]} />
        <StdMaterial color={glow} glow={glow} intensity={1.2} />
      </mesh>
      <mesh position={[0, h * 1.0, 0]}>
        <boxGeometry args={[h * 0.07, h * 0.02, h * 0.02]} />
        <StdMaterial color={glow} glow={glow} intensity={1.2} />
      </mesh>
    </group>
  );
}

function LandmarkModel({ kind, h, tint, glow }: LandmarkProps) {
  switch (kind) {
    case 'pearl':
      return <Pearl h={h} tint={tint} glow={glow} />;
    case 'pagoda':
      return <Pagoda h={h} tint={tint} glow={glow} />;
    case 'gate':
      return <Gate h={h} tint={tint} glow={glow} />;
    case 'temple':
      return <Temple h={h} tint={tint} glow={glow} />;
    case 'bridge':
      return <Bridge h={h} tint={tint} glow={glow} />;
    case 'dome':
      return <Dome h={h} tint={tint} glow={glow} />;
    case 'skyscraper':
      return <Skyscraper h={h} tint={tint} glow={glow} />;
    case 'twin':
      return <TwinTowers h={h} tint={tint} glow={glow} />;
    case 'wheel':
      return <Wheel h={h} tint={tint} glow={glow} />;
    case 'spiral':
      return <Spiral h={h} tint={tint} glow={glow} />;
    case 'needle':
      return <Needle h={h} tint={tint} glow={glow} />;
    case 'arch':
      return <Arch h={h} tint={tint} glow={glow} />;
    case 'tower':
    default:
      return <Tower h={h} tint={tint} glow={glow} />;
  }
}

export const SkylineCity: React.FC<SkylineCityProps> = ({ mode, cityId }) => {
  const city = useMemo(() => getCity(cityId), [cityId]);
  const rootRef = useRef<THREE.Group>(null);
  const buildingsRef = useRef<THREE.InstancedMesh>(null);

  const buildings = useMemo(() => generateBuildings(city.id), [city.id]);
  const windowTexture = useMemo(() => createWindowTexture(), []);
  const groundTexture = useMemo(() => createGroundTexture(), []);
  const labelTexture = useMemo(() => createLabelTexture(city), [city]);

  useEffect(() => () => windowTexture.dispose(), [windowTexture]);
  useEffect(() => () => groundTexture.dispose(), [groundTexture]);
  useEffect(() => () => labelTexture.dispose(), [labelTexture]);

  useLayoutEffect(() => {
    const mesh = buildingsRef.current;
    if (!mesh) return;

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    buildings.forEach((building, index) => {
      dummy.position.set(building.x, building.h / 2, building.z);
      dummy.rotation.set(0, building.rotation, 0);
      dummy.scale.set(building.w, building.h, building.d);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);

      color.setHSL(0.56 + building.shade * 0.04, 0.3, 0.16 + building.shade * 0.12);
      mesh.setColorAt(index, color);
    });

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [buildings]);

  useFrame((_, delta) => {
    if (!rootRef.current) return;
    const target = mode === TreeMode.FORMED ? 1 : 0.001;
    const next = THREE.MathUtils.damp(rootRef.current.scale.x, target, 3, delta);
    rootRef.current.scale.setScalar(next);
  });

  return (
    <group ref={rootRef} position={[0, GROUND_Y, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[80, 80]} />
        <meshStandardMaterial
          map={groundTexture}
          emissiveMap={groundTexture}
          emissive="#3a6f8f"
          emissiveIntensity={0.55}
          color="#060b12"
          roughness={0.6}
          metalness={0.5}
        />
      </mesh>

      <instancedMesh
        ref={buildingsRef}
        args={[undefined, undefined, buildings.length]}
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          map={windowTexture}
          emissiveMap={windowTexture}
          emissive="#ffffff"
          emissiveIntensity={1.05}
          color="#6b8296"
          roughness={0.55}
          metalness={0.35}
          toneMapped={false}
        />
      </instancedMesh>

      <LandmarkModel
        kind={city.landmark.kind}
        h={city.landmark.height}
        tint={city.landmark.tint}
        glow={city.landmark.glow}
      />

      <pointLight
        position={[0, city.landmark.height * 0.55, 2]}
        intensity={14}
        distance={22}
        color={city.landmark.glow}
      />

      <Billboard position={[0, city.landmark.height + 0.95, 0]}>
        <mesh>
          <planeGeometry args={[4.4, 1.1]} />
          <meshBasicMaterial map={labelTexture} transparent depthWrite={false} toneMapped={false} />
        </mesh>
      </Billboard>
    </group>
  );
};
