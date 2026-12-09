import React, { useMemo, useRef, useLayoutEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TreeMode } from '../types';
import { ORNAMENTS as OrnConfig, type ThemePalette } from '../constants';

interface OrnamentsProps {
  mode: TreeMode;
  count?: number;
  theme: ThemePalette;
}

export type OrnamentType = 'ball' | 'gift' | 'light';

export interface InstanceData {
  chaosPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  type: OrnamentType;
  color: THREE.Color;
  scale: number;
  speed: number;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

interface MeshGroup {
  ref: React.RefObject<THREE.InstancedMesh | null>;
  data: InstanceData[];
}

export const Ornaments: React.FC<OrnamentsProps> = ({ mode, count = OrnConfig.COUNT, theme }) => {
  const ballsRef = useRef<THREE.InstancedMesh | null>(null);
  const giftsRef = useRef<THREE.InstancedMesh | null>(null);
  const lightsRef = useRef<THREE.InstancedMesh | null>(null);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const progressRef = useRef(0);

  const { ballsData, giftsData, lightsData } = useMemo(() => {
    const _balls: InstanceData[] = [];
    const _gifts: InstanceData[] = [];
    const _lights: InstanceData[] = [];

    const { HEIGHT, MAX_RADIUS } = OrnConfig;

    const accent = new THREE.Color(theme.accent);
    const sapphire = new THREE.Color(theme.sapphire);
    const silver = new THREE.Color(theme.silver);
    const palette = [accent, sapphire, accent, silver];

    for (let i = 0; i < count; i++) {
      const rnd = Math.random();
      let type: OrnamentType = 'ball';
      if (rnd > 0.8) type = 'gift';
      if (rnd > 0.9) type = 'light';

      const yNorm = Math.pow(Math.random(), 2.5);
      const y = yNorm * HEIGHT + 0.5;
      const rScale = 1 - yNorm;
      const theta = y * 10 + Math.random() * Math.PI * 2;
      const r = MAX_RADIUS * rScale + Math.random() * 0.5;

      const targetPos = new THREE.Vector3(
        r * Math.cos(theta),
        y,
        r * Math.sin(theta)
      );

      const cR = 15 + Math.random() * 15;
      const cTheta = Math.random() * Math.PI * 2;
      const cPhi = Math.acos(2 * Math.random() - 1);
      const chaosPos = new THREE.Vector3(
        cR * Math.sin(cPhi) * Math.cos(cTheta),
        cR * Math.sin(cPhi) * Math.sin(cTheta) + 5,
        cR * Math.cos(cPhi)
      );

      const scale = type === 'light' ? 0.15 : 0.2 + Math.random() * 0.25;
      const color = type === 'light' ? new THREE.Color("#FFFFAA") : palette[Math.floor(Math.random() * palette.length)];

      const data: InstanceData = { chaosPos, targetPos, type, color, scale, speed: 0.5 + Math.random() * 1.5 };

      if (type === 'ball') _balls.push(data);
      else if (type === 'gift') _gifts.push(data);
      else _lights.push(data);
    }

    return { ballsData: _balls, giftsData: _gifts, lightsData: _lights };
  }, [count, theme]);

  useLayoutEffect(() => {
    const groups: MeshGroup[] = [
      { ref: ballsRef, data: ballsData },
      { ref: giftsRef, data: giftsData },
      { ref: lightsRef, data: lightsData },
    ];
    for (const { ref, data } of groups) {
      if (ref.current) {
        data.forEach((d, i) => {
          ref.current!.setColorAt(i, d.color);
        });
        ref.current.instanceColor!.needsUpdate = true;
      }
    }
  }, [ballsData, giftsData, lightsData]);

  useFrame((state, delta) => {
    progressRef.current = THREE.MathUtils.lerp(progressRef.current, mode === TreeMode.FORMED ? 1 : 0, delta * OrnConfig.PROGRESS_LERP);
    const p = progressRef.current;
    const time = state.clock.elapsedTime;

    const updateMesh = (mesh: THREE.InstancedMesh, data: InstanceData[]) => {
      const { GIFT_ROTATION_SPEED_X, GIFT_ROTATION_SPEED_Y, LIGHT_PULSE_SPEED, LIGHT_PULSE_STRENGTH } = OrnConfig;

      for (let i = 0; i < data.length; i++) {
        const d = data[i];
        const localP = THREE.MathUtils.clamp(smoothstep(p * d.speed), 0, 1);

        dummy.position.set(
          d.chaosPos.x + (d.targetPos.x - d.chaosPos.x) * localP,
          d.chaosPos.y + (d.targetPos.y - d.chaosPos.y) * localP,
          d.chaosPos.z + (d.targetPos.z - d.chaosPos.z) * localP
        );

        if (localP > 0.9) {
          dummy.position.y += Math.sin(time * 2 + d.chaosPos.x) * 0.003;
        }

        if (d.type === 'gift') {
          dummy.rotation.x += delta * GIFT_ROTATION_SPEED_X;
          dummy.rotation.y += delta * GIFT_ROTATION_SPEED_Y;
        } else {
          dummy.lookAt(0, dummy.position.y, 0);
        }

        let s = d.scale;
        if (d.type === 'light') {
          s *= 1 + Math.sin(time * LIGHT_PULSE_SPEED + d.chaosPos.y) * LIGHT_PULSE_STRENGTH;
        }
        dummy.scale.setScalar(s);

        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    };

    if (ballsRef.current) updateMesh(ballsRef.current, ballsData);
    if (giftsRef.current) updateMesh(giftsRef.current, giftsData);
    if (lightsRef.current) updateMesh(lightsRef.current, lightsData);
  });

  return (
    <>
      <instancedMesh ref={ballsRef} args={[undefined, undefined, ballsData.length]}>
        <sphereGeometry args={[1, 32, 32]} />
        <meshStandardMaterial roughness={0.1} metalness={0.9} envMapIntensity={1.5} />
      </instancedMesh>

      <instancedMesh ref={giftsRef} args={[undefined, undefined, giftsData.length]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.3} metalness={0.5} color="#ffffff" />
      </instancedMesh>

      <instancedMesh ref={lightsRef} args={[undefined, undefined, lightsData.length]}>
        <sphereGeometry args={[1, 8, 8]} />
        <meshStandardMaterial emissive="white" emissiveIntensity={2} toneMapped={false} color="white" />
      </instancedMesh>
    </>
  );
};