import { createChaosPositions, createRandomFactors } from './shared';
import type { SceneBuildContext, SceneDefinition, SceneShape } from './types';

const CENTER_Y = 9;
const SCALE = 0.34;
const HEART_CENTER_Y = -6;

function buildShape({ count }: SceneBuildContext): SceneShape {
  const chaosPositions = createChaosPositions(count);
  const targetPositions = new Float32Array(count * 3);
  const randoms = createRandomFactors(count);

  for (let i = 0; i < count; i++) {
    const t = Math.random() * Math.PI * 2;
    const fill = Math.sqrt(Math.random());

    const hx = 16 * Math.pow(Math.sin(t), 3);
    const hy =
      13 * Math.cos(t) -
      5 * Math.cos(2 * t) -
      2 * Math.cos(3 * t) -
      Math.cos(4 * t);

    targetPositions[i * 3] = hx * fill * SCALE;
    targetPositions[i * 3 + 1] = (hy - HEART_CENTER_Y) * fill * SCALE + CENTER_Y;
    targetPositions[i * 3 + 2] =
      (Math.random() * 2 - 1) * 1.1 * (0.4 + 0.6 * fill);
  }

  return { chaosPositions, targetPositions, randoms };
}

export const heartScene: SceneDefinition = {
  id: 'heart',
  name: '心形星环',
  category: 'memory',
  buildShape,
};
