import { createChaosPositions, createRandomFactors } from './shared';
import type { SceneBuildContext, SceneDefinition, SceneShape } from './types';

const BASE_Y = 4.5;
const HEAD_Y = 12.0;
const PERSON_CENTERS = [-2.75, 2.75] as const;

export function buildSilhouetteShape({ count }: SceneBuildContext): SceneShape {
  const chaosPositions = createChaosPositions(count);
  const targetPositions = new Float32Array(count * 3);
  const randoms = createRandomFactors(count);
  const half = Math.floor(count / 2);

  for (let i = 0; i < count; i += 1) {
    const side = i < half ? 0 : 1;
    const centerX = PERSON_CENTERS[side];
    const roll = Math.random();
    let x = centerX;
    let y = BASE_Y;

    if (roll < 0.25) {
      const angle = Math.random() * Math.PI * 2;
      const fill = roll < 0.17 ? 1 : Math.sqrt(Math.random()) * 0.88;
      x += Math.cos(angle) * 1.12 * fill;
      y = HEAD_Y + Math.sin(angle) * 1.35 * fill;
    } else if (roll < 0.82) {
      const t = Math.random();
      const width = 1.25 + t * 0.95;
      y = BASE_Y + t * 5.35;
      const outline = Math.random() < 0.62;
      x += outline
        ? (Math.random() < 0.5 ? -1 : 1) * width
        : (Math.random() * 2 - 1) * width * Math.sqrt(Math.random());
      if (!outline && Math.random() < 0.08) y = BASE_Y + (Math.random() < 0.5 ? 0 : 5.35);
    } else if (roll < 0.9) {
      x += (Math.random() * 2 - 1) * 0.46;
      y = 9.7 + Math.random() * 1.25;
    } else {
      const angle = Math.random() * Math.PI * 2;
      const radius = 2.2 + Math.random() * 1.1;
      x += Math.cos(angle) * radius;
      y = BASE_Y - 0.15 + Math.random() * 0.35;
      targetPositions[i * 3 + 2] = Math.sin(angle) * 0.8;
    }

    targetPositions[i * 3] = x;
    targetPositions[i * 3 + 1] = y;
    targetPositions[i * 3 + 2] += (Math.random() - 0.5) * 0.55;
  }

  return { chaosPositions, targetPositions, randoms };
}

export const silhouetteScene: SceneDefinition = {
  id: 'silhouette',
  name: '双人剪影',
  category: 'memory',
  particlePalette: {
    silver: '#FFD2DC',
    ice: '#FF8FA3',
    sapphire: '#5B2A86',
  },
  buildShape: buildSilhouetteShape,
};
