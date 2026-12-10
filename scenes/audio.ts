import { createChaosPositions, createRandomFactors } from './shared';
import type { SceneBuildContext, SceneDefinition, SceneShape } from './types';

const CENTER_Y = 9;
const GROUND_Y = 4.35;
const HALO_RADII = [2.8, 3.35, 3.9] as const;

function buildShape({ count }: SceneBuildContext): SceneShape {
  const chaosPositions = createChaosPositions(count);
  const targetPositions = new Float32Array(count * 3);
  const randoms = createRandomFactors(count);

  for (let i = 0; i < count; i++) {
    const category = Math.random();
    const theta = Math.random() * Math.PI * 2;
    let x = 0;
    let y = CENTER_Y;
    let z = 0;

    if (category < 0.65) {
      // 面向相机的三层声波光环
      const radius = HALO_RADII[Math.floor(Math.random() * HALO_RADII.length)];
      x = Math.cos(theta) * radius;
      y = CENTER_Y + Math.sin(theta) * radius;
      z = (Math.random() - 0.5) * 0.4;
    } else if (category < 0.86) {
      // 地面环形频谱柱的静态粒子底座
      const radius = 5.8 + (Math.random() - 0.5) * 0.35;
      x = Math.cos(theta) * radius;
      z = Math.sin(theta) * radius;
      y = GROUND_Y + Math.random() * 2.2;
    } else {
      // 周围稀疏的声波星屑
      x = (Math.random() - 0.5) * 21;
      y = GROUND_Y + Math.random() * 11;
      z = -3 + Math.random() * 6;
    }

    targetPositions[i * 3] = x;
    targetPositions[i * 3 + 1] = y;
    targetPositions[i * 3 + 2] = z;
  }

  return { chaosPositions, targetPositions, randoms };
}

export const audioScene: SceneDefinition = {
  id: 'audio',
  name: '音乐律动（实验）',
  category: 'abstract',
  particlePalette: {
    silver: '#D8FAFF',
    ice: '#42D7FF',
    sapphire: '#5B2EAA',
  },
  buildShape,
};
