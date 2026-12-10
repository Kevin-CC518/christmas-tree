import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TreeMode } from '../types';

interface MoonFestivalProps {
  mode: TreeMode;
}

const PETAL_COUNT = 240;
const PETAL_MIN_Y = 4.2;
const PETAL_RANGE = 13.8;
const RABBIT_BASE_Y = 8.0;

const petalVertexShader = `
  uniform float uTime;
  attribute float aRandom;
  varying float vAlpha;

  void main() {
    float speed = 0.32 + aRandom * 0.4;
    vec3 p = position;
    p.y = mod(position.y - ${PETAL_MIN_Y.toFixed(1)} - uTime * speed, ${PETAL_RANGE.toFixed(1)}) + ${PETAL_MIN_Y.toFixed(1)};
    p.x += sin(uTime * 0.75 + aRandom * 24.0) * 0.65;
    p.z += cos(uTime * 0.5 + aRandom * 18.0) * 0.25;

    vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = (2.5 + aRandom * 3.5) * (20.0 / -mvPosition.z);
    vAlpha = 0.35 + aRandom * 0.6;
  }
`;

const petalFragmentShader = `
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    uv.x *= 1.65;
    float radius = length(uv);
    if (radius > 0.5) discard;
    float glow = 1.0 - radius * 2.0;
    gl_FragColor = vec4(vec3(1.0, 0.72, 0.25), glow * vAlpha);
  }
`;

function FallingPetals() {
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const { positions, randoms } = useMemo(() => {
    const positionArray = new Float32Array(PETAL_COUNT * 3);
    const randomArray = new Float32Array(PETAL_COUNT);
    for (let i = 0; i < PETAL_COUNT; i += 1) {
      positionArray[i * 3] = (Math.random() - 0.5) * 17;
      positionArray[i * 3 + 1] = PETAL_MIN_Y + Math.random() * PETAL_RANGE;
      positionArray[i * 3 + 2] = -2 + Math.random() * 5;
      randomArray[i] = Math.random();
    }
    return { positions: positionArray, randoms: randomArray };
  }, []);
  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), []);

  useFrame((state) => {
    if (materialRef.current) {
      materialRef.current.uniforms.uTime.value = state.clock.elapsedTime;
    }
  });

  return (
    <points frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-aRandom" args={[randoms, 1]} />
      </bufferGeometry>
      <shaderMaterial
        ref={materialRef}
        vertexShader={petalVertexShader}
        fragmentShader={petalFragmentShader}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

function Rabbit({ mode }: MoonFestivalProps) {
  const groupRef = useRef<THREE.Group>(null);
  const previousMode = useRef(mode);
  const jumpStartedAt = useRef(-10);

  useFrame((state, delta) => {
    const group = groupRef.current;
    if (!group) return;

    if (previousMode.current !== mode) {
      if (mode === TreeMode.FORMED) jumpStartedAt.current = state.clock.elapsedTime;
      previousMode.current = mode;
    }

    const targetScale = mode === TreeMode.FORMED ? 1 : 0.001;
    const scale = THREE.MathUtils.damp(group.scale.x, targetScale, 5, delta);
    group.scale.setScalar(scale);

    const jumpAge = state.clock.elapsedTime - jumpStartedAt.current;
    const jump = jumpAge >= 0 && jumpAge < 0.9
      ? Math.sin((jumpAge / 0.9) * Math.PI) * 0.6
      : 0;
    group.position.y = RABBIT_BASE_Y + jump;
  });

  return (
    <group ref={groupRef} position={[1.0, RABBIT_BASE_Y, 0.65]}>
      <mesh scale={[0.76, 0.94, 0.13]}>
        <sphereGeometry args={[1, 20, 14]} />
        <meshBasicMaterial color="#142037" />
      </mesh>
      <mesh position={[0.26, 0.92, 0.01]} scale={[0.48, 0.48, 0.13]}>
        <sphereGeometry args={[1, 18, 12]} />
        <meshBasicMaterial color="#142037" />
      </mesh>
      <mesh position={[0.06, 1.68, 0]} rotation={[0, 0, 0.18]} scale={[0.16, 0.78, 0.08]}>
        <sphereGeometry args={[1, 14, 10]} />
        <meshBasicMaterial color="#142037" />
      </mesh>
      <mesh position={[0.47, 1.62, 0]} rotation={[0, 0, -0.12]} scale={[0.15, 0.72, 0.08]}>
        <sphereGeometry args={[1, 14, 10]} />
        <meshBasicMaterial color="#142037" />
      </mesh>
      <mesh position={[0.55, -0.66, 0]} scale={[0.76, 0.28, 0.13]}>
        <sphereGeometry args={[1, 16, 10]} />
        <meshBasicMaterial color="#142037" />
      </mesh>
      <mesh position={[-0.7, 0.12, 0]} scale={[0.25, 0.25, 0.1]}>
        <sphereGeometry args={[1, 12, 8]} />
        <meshBasicMaterial color="#142037" />
      </mesh>
      <mesh position={[0.5, 1.02, 0.15]}>
        <sphereGeometry args={[0.055, 10, 8]} />
        <meshBasicMaterial color="#FFD875" toneMapped={false} />
      </mesh>
    </group>
  );
}

export const MoonFestival: React.FC<MoonFestivalProps> = ({ mode }) => {
  return (
    <group>
      <Rabbit mode={mode} />
      <FallingPetals />
      <pointLight position={[0, 10, 4]} intensity={7} distance={22} color="#FFD98A" />
    </group>
  );
};
