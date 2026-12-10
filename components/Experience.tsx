import React, { useRef, useMemo, useEffect } from 'react';
import { OrbitControls as OrbitControlsImpl, ContactShadows } from '@react-three/drei';
import { EffectComposer, Bloom, Vignette, Noise } from '@react-three/postprocessing';
import { BlendFunction } from 'postprocessing';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { Foliage } from './Foliage';
import { Ornaments } from './Ornaments';
import { Polaroids } from './Polaroids';
import { FamilyHome } from './FamilyHome';
import { AudioSpectrum } from './AudioSpectrum';
import { BirthdayCake } from './BirthdayCake';
import { MoonFestival } from './MoonFestival';
import { SkylineCity } from './SkylineCity';
import { SpringFestival } from './SpringFestival';
import { SilhouetteParticles } from './SilhouetteParticles';
import { MemoryPhotos } from './MemoryPhotos';
import { TreeStar } from './TreeStar';
import { TreeMode, type CameraControlsApi } from '../types';
import { CAMERA, FOLIAGE as FOILAGE_CONFIG, type ThemePalette } from '../constants';
import type { SceneId } from '../scenes/types';

interface HandPositionData {
  x: number;
  y: number;
  detected: boolean;
}

interface ExperienceProps {
  mode: TreeMode;
  handPosition: HandPositionData;
  uploadedPhotos: string[];
  twoHandsDetected: boolean;
  onClosestPhotoChange?: (photoUrl: string | null) => void;
  isSystemPaused?: boolean;
  particleCount?: number;
  postprocessing?: boolean;
  theme: ThemePalette;
  sceneId: SceneId;
  sceneText?: string;
  cityId?: string;
  audioEnabled?: boolean;
  mouseGesturesEnabled?: boolean;
  frameRateLimited?: boolean;
  controlsApiRef?: React.RefObject<CameraControlsApi | null>;
}

function createGradientEnvironment(): THREE.CubeTexture {
  const size = 64;
  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = size;
  faceCanvas.height = size;
  const ctx = faceCanvas.getContext('2d')!;

  const gradient = ctx.createLinearGradient(0, 0, 0, size);
  gradient.addColorStop(0.0, '#E0F4FF');
  gradient.addColorStop(0.3, '#7EC8E3');
  gradient.addColorStop(0.6, '#1a3a5a');
  gradient.addColorStop(1.0, '#020810');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  const pxCanvas = faceCanvas;
  const nxCanvas = document.createElement('canvas'); nxCanvas.width = size; nxCanvas.height = size;
  const nyCanvas = document.createElement('canvas'); nyCanvas.width = size; nyCanvas.height = size;
  const pyCanvas = document.createElement('canvas'); pyCanvas.width = size; pyCanvas.height = size;
  const nzCanvas = document.createElement('canvas'); nzCanvas.width = size; nzCanvas.height = size;
  const pzCanvas = document.createElement('canvas'); pzCanvas.width = size; pzCanvas.height = size;

  const ctxN = nxCanvas.getContext('2d')!;
  const ctxNy = nyCanvas.getContext('2d')!;
  const ctxPy = pyCanvas.getContext('2d')!;
  const ctxNz = nzCanvas.getContext('2d')!;
  const ctxPz = pzCanvas.getContext('2d')!;

  const skyGrad = ctxNy.createLinearGradient(0, 0, 0, size);
  skyGrad.addColorStop(0.0, '#E0F4FF');
  skyGrad.addColorStop(0.5, '#4FC3F7');
  skyGrad.addColorStop(1.0, '#1a3a5a');
  ctxNy.fillStyle = skyGrad; ctxNy.fillRect(0, 0, size, size);

  const groundGrad = ctxPy.createLinearGradient(0, 0, 0, size);
  groundGrad.addColorStop(0.0, '#1a3a5a');
  groundGrad.addColorStop(1.0, '#020810');
  ctxPy.fillStyle = groundGrad; ctxPy.fillRect(0, 0, size, size);

  const sideGrad = ctxN.createLinearGradient(0, 0, 0, size);
  sideGrad.addColorStop(0.0, '#7EC8E3');
  sideGrad.addColorStop(0.5, '#1a3a5a');
  sideGrad.addColorStop(1.0, '#020810');
  ctxN.fillStyle = sideGrad; ctxN.fillRect(0, 0, size, size);
  ctxNz.fillStyle = sideGrad; ctxNz.fillRect(0, 0, size, size);

  const sideGrad2 = ctxPz.createLinearGradient(0, 0, 0, size);
  sideGrad2.addColorStop(0.0, '#B3E5FC');
  sideGrad2.addColorStop(0.5, '#2196F3');
  sideGrad2.addColorStop(1.0, '#0D2833');
  ctxPz.fillStyle = sideGrad2; ctxPz.fillRect(0, 0, size, size);

  const tex = new THREE.CubeTexture([
    new THREE.CanvasTexture(pxCanvas),
    new THREE.CanvasTexture(nxCanvas),
    new THREE.CanvasTexture(nyCanvas),
    new THREE.CanvasTexture(pyCanvas),
    new THREE.CanvasTexture(pzCanvas),
    new THREE.CanvasTexture(nzCanvas),
  ] as unknown as HTMLImageElement[]);
  tex.needsUpdate = true;
  return tex;
}

const isLowPerformanceDevice = () => {
  if (typeof navigator === 'undefined') return false;
  const cores = navigator.hardwareConcurrency || 4;
  const memory = (navigator as { deviceMemory?: number }).deviceMemory || 4;
  return cores <= 4 && memory <= 2;
};

export const Experience: React.FC<ExperienceProps> = ({
  mode,
  handPosition,
  uploadedPhotos,
  twoHandsDetected,
  onClosestPhotoChange,
  isSystemPaused,
  particleCount,
  postprocessing = true,
  theme,
  sceneId,
  sceneText,
  cityId = 'shanghai',
  audioEnabled = false,
  mouseGesturesEnabled = true,
  frameRateLimited = false,
  controlsApiRef,
}) => {
  const controlsRef = useRef<any>(null);
  const isLowPerf = isLowPerformanceDevice();
  const { scene, gl } = useThree();

  useEffect(() => {
    if (!controlsApiRef) return;
    controlsApiRef.current = {
      rotate: (delta: number) => {
        const controls = controlsRef.current;
        if (!controls) return;
        const offset = controls.object.position.clone().sub(controls.target);
        const spherical = new THREE.Spherical().setFromVector3(offset);
        spherical.theta += delta;
        spherical.makeSafe();
        offset.setFromSpherical(spherical);
        controls.object.position.copy(controls.target).add(offset);
        controls.update();
      },
      reset: () => {
        const controls = controlsRef.current;
        if (!controls) return;
        controls.object.position.set(...CAMERA.INITIAL_POSITION);
        controls.target.set(0, CAMERA.TREE_CENTER_Y, 0);
        controls.update();
      },
      zoom: (delta: number) => {
        const camera = controlsRef.current?.object as THREE.PerspectiveCamera | undefined;
        if (!camera || !camera.isPerspectiveCamera) return;
        camera.fov = THREE.MathUtils.clamp(camera.fov + delta, 25, 70);
        camera.updateProjectionMatrix();
      },
    };
    return () => {
      controlsApiRef.current = null;
    };
  }, [controlsApiRef]);

  useEffect(() => {
    if (!scene.environment) {
      const rawEnv = createGradientEnvironment();
      const pmrem = new THREE.PMREMGenerator(gl);
      const envMap = pmrem.fromEquirectangular(
        (() => {
          const equiCanvas = document.createElement('canvas');
          equiCanvas.width = 512;
          equiCanvas.height = 256;
          const ec = equiCanvas.getContext('2d')!;
          const g = ec.createLinearGradient(0, 0, 0, 256);
          g.addColorStop(0.0, '#E0F4FF');
          g.addColorStop(0.25, '#7EC8E3');
          g.addColorStop(0.5, '#2196F3');
          g.addColorStop(0.75, '#0D2833');
          g.addColorStop(1.0, '#020810');
          ec.fillStyle = g;
          ec.fillRect(0, 0, 512, 256);

          const stars = '#FFFFFF';
          for (let i = 0; i < 80; i++) {
            const sx = Math.random() * 512;
            const sy = Math.random() * 100;
            const sr = Math.random() * 1.5 + 0.5;
            ec.fillStyle = stars;
            ec.globalAlpha = Math.random() * 0.8 + 0.2;
            ec.beginPath();
            ec.arc(sx, sy, sr, 0, Math.PI * 2);
            ec.fill();
          }
          ec.globalAlpha = 1;

          return new THREE.CanvasTexture(equiCanvas);
        })()
      ).texture;
      pmrem.dispose();
      rawEnv.dispose();
      scene.environment = envMap;
    }
  }, [scene, gl]);

  useFrame((_, delta) => {
    if (isSystemPaused) return;

    const controls = controlsRef.current;
    if (!controls || !handPosition.detected) return;

    const { HAND_LERP_SPEED, TREE_CENTER_Y, MIN_POLAR, MAX_POLAR, AZIMUTH_RANGE } = CAMERA;

    const targetAzimuth = (handPosition.x - 0.5) * AZIMUTH_RANGE;

    const adjustedY = (handPosition.y - 0.2) * 2.0;
    const clampedY = Math.max(0, Math.min(1, adjustedY));
    const targetPolar = MIN_POLAR + clampedY * (MAX_POLAR - MIN_POLAR);

    const currentAzimuth = controls.getAzimuthalAngle();
    const currentPolar = controls.getPolarAngle();

    let azimuthDiff = targetAzimuth - currentAzimuth;
    if (azimuthDiff > Math.PI) azimuthDiff -= Math.PI * 2;
    if (azimuthDiff < -Math.PI) azimuthDiff += Math.PI * 2;

    const lerpFactor = HAND_LERP_SPEED * delta;
    const newAzimuth = currentAzimuth + azimuthDiff * lerpFactor;
    const newPolar = currentPolar + (targetPolar - currentPolar) * lerpFactor;

    const radius = controls.getDistance();
    const x = radius * Math.sin(newPolar) * Math.sin(newAzimuth);
    const y = TREE_CENTER_Y + radius * Math.cos(newPolar);
    const z = radius * Math.sin(newPolar) * Math.cos(newAzimuth);

    controls.object.position.set(x, y, z);
    controls.target.set(0, TREE_CENTER_Y, 0);
    controls.update();
  });

  return (
    <>
      <OrbitControlsImpl
        ref={controlsRef}
        enablePan={false}
        minPolarAngle={CAMERA.MIN_POLAR}
        maxPolarAngle={CAMERA.MAX_POLAR}
        minDistance={CAMERA.MIN_DISTANCE}
        maxDistance={CAMERA.MAX_DISTANCE}
        enableDamping={!frameRateLimited}
        dampingFactor={0.05}
        enabled={mouseGesturesEnabled}
      />

      <ambientLight intensity={0.25} color={theme.ambient} />
      <spotLight
        position={[10, 20, 10]}
        angle={0.2}
        penumbra={1}
        intensity={2}
        color={theme.silver}
        castShadow
      />
      <pointLight position={[-10, 5, -10]} intensity={1} color={theme.accent} />

      <group position={[0, -5, 0]}>
        {sceneId === 'silhouette' ? (
          <SilhouetteParticles
            mode={mode}
            count={particleCount ?? FOILAGE_CONFIG.PARTICLE_COUNT}
            theme={theme}
            photos={uploadedPhotos}
          />
        ) : (
          <Foliage mode={mode} count={particleCount ?? FOILAGE_CONFIG.PARTICLE_COUNT} theme={theme} sceneId={sceneId} sceneText={sceneText} />
        )}
        {sceneId === 'family-home' && <FamilyHome mode={mode} photos={uploadedPhotos} />}
        {sceneId === 'growth-tree' && (
          <MemoryPhotos mode={mode} photos={uploadedPhotos} layout="growth-tree" frameColor="#8A6842" placeholderColor="#6B4A2A" />
        )}
        {sceneId === 'city-facade' && (
          <MemoryPhotos mode={mode} photos={uploadedPhotos} layout="city-facade" frameColor="#6A8CA8" placeholderColor="#6B4A2F" />
        )}
        {sceneId === 'galaxy' && (
          <MemoryPhotos mode={mode} photos={uploadedPhotos} layout="galaxy" frameColor="#66508A" placeholderColor="#50345F" />
        )}
        {sceneId === 'skyline' && <SkylineCity mode={mode} cityId={cityId} />}
        {sceneId === 'spring' && <SpringFestival mode={mode} />}
        {sceneId === 'moon' && <MoonFestival mode={mode} />}
        {sceneId === 'birthday' && <BirthdayCake mode={mode} />}
        {sceneId === 'audio' && <AudioSpectrum mode={mode} enabled={audioEnabled} />}
        {sceneId === 'christmas' && (
          <>
            <Ornaments mode={mode} theme={theme} />
            <Polaroids
              mode={mode}
              uploadedPhotos={uploadedPhotos}
              twoHandsDetected={twoHandsDetected}
              onClosestPhotoChange={onClosestPhotoChange}
            />
            <TreeStar mode={mode} theme={theme} />
          </>
        )}

        <ContactShadows
          opacity={0.7}
          scale={30}
          blur={2}
          far={4.5}
          color="#000000"
        />
      </group>

      {!isLowPerf && postprocessing && (
        <EffectComposer enableNormalPass={false}>
          <Bloom
            luminanceThreshold={0.8}
            mipmapBlur
            intensity={FOILAGE_CONFIG.BLOOM_INTENSITY}
            radius={FOILAGE_CONFIG.BLOOM_RADIUS}
          />
          <Vignette eskil={false} offset={0.1} darkness={0.7} />
          <Noise opacity={0.02} blendFunction={BlendFunction.OVERLAY} />
        </EffectComposer>
      )}
    </>
  );
};