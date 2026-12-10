import React, { useMemo, useRef, useLayoutEffect, useEffect } from 'react';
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

interface Uniforms {
  uProgress: { value: number };
  uTime: { value: number };
}

interface GpuMeshData {
  geometry: THREE.BufferGeometry;
  material: THREE.MeshStandardMaterial;
  count: number;
}

/**
 * 把过渡动画放到顶点着色器：chaos -> target 插值、漂浮、彩灯脉冲。
 * 球体与彩灯不再每帧在 CPU 上写 600 次矩阵。
 */
function createGpuMesh(
  data: InstanceData[],
  kind: 'ball' | 'light',
  uniforms: Uniforms
): GpuMeshData {
  const chaos = new Float32Array(data.length * 3);
  const target = new Float32Array(data.length * 3);
  const scale = new Float32Array(data.length);
  const speed = new Float32Array(data.length);
  const phase = new Float32Array(data.length);

  data.forEach((item, i) => {
    chaos.set([item.chaosPos.x, item.chaosPos.y, item.chaosPos.z], i * 3);
    target.set([item.targetPos.x, item.targetPos.y, item.targetPos.z], i * 3);
    scale[i] = item.scale;
    speed[i] = item.speed;
    phase[i] = item.chaosPos.x;
  });

  const geometry = new THREE.SphereGeometry(1, kind === 'light' ? 8 : 32, kind === 'light' ? 8 : 32);
  geometry.setAttribute('aChaos', new THREE.InstancedBufferAttribute(chaos, 3));
  geometry.setAttribute('aTarget', new THREE.InstancedBufferAttribute(target, 3));
  geometry.setAttribute('aScale', new THREE.InstancedBufferAttribute(scale, 1));
  geometry.setAttribute('aSpeed', new THREE.InstancedBufferAttribute(speed, 1));
  geometry.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phase, 1));

  const material =
    kind === 'ball'
      ? new THREE.MeshStandardMaterial({ roughness: 0.1, metalness: 0.9, envMapIntensity: 1.5 })
      : new THREE.MeshStandardMaterial({
          roughness: 1,
          metalness: 0,
          color: new THREE.Color('white'),
          emissive: new THREE.Color('white'),
          emissiveIntensity: 2,
          toneMapped: false,
        });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uProgress = uniforms.uProgress;
    shader.uniforms.uTime = uniforms.uTime;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec3 aChaos;
        attribute vec3 aTarget;
        attribute float aScale;
        attribute float aSpeed;
        attribute float aPhase;
        uniform float uProgress;
        uniform float uTime;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float ornamentP = smoothstep(0.0, 1.0, clamp(uProgress * aSpeed, 0.0, 1.0));
        vec3 ornamentPos = mix(aChaos, aTarget, ornamentP);
        if (ornamentP > 0.9) {
          ornamentPos.y += sin(uTime * 2.0 + aPhase) * 0.003;
        }
        transformed = position * aScale;
        ${
          kind === 'light'
            ? 'transformed *= 1.0 + sin(uTime * 5.0 + aPhase) * 0.3;'
            : ''
        }
        transformed += ornamentPos;`
      );
  };
  material.customProgramCacheKey = () => `ornament-${kind}`;

  return { geometry, material, count: data.length };
}

export const Ornaments: React.FC<OrnamentsProps> = ({ mode, count = OrnConfig.COUNT, theme }) => {
  const ballsRef = useRef<THREE.InstancedMesh | null>(null);
  const giftsRef = useRef<THREE.InstancedMesh | null>(null);
  const lightsRef = useRef<THREE.InstancedMesh | null>(null);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const progressRef = useRef(0);

  const uniforms = useMemo<Uniforms>(
    () => ({ uProgress: { value: 0 }, uTime: { value: 0 } }),
    []
  );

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
      const color = type === 'light' ? new THREE.Color('#FFFFAA') : palette[Math.floor(Math.random() * palette.length)];

      const data: InstanceData = { chaosPos, targetPos, type, color, scale, speed: 0.5 + Math.random() * 1.5 };

      if (type === 'ball') _balls.push(data);
      else if (type === 'gift') _gifts.push(data);
      else _lights.push(data);
    }

    return { ballsData: _balls, giftsData: _gifts, lightsData: _lights };
  }, [count, theme]);

  const ballMesh = useMemo(() => createGpuMesh(ballsData, 'ball', uniforms), [ballsData, uniforms]);
  const lightMesh = useMemo(() => createGpuMesh(lightsData, 'light', uniforms), [lightsData, uniforms]);

  useEffect(() => {
    return () => {
      ballMesh.geometry.dispose();
      ballMesh.material.dispose();
    };
  }, [ballMesh]);

  useEffect(() => {
    return () => {
      lightMesh.geometry.dispose();
      lightMesh.material.dispose();
    };
  }, [lightMesh]);

  useLayoutEffect(() => {
    const identity = new THREE.Matrix4();

    const balls = ballsRef.current;
    if (balls) {
      ballsData.forEach((item, i) => {
        balls.setColorAt(i, item.color);
        balls.setMatrixAt(i, identity);
      });
      if (balls.instanceColor) balls.instanceColor.needsUpdate = true;
      balls.instanceMatrix.needsUpdate = true;
    }

    const gifts = giftsRef.current;
    if (gifts) {
      giftsData.forEach((item, i) => {
        gifts.setColorAt(i, item.color);
      });
      if (gifts.instanceColor) gifts.instanceColor.needsUpdate = true;
    }

    const lights = lightsRef.current;
    if (lights) {
      lightsData.forEach((_item, i) => lights.setMatrixAt(i, identity));
      lights.instanceMatrix.needsUpdate = true;
    }
  }, [ballsData, giftsData, lightsData, ballMesh, lightMesh]);

  useFrame((state, delta) => {
    progressRef.current = THREE.MathUtils.lerp(
      progressRef.current,
      mode === TreeMode.FORMED ? 1 : 0,
      delta * OrnConfig.PROGRESS_LERP
    );
    const p = progressRef.current;
    uniforms.uProgress.value = p;
    uniforms.uTime.value = state.clock.elapsedTime;

    const gifts = giftsRef.current;
    if (!gifts || giftsData.length === 0) return;

    const { GIFT_ROTATION_SPEED_X, GIFT_ROTATION_SPEED_Y } = OrnConfig;
    const time = state.clock.elapsedTime;

    for (let i = 0; i < giftsData.length; i++) {
      const d = giftsData[i];
      const localP = THREE.MathUtils.clamp(smoothstep(p * d.speed), 0, 1);

      dummy.position.set(
        d.chaosPos.x + (d.targetPos.x - d.chaosPos.x) * localP,
        d.chaosPos.y + (d.targetPos.y - d.chaosPos.y) * localP,
        d.chaosPos.z + (d.targetPos.z - d.chaosPos.z) * localP
      );

      if (localP > 0.9) {
        dummy.position.y += Math.sin(time * 2 + d.chaosPos.x) * 0.003;
      }

      dummy.rotation.set(
        time * GIFT_ROTATION_SPEED_X + d.chaosPos.x,
        time * GIFT_ROTATION_SPEED_Y + d.chaosPos.y,
        0
      );
      dummy.scale.setScalar(d.scale);

      dummy.updateMatrix();
      gifts.setMatrixAt(i, dummy.matrix);
    }
    gifts.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <instancedMesh
        ref={ballsRef}
        args={[ballMesh.geometry, ballMesh.material, ballMesh.count]}
        frustumCulled={false}
      />

      <instancedMesh ref={giftsRef} args={[undefined, undefined, giftsData.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.3} metalness={0.5} color="#ffffff" />
      </instancedMesh>

      <instancedMesh
        ref={lightsRef}
        args={[lightMesh.geometry, lightMesh.material, lightMesh.count]}
        frustumCulled={false}
      />
    </>
  );
};
