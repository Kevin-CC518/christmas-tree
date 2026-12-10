import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Billboard } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TreeMode } from '../types';

interface AudioSpectrumProps {
  mode: TreeMode;
  enabled: boolean;
}

type AudioStatus = 'disabled' | 'requesting' | 'active' | 'error';

const BIN_COUNT = 128;
const BAR_COUNT = 96;
const WAVE_POINT_COUNT = 1536;
const CENTER_Y = 9;
const GROUND_Y = 4.35;
const BAR_RADIUS = 5.8;

const waveVertexShader = `
  uniform float uTime;
  uniform float uBass;
  uniform sampler2D uSpectrum;
  attribute float aBand;
  attribute float aRandom;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float spectrum = texture2D(uSpectrum, vec2(aBand, 0.5)).r;
    vec3 p = position;
    vec2 radial = normalize(p.xy - vec2(0.0, 9.0));
    p.xy += radial * spectrum * (0.35 + aRandom * 0.35 + uBass * 0.18);
    p.z += sin(aBand * 32.0 - uTime * 2.0) * spectrum * 0.35;
    p.y += sin(aBand * 54.0 - uTime * 3.0) * 0.08;

    vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = (2.0 + aRandom * 3.0 + spectrum * 4.0) * (20.0 / -mvPosition.z);

    vColor = mix(vec3(0.18, 0.78, 1.0), vec3(0.9, 0.25, 1.0), spectrum * 0.75 + aRandom * 0.2);
    vAlpha = 0.25 + spectrum * 0.75;
  }
`;

const waveFragmentShader = `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float radius = distance(gl_PointCoord, vec2(0.5));
    if (radius > 0.5) discard;
    float glow = pow(1.0 - radius * 2.0, 1.35);
    gl_FragColor = vec4(vColor, glow * vAlpha);
  }
`;

function createStatusTexture(status: Exclude<AudioStatus, 'active'>): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  const text = status === 'requesting'
    ? '正在请求麦克风授权…'
    : status === 'error'
      ? '麦克风不可用 · 当前为待机律动'
      : '麦克风未启用 · 请在设置中开启';

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '46px "Microsoft YaHei", "PingFang SC", sans-serif';
  ctx.shadowColor = '#55DFFF';
  ctx.shadowBlur = 24;
  ctx.fillStyle = '#D8FAFF';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export const AudioSpectrum: React.FC<AudioSpectrumProps> = ({ mode, enabled }) => {
  const [status, setStatus] = useState<AudioStatus>(enabled ? 'requesting' : 'disabled');
  const analyserRef = useRef<AnalyserNode | null>(null);
  const visualRef = useRef<THREE.Group>(null);
  const barsRef = useRef<THREE.InstancedMesh>(null);
  const waveMaterialRef = useRef<THREE.ShaderMaterial>(null);
  const lightRef = useRef<THREE.PointLight>(null);
  const bassRef = useRef(0.1);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const spectrumData = useMemo(() => new Uint8Array(BIN_COUNT), []);
  const spectrumTexture = useMemo(() => {
    const texture = new THREE.DataTexture(spectrumData, BIN_COUNT, 1, THREE.RedFormat);
    texture.minFilter = THREE.NearestFilter;
    texture.magFilter = THREE.NearestFilter;
    texture.unpackAlignment = 1;
    texture.needsUpdate = true;
    return texture;
  }, [spectrumData]);

  const waveGeometry = useMemo(() => {
    const positions = new Float32Array(WAVE_POINT_COUNT * 3);
    const bands = new Float32Array(WAVE_POINT_COUNT);
    const randoms = new Float32Array(WAVE_POINT_COUNT);
    const radii = [2.8, 3.35, 3.9];

    for (let i = 0; i < WAVE_POINT_COUNT; i += 1) {
      const bandIndex = i % BIN_COUNT;
      const ring = Math.floor(i / BIN_COUNT) % radii.length;
      const angle = (bandIndex / BIN_COUNT) * Math.PI * 2 + (Math.random() - 0.5) * 0.025;
      const radius = radii[ring] + (Math.random() - 0.5) * 0.16;
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = CENTER_Y + Math.sin(angle) * radius;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 0.5;
      bands[i] = bandIndex / (BIN_COUNT - 1);
      randoms[i] = Math.random();
    }

    return { positions, bands, randoms };
  }, []);

  const waveUniforms = useMemo(() => ({
    uTime: { value: 0 },
    uBass: { value: 0.1 },
    uSpectrum: { value: spectrumTexture },
  }), [spectrumTexture]);

  const labelTexture = useMemo(
    () => status === 'active' ? null : createStatusTexture(status),
    [status]
  );

  useEffect(() => () => spectrumTexture.dispose(), [spectrumTexture]);
  useEffect(() => () => labelTexture?.dispose(), [labelTexture]);

  useEffect(() => {
    let disposed = false;
    let stream: MediaStream | null = null;
    let context: AudioContext | null = null;
    let source: MediaStreamAudioSourceNode | null = null;
    let analyser: AnalyserNode | null = null;

    const stop = () => {
      analyserRef.current = null;
      try { source?.disconnect(); } catch {}
      try { analyser?.disconnect(); } catch {}
      stream?.getTracks().forEach((track) => track.stop());
      if (context && context.state !== 'closed') void context.close().catch(() => {});
    };

    if (!enabled) {
      stop();
      setStatus('disabled');
      return;
    }

    setStatus('requesting');
    const start = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('getUserMedia unavailable');
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
          },
          video: false,
        });
        if (disposed) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        context = new AudioContext();
        if (context.state === 'suspended') await context.resume();
        analyser = context.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.78;
        analyser.minDecibels = -85;
        analyser.maxDecibels = -25;
        source = context.createMediaStreamSource(stream);
        source.connect(analyser);
        // 不连接 destination，避免把麦克风声音回放到扬声器
        analyserRef.current = analyser;
        if (!disposed) setStatus('active');
      } catch {
        if (!disposed) setStatus('error');
        stop();
      }
    };

    void start();
    return () => {
      disposed = true;
      stop();
    };
  }, [enabled]);

  useLayoutEffect(() => {
    const mesh = barsRef.current;
    if (!mesh) return;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const color = new THREE.Color();
    for (let i = 0; i < BAR_COUNT; i += 1) {
      color.setHSL(0.51 + (i / BAR_COUNT) * 0.28, 0.85, 0.58);
      mesh.setColorAt(i, color);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, []);

  useFrame((state, delta) => {
    const time = state.clock.elapsedTime;
    const analyser = analyserRef.current;
    let bassTarget = 0.1;

    if (analyser && status === 'active') {
      analyser.getByteFrequencyData(spectrumData);
      let bass = 0;
      for (let i = 0; i < 12; i += 1) bass += spectrumData[i] / 255;
      bassTarget = bass / 12;
    } else {
      // 未启用麦克风时使用低频待机波形，不读取任何设备数据
      for (let i = 0; i < BIN_COUNT; i += 1) {
        const wave = 0.5 + Math.sin(time * 1.4 + i * 0.16) * 0.24 + Math.sin(time * 0.7 + i * 0.05) * 0.16;
        spectrumData[i] = Math.max(0, Math.floor(18 + 72 * wave * Math.exp(-i / 70)));
      }
      bassTarget = 0.1 + Math.sin(time * 1.2) * 0.035;
    }
    spectrumTexture.needsUpdate = true;
    bassRef.current = THREE.MathUtils.damp(bassRef.current, bassTarget, 7, delta);

    if (waveMaterialRef.current) {
      waveMaterialRef.current.uniforms.uTime.value = time;
      waveMaterialRef.current.uniforms.uBass.value = bassRef.current;
    }
    if (lightRef.current) lightRef.current.intensity = 3 + bassRef.current * 10;

    const bars = barsRef.current;
    if (bars) {
      for (let i = 0; i < BAR_COUNT; i += 1) {
        const normalized = i / BAR_COUNT;
        const mirrored = normalized < 0.5 ? normalized * 2 : (1 - normalized) * 2;
        const band = Math.min(BIN_COUNT - 1, Math.floor(mirrored * (BIN_COUNT - 1)));
        const value = spectrumData[band] / 255;
        const height = 0.35 + value * 5.8;
        const angle = normalized * Math.PI * 2;
        dummy.position.set(Math.cos(angle) * BAR_RADIUS, GROUND_Y + height / 2, Math.sin(angle) * BAR_RADIUS);
        dummy.rotation.set(0, -angle, 0);
        dummy.scale.set(0.15, height, 0.3);
        dummy.updateMatrix();
        bars.setMatrixAt(i, dummy.matrix);
      }
      bars.instanceMatrix.needsUpdate = true;
    }

    if (visualRef.current) {
      const target = mode === TreeMode.FORMED ? 1 : 0.001;
      const scale = THREE.MathUtils.damp(visualRef.current.scale.x, target, 4, delta);
      visualRef.current.scale.setScalar(scale);
    }
  });

  return (
    <group>
      <group ref={visualRef}>
        <points frustumCulled={false}>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[waveGeometry.positions, 3]} />
            <bufferAttribute attach="attributes-aBand" args={[waveGeometry.bands, 1]} />
            <bufferAttribute attach="attributes-aRandom" args={[waveGeometry.randoms, 1]} />
          </bufferGeometry>
          <shaderMaterial
            ref={waveMaterialRef}
            vertexShader={waveVertexShader}
            fragmentShader={waveFragmentShader}
            uniforms={waveUniforms}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </points>

        <instancedMesh ref={barsRef} args={[undefined, undefined, BAR_COUNT]} frustumCulled={false}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial
            color="#B8F4FF"
            emissive="#327DFF"
            emissiveIntensity={0.8}
            roughness={0.3}
            metalness={0.4}
            toneMapped={false}
          />
        </instancedMesh>

        <mesh position={[0, GROUND_Y, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[BAR_RADIUS, 0.055, 8, 96]} />
          <meshStandardMaterial color="#57DFFF" emissive="#347DFF" emissiveIntensity={0.9} toneMapped={false} />
        </mesh>
        <pointLight ref={lightRef} position={[0, CENTER_Y, 3]} intensity={4} distance={24} color="#6E8FFF" />
      </group>

      {labelTexture && (
        <Billboard position={[0, 14.7, 0]}>
          <mesh>
            <planeGeometry args={[7.2, 1.35]} />
            <meshBasicMaterial map={labelTexture} transparent depthWrite={false} toneMapped={false} />
          </mesh>
        </Billboard>
      )}
    </group>
  );
};
