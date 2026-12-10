import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TreeMode } from '../types';

interface FestivalProps {
  mode: TreeMode;
}

const BURSTS = [
  [-9, 13, -4],
  [8, 14, -5],
  [-5, 17, -7],
  [6, 18, -6],
  [0, 15, -8],
  [11, 11, -4],
] as const;
const SPARKS_PER_BURST = 160;

const fireworkVertexShader = `
  uniform float uTime;
  uniform float uEnergy;
  attribute vec3 aVelocity;
  attribute float aDelay;
  attribute float aRandom;
  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    float rate = mix(0.18, 0.36, uEnergy);
    float t = fract(uTime * rate + aDelay);
    float age = t * 2.4;
    vec3 p = position + aVelocity * age;
    p.y -= 1.8 * age * age;

    vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = (4.0 * aRandom + 2.0) * (22.0 / -mvPosition.z) * (1.0 - t * 0.55);

    float appear = smoothstep(0.0, 0.035, t);
    vAlpha = appear * (1.0 - smoothstep(0.42, 1.0, t)) * mix(0.38, 1.0, uEnergy);
    vColor = mix(vec3(1.0, 0.22, 0.08), vec3(1.0, 0.86, 0.32), aRandom);
  }
`;

const fireworkFragmentShader = `
  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    float radius = distance(gl_PointCoord, vec2(0.5));
    if (radius > 0.5) discard;
    float glow = pow(1.0 - radius * 2.0, 1.4);
    gl_FragColor = vec4(vColor, vAlpha * glow);
  }
`;

function Fireworks({ mode }: FestivalProps) {
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const { positions, velocities, delays, randoms } = useMemo(() => {
    const count = BURSTS.length * SPARKS_PER_BURST;
    const positionArray = new Float32Array(count * 3);
    const velocityArray = new Float32Array(count * 3);
    const delayArray = new Float32Array(count);
    const randomArray = new Float32Array(count);

    for (let burst = 0; burst < BURSTS.length; burst += 1) {
      const center = BURSTS[burst];
      for (let spark = 0; spark < SPARKS_PER_BURST; spark += 1) {
        const index = burst * SPARKS_PER_BURST + spark;
        const offset = index * 3;
        positionArray[offset] = center[0];
        positionArray[offset + 1] = center[1];
        positionArray[offset + 2] = center[2];

        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const speed = 2.6 + Math.random() * 3.8;
        velocityArray[offset] = Math.sin(phi) * Math.cos(theta) * speed;
        velocityArray[offset + 1] = Math.cos(phi) * speed;
        velocityArray[offset + 2] = Math.sin(phi) * Math.sin(theta) * speed * 0.55;
        delayArray[index] = burst / BURSTS.length + Math.random() * 0.012;
        randomArray[index] = Math.random();
      }
    }

    return {
      positions: positionArray,
      velocities: velocityArray,
      delays: delayArray,
      randoms: randomArray,
    };
  }, []);

  const uniforms = useMemo(() => ({
    uTime: { value: 0 },
    uEnergy: { value: 0.3 },
  }), []);

  useFrame((state, delta) => {
    const material = materialRef.current;
    if (!material) return;
    material.uniforms.uTime.value = state.clock.elapsedTime;
    const target = mode === TreeMode.CHAOS ? 1 : 0.28;
    material.uniforms.uEnergy.value = THREE.MathUtils.damp(
      material.uniforms.uEnergy.value,
      target,
      4,
      delta
    );
  });

  return (
    <points frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-aVelocity" args={[velocities, 3]} />
        <bufferAttribute attach="attributes-aDelay" args={[delays, 1]} />
        <bufferAttribute attach="attributes-aRandom" args={[randoms, 1]} />
      </bufferGeometry>
      <shaderMaterial
        ref={materialRef}
        vertexShader={fireworkVertexShader}
        fragmentShader={fireworkFragmentShader}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

function Lantern({ position }: { position: [number, number, number] }) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (!groupRef.current) return;
    groupRef.current.rotation.z = Math.sin(state.clock.elapsedTime * 0.8 + position[0]) * 0.065;
  });

  return (
    <group ref={groupRef} position={position}>
      <mesh scale={[0.82, 1.02, 0.82]}>
        <sphereGeometry args={[1, 20, 14]} />
        <meshStandardMaterial color="#B51F24" emissive="#FF3428" emissiveIntensity={0.75} roughness={0.55} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[0, side * 0.94, 0]}>
          <cylinderGeometry args={[0.42, 0.42, 0.14, 16]} />
          <meshStandardMaterial color="#D8A83E" emissive="#FFD56A" emissiveIntensity={0.7} metalness={0.45} />
        </mesh>
      ))}
      <mesh position={[0, -1.35, 0]}>
        <cylinderGeometry args={[0.045, 0.09, 0.75, 8]} />
        <meshStandardMaterial color="#E3B34E" emissive="#FFC84A" emissiveIntensity={0.7} />
      </mesh>
      <pointLight intensity={5} distance={8} color="#FF6A35" />
    </group>
  );
}

function DiamondBackdrop({ mode }: FestivalProps) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    const target = mode === TreeMode.FORMED ? 1 : 0.001;
    const scale = THREE.MathUtils.damp(groupRef.current.scale.x, target, 4, delta);
    groupRef.current.scale.setScalar(scale);
  });

  return (
    <group ref={groupRef} position={[0, 9, -0.9]} rotation={[0, 0, Math.PI / 4]}>
      <mesh>
        <planeGeometry args={[7.85, 7.85]} />
        <meshStandardMaterial color="#D7A541" emissive="#FFCA55" emissiveIntensity={0.65} metalness={0.35} />
      </mesh>
      <mesh position={[0, 0, 0.025]}>
        <planeGeometry args={[7.5, 7.5]} />
        <meshStandardMaterial color="#8E111B" emissive="#C51F26" emissiveIntensity={0.5} roughness={0.65} />
      </mesh>
    </group>
  );
}

export const SpringFestival: React.FC<FestivalProps> = ({ mode }) => {
  return (
    <group>
      <DiamondBackdrop mode={mode} />
      <Lantern position={[-6.8, 12, -0.3]} />
      <Lantern position={[6.8, 12, -0.3]} />
      <Fireworks mode={mode} />
    </group>
  );
};
