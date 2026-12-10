import { createChaosPositions, createRandomFactors } from './shared';
import type { SceneBuildContext, SceneDefinition, SceneShape } from './types';

const CENTER_Y = 9.3;
const TURNS = Math.PI * 4.5;

function buildShape({ count }: SceneBuildContext): SceneShape {
  const chaosPositions = createChaosPositions(count);
  const targetPositions = new Float32Array(count * 3);
  const randoms = createRandomFactors(count);

  for (let i = 0; i < count; i += 1) {
    const roll = Math.random();
    let x = 0;
    let y = CENTER_Y;
    let z = 0;

    if (roll < 0.78) {
      const arm = i % 3;
      const t = Math.pow(Math.random(), 0.82);
      const angle = t * TURNS + arm * (Math.PI * 2 / 3) + (Math.random() - 0.5) * 0.18;
      const radius = 0.65 + t * 9.4;
      const spread = (Math.random() - 0.5) * (0.25 + (1 - t) * 0.85);
      x = Math.cos(angle) * (radius + spread);
      y = CENTER_Y + Math.sin(angle) * (radius + spread) * 0.66;
      z = Math.sin(angle * 0.55) * 0.75 + (Math.random() - 0.5) * (0.35 + t * 1.15);
    } else if (roll < 0.91) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const radius = Math.cbrt(Math.random()) * 2.0;
      x = Math.sin(phi) * Math.cos(theta) * radius;
      y = CENTER_Y + Math.cos(phi) * radius;
      z = Math.sin(phi) * Math.sin(theta) * radius;
    } else {
      x = (Math.random() * 2 - 1) * 22;
      y = 3.5 + Math.random() * 23;
      z = -18 + Math.random() * 22;
    }

    targetPositions[i * 3] = x;
    targetPositions[i * 3 + 1] = y;
    targetPositions[i * 3 + 2] = z;
  }

  return { chaosPositions, targetPositions, randoms };
}

export const galaxyScene: SceneDefinition = {
  id: 'galaxy',
  name: '记忆银河',
  category: 'abstract',
  particlePalette: {
    silver: '#F2E6FF',
    ice: '#C48CFF',
    sapphire: '#321B6D',
  },
  buildShape,
};
