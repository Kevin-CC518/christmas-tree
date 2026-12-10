import { createChaosPositions, createRandomFactors } from './shared';
import type { SceneBuildContext, SceneDefinition, SceneShape } from './types';

const GROUND_Y = 4.3;
const HALF_WIDTH = 4.0;
const HALF_DEPTH = 1.8;
const ROOF_Y = 15.3;

function buildShape({ count }: SceneBuildContext): SceneShape {
  const chaosPositions = createChaosPositions(count);
  const targetPositions = new Float32Array(count * 3);
  const randoms = createRandomFactors(count);

  for (let i = 0; i < count; i += 1) {
    const roll = Math.random();
    let x = 0;
    let y = GROUND_Y;
    let z = 0;

    if (roll < 0.28) {
      const vertical = Math.random() < 0.7;
      x = (Math.random() < 0.5 ? -1 : 1) * HALF_WIDTH;
      z = (Math.random() < 0.5 ? -1 : 1) * HALF_DEPTH;
      y = vertical
        ? GROUND_Y + Math.random() * (ROOF_Y - GROUND_Y)
        : (Math.random() < 0.5 ? GROUND_Y : ROOF_Y);
      if (!vertical) x = (Math.random() * 2 - 1) * HALF_WIDTH;
    } else if (roll < 0.67) {
      const face = Math.floor(Math.random() * 4);
      const floor = Math.floor(Math.random() * 15);
      const column = Math.floor(Math.random() * 9);
      y = GROUND_Y + 0.35 + floor * 0.7 + (Math.random() - 0.5) * 0.08;
      if (face < 2) {
        x = -HALF_WIDTH + column * (HALF_WIDTH * 2 / 8);
        z = face === 0 ? HALF_DEPTH : -HALF_DEPTH;
      } else {
        x = face === 2 ? HALF_WIDTH : -HALF_WIDTH;
        z = -HALF_DEPTH + column * (HALF_DEPTH * 2 / 8);
      }
    } else if (roll < 0.8) {
      const floor = Math.floor(Math.random() * 16);
      y = GROUND_Y + floor * ((ROOF_Y - GROUND_Y) / 15);
      if (Math.random() < 0.67) {
        x = (Math.random() * 2 - 1) * HALF_WIDTH;
        z = (Math.random() < 0.5 ? -1 : 1) * HALF_DEPTH;
      } else {
        x = (Math.random() < 0.5 ? -1 : 1) * HALF_WIDTH;
        z = (Math.random() * 2 - 1) * HALF_DEPTH;
      }
    } else if (roll < 0.91) {
      const t = Math.random();
      x = (Math.random() * 2 - 1) * (2.3 - t * 1.2);
      y = ROOF_Y + t * 1.8;
      z = (Math.random() * 2 - 1) * (1.2 - t * 0.55);
    } else {
      x = (Math.random() * 2 - 1) * 7.5;
      y = GROUND_Y - 0.08 + Math.random() * 0.12;
      z = (Math.random() * 2 - 1) * 4.2;
    }

    targetPositions[i * 3] = x + (Math.random() - 0.5) * 0.045;
    targetPositions[i * 3 + 1] = y;
    targetPositions[i * 3 + 2] = z + (Math.random() - 0.5) * 0.045;
  }

  return { chaosPositions, targetPositions, randoms };
}

export const cityFacadeScene: SceneDefinition = {
  id: 'city-facade',
  name: '城市照片立面',
  category: 'city',
  particlePalette: {
    silver: '#B9E9FF',
    ice: '#4FC3F7',
    sapphire: '#102A56',
  },
  buildShape,
};
