import { createChaosPositions, createRandomFactors } from './shared';
import type { SceneBuildContext, SceneDefinition, SceneShape } from './types';

const GROUND_Y = 4.3;

function buildShape({ count }: SceneBuildContext): SceneShape {
  const chaosPositions = createChaosPositions(count);
  const targetPositions = new Float32Array(count * 3);
  const randoms = createRandomFactors(count);

  for (let i = 0; i < count; i += 1) {
    const roll = Math.random();
    let x = 0;
    let y = GROUND_Y;
    let z = 0;

    if (roll < 0.25) {
      const t = Math.random();
      const angle = Math.random() * Math.PI * 2;
      const radius = 0.18 + (1 - t) * 0.52 * Math.sqrt(Math.random());
      x = Math.cos(angle) * radius + Math.sin(t * 5) * 0.13;
      y = GROUND_Y + t * 8.7;
      z = Math.sin(angle) * radius;
    } else if (roll < 0.61) {
      const level = Math.floor(Math.random() * 6);
      const t = Math.random();
      const angle = (level % 2 === 0 ? 0 : Math.PI) + (Math.random() - 0.5) * 1.25;
      const length = 4.9 - level * 0.47;
      const distance = t * length;
      x = Math.cos(angle) * distance;
      y = 6.0 + level * 1.13 + t * (1.15 + level * 0.08) + Math.sin(t * Math.PI) * 0.25;
      z = Math.sin(angle) * distance * 0.72;
      const thickness = (1 - t) * 0.16;
      x += (Math.random() - 0.5) * thickness;
      y += (Math.random() - 0.5) * thickness;
      z += (Math.random() - 0.5) * thickness;
    } else if (roll < 0.9) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const radius = Math.cbrt(Math.random());
      x = Math.sin(phi) * Math.cos(theta) * 5.2 * radius;
      y = 11.7 + Math.cos(phi) * 3.25 * radius;
      z = Math.sin(phi) * Math.sin(theta) * 3.0 * radius;
    } else {
      const angle = Math.random() * Math.PI * 2;
      const distance = 0.5 + Math.sqrt(Math.random()) * 4.2;
      x = Math.cos(angle) * distance;
      y = GROUND_Y - Math.random() * 0.22;
      z = Math.sin(angle) * distance * 0.65;
    }

    targetPositions[i * 3] = x;
    targetPositions[i * 3 + 1] = y;
    targetPositions[i * 3 + 2] = z;
  }

  return { chaosPositions, targetPositions, randoms };
}

export const growthTreeScene: SceneDefinition = {
  id: 'growth-tree',
  name: '成长树',
  category: 'memory',
  particlePalette: {
    silver: '#F6E7B2',
    ice: '#9FCE72',
    sapphire: '#234A35',
  },
  buildShape,
};
