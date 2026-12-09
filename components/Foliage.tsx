import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TreeMode } from '../types';
import { FOLIAGE, type ThemePalette } from '../constants';

interface FoliageProps {
  mode: TreeMode;
  count?: number;
  theme: ThemePalette;
}

const vertexShader = `
  uniform float uTime;
  uniform float uProgress;
  uniform vec3 uSilver;
  uniform vec3 uIce;
  uniform vec3 uSapphire;
  
  attribute vec3 aChaosPos;
  attribute vec3 aTargetPos;
  attribute float aRandom;
  
  varying vec3 vColor;
  varying float vAlpha;
  varying float vSparkle;

  float cubicInOut(float t) {
    return t < 0.5
      ? 4.0 * t * t * t
      : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0;
  }

  void main() {
    float localProgress = clamp(uProgress * 1.2 - aRandom * 0.2, 0.0, 1.0);
    float easedProgress = cubicInOut(localProgress);

    vec3 newPos = mix(aChaosPos, aTargetPos, easedProgress);
    
    if (easedProgress > 0.9) {
      newPos.x += sin(uTime * 2.0 + newPos.y) * 0.05;
      newPos.z += cos(uTime * 1.5 + newPos.y) * 0.05;
    }

    vec4 mvPosition = modelViewMatrix * vec4(newPos, 1.0);
    
    gl_PointSize = (4.0 * aRandom + 2.0) * (20.0 / -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;

    vec3 silverColor = uSilver;
    vec3 sapphireColor = uSapphire;
    vec3 iceColor = uIce;
    
    float sparkle = sin(uTime * 5.0 + aRandom * 100.0);
    vec3 finalIce = mix(sapphireColor, iceColor, aRandom * 0.35);
    
    vColor = mix(silverColor, finalIce, easedProgress);
    
    if (sparkle > 0.92) {
      float sparkleIntensity = (sparkle - 0.92) / 0.08;
      vColor += vec3(1.0, 1.0, 1.0) * sparkleIntensity * 0.6;
      vSparkle = sparkleIntensity;
    } else {
      vSparkle = 0.0;
    }

    vAlpha = 1.0;
  }
`;

const fragmentShader = `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vSparkle;

  void main() {
    float r = distance(gl_PointCoord, vec2(0.5));
    if (r > 0.5) discard;

    float glow = 1.0 - (r * 2.0);
    glow = pow(glow, 1.5);

    vec3 finalColor = vColor;
    if (vSparkle > 0.0) {
      finalColor += vec3(1.0) * vSparkle * (1.0 - r * 2.0);
    }

    gl_FragColor = vec4(finalColor, vAlpha * glow);
  }
`;

export const Foliage: React.FC<FoliageProps> = ({ mode, count = FOLIAGE.PARTICLE_COUNT, theme }) => {
  const meshRef = useRef<THREE.Points>(null);
  const progressRef = useRef(0);

  const { chaosPositions, targetPositions, randoms } = useMemo(() => {
    const chaos = new Float32Array(count * 3);
    const target = new Float32Array(count * 3);
    const rnd = new Float32Array(count);

    const goldenRatio = (1 + Math.sqrt(5)) / 2;
    const { HEIGHT, MAX_RADIUS } = FOLIAGE;

    for (let i = 0; i < count; i++) {
      const r = 25 * Math.cbrt(Math.random());
      const theta = Math.random() * 2 * Math.PI;
      const phi = Math.acos(2 * Math.random() - 1);
      
      chaos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      chaos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) + 5;
      chaos[i * 3 + 2] = r * Math.cos(phi);

      const yNorm = i / count; 
      const y = yNorm * HEIGHT;
      const currentRadius = MAX_RADIUS * (1 - yNorm);
      const angle = 2 * Math.PI * goldenRatio * i;

      target[i * 3] = Math.cos(angle) * currentRadius;
      target[i * 3 + 1] = y;
      target[i * 3 + 2] = Math.sin(angle) * currentRadius;

      rnd[i] = Math.random();
    }

    return { chaosPositions: chaos, targetPositions: target, randoms: rnd };
  }, [count]);

  const uniforms = useMemo(() => ({
    uTime: { value: 0 },
    uProgress: { value: 0 },
    uSilver: { value: new THREE.Color(theme.silver) },
    uIce: { value: new THREE.Color(theme.ice) },
    uSapphire: { value: new THREE.Color(theme.sapphire) },
  }), [theme]);

  useFrame((state, delta) => {
    if (!meshRef.current) return;
    
    const material = meshRef.current.material as THREE.ShaderMaterial;
    material.uniforms.uTime.value = state.clock.elapsedTime;
    
    const target = mode === TreeMode.FORMED ? 1 : 0;
    progressRef.current = THREE.MathUtils.lerp(progressRef.current, target, delta * FOLIAGE.PROGRESS_LERP);
    material.uniforms.uProgress.value = progressRef.current;
  });

  return (
    <points ref={meshRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          args={[chaosPositions, 3]}
        />
        <bufferAttribute
          attach="attributes-aChaosPos"
          args={[chaosPositions, 3]}
        />
        <bufferAttribute
          attach="attributes-aTargetPos"
          args={[targetPositions, 3]}
        />
        <bufferAttribute
          attach="attributes-aRandom"
          args={[randoms, 1]}
        />
      </bufferGeometry>
      <shaderMaterial
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
};