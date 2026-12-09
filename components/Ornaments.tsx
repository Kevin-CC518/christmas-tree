import React, { useMemo, useRef, useLayoutEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TreeMode } from '../types';

interface OrnamentsProps {
  mode: TreeMode;
  count: number;
}

type OrnamentType = 'ball' | 'gift' | 'light';

interface InstanceData {
  chaosPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  type: OrnamentType;
  color: THREE.Color;
  scale: number;
  speed: number;
}

function smoothstep(t) {
  return t * t * (3 - 2 * t);
}

export const Ornaments: React.FC<OrnamentsProps> = ({ mode, count }) => {
  const ballsRef = useRef<THREE.InstancedMesh>(null);
  const giftsRef = useRef<THREE.InstancedMesh>(null);
  const lightsRef = useRef<THREE.InstancedMesh>(null);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const progressRef = useRef(0);

  const { ballsData, giftsData, lightsData } = useMemo(() => {
    const _balls: InstanceData[] = [];
    const _gifts: InstanceData[] = [];
    const _lights: InstanceData[] = [];

    const height = 11;
    const maxRadius = 4.5;

    const gold = new THREE.Color("#D4AF37");
    const red = new THREE.Color("#8B0000");
    const whiteGold = new THREE.Color("#F5E6BF");

    const palette = [gold, red, gold, whiteGold];

    for (let i = 0; i < count; i++) {
      const rnd = Math.random();
      let type: OrnamentType = 'ball';
      if (rnd > 0.8) type = 'gift';
      if (rnd > 0.9) type = 'light';

      const yNorm = Math.pow(Math.random(), 2.5);
      const y = yNorm * height + 0.5;
      const rScale = 1 - yNorm;
      const theta = y * 10 + Math.random() * Math.PI * 2;

      const r = maxRadius * rScale + Math.random() * 0.5;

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

      const data: InstanceData = {
        chaosPos,
        targetPos,
        type,
        color,
        scale,
        speed: 0.5 + Math.random() * 1.5,
      };

      if (type === 'ball') _balls.push(data);
      else if (type === 'gift') _gifts.push(data);
      else _lights.push(data);
    }

    return { ballsData: _balls, giftsData: _gifts, lightsData: _lights };
  }, [count]);

  useLayoutEffect(() => {
    [
      { ref: ballsRef, data: ballsData },
      { ref: giftsRef, data: giftsData },
      { ref: lightsRef, data: lightsData }
    ].forEach(({ ref, data }) => {
      if (ref.current) {
        data.forEach((d, i) => {
          ref.current!.setColorAt(i, d.color);
        });
        ref.current.instanceColor!.needsUpdate = true;
      }
    });
  }, [ballsData, giftsData, lightsData]);

  useFrame((state, delta) => {
    const target = mode === TreeMode.FORMED ? 1 : 0;
    progressRef.current = THREE.MathUtils.lerp(progressRef.current, target, delta * 1.5);
    const p = progressRef.current;
    const time = state.clock.elapsedTime;

    const updateMesh = (ref: React.RefObject<THREE.InstancedMesh>, data: InstanceData[]) => {
      if (!ref.current) return;

      data.forEach((d, i) => {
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
          dummy.rotation.x += delta * 0.5;
          dummy.rotation.y += delta * 0.2;
        } else {
          dummy.lookAt(0, dummy.position.y, 0);
        }

        let s = d.scale;
        if (d.type === 'light') {
          s *= 1 + Math.sin(time * 5 + d.chaosPos.y) * 0.3;
        }
        dummy.scale.setScalar(s);

        dummy.updateMatrix();
        ref.current!.setMatrixAt(i, dummy.matrix);
      });

      ref.current.instanceMatrix.needsUpdate = true;
    };

    updateMesh(ballsRef, ballsData);
    updateMesh(giftsRef, giftsData);
    updateMesh(lightsRef, lightsData);
  });

  return (
    <>
      {/* Balls: High Gloss Gold/Red */}
      <instancedMesh ref={ballsRef} args={[undefined, undefined, ballsData.length]}>
        <sphereGeometry args={[1, 32, 32]} />
        <meshStandardMaterial 
          roughness={0.1} 
          metalness={0.9} 
          envMapIntensity={1.5}
        />
      </instancedMesh>

      {/* Gifts: Cubes with ribbons (simplified as cubes) */}
      <instancedMesh ref={giftsRef} args={[undefined, undefined, giftsData.length]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial 
          roughness={0.3} 
          metalness={0.5} 
          color="#white" // Tinted by instance color
        />
      </instancedMesh>

      {/* Lights: Emissive small spheres */}
      <instancedMesh ref={lightsRef} args={[undefined, undefined, lightsData.length]}>
        <sphereGeometry args={[1, 8, 8]} />
        <meshStandardMaterial 
          emissive="white"
          emissiveIntensity={2}
          toneMapped={false}
          color="white" // Tinted by instance color (yellowish)
        />
      </instancedMesh>
    </>
  );
};