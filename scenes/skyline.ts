import { createChaosPositions, createRandomFactors } from './shared';
import type { SceneBuildContext, SceneDefinition, SceneShape } from './types';

/** 与 SkylineCity 内部地面高度保持一致，避免粒子悬浮在地面之下 */
const GROUND_Y = 4.3;
const STAR_COUNT_RATIO = 0.55;
const MOTE_COUNT_RATIO = 0.33;

function buildShape({ count }: SceneBuildContext): SceneShape {
  const chaosPositions = createChaosPositions(count);
  const targetPositions = new Float32Array(count * 3);
  const randoms = createRandomFactors(count);

  for (let i = 0; i < count; i++) {
    const roll = Math.random();
    let x = 0;
    let y = 0;
    let z = 0;

    if (roll < STAR_COUNT_RATIO) {
      // 高处星空：环绕城市的半球形星海
      const radius = 22 + Math.random() * 34;
      const theta = Math.random() * Math.PI * 2;
      y = 14 + Math.random() * 24;
      x = Math.cos(theta) * radius;
      z = Math.sin(theta) * radius;
    } else if (roll < STAR_COUNT_RATIO + MOTE_COUNT_RATIO) {
      // 城市上空的浮尘光点
      const radius = Math.sqrt(Math.random()) * 18;
      const theta = Math.random() * Math.PI * 2;
      x = Math.cos(theta) * radius;
      z = Math.sin(theta) * radius;
      y = GROUND_Y + 0.6 + Math.random() * 14;
    } else {
      // 地表附近的城市光晕
      const radius = Math.sqrt(Math.random()) * 17;
      const theta = Math.random() * Math.PI * 2;
      x = Math.cos(theta) * radius;
      z = Math.sin(theta) * radius;
      y = GROUND_Y + Math.random() * 0.6;
    }

    targetPositions[i * 3] = x;
    targetPositions[i * 3 + 1] = y;
    targetPositions[i * 3 + 2] = z;
  }

  return { chaosPositions, targetPositions, randoms };
}

export const skylineScene: SceneDefinition = {
  id: 'skyline',
  name: '城市天际线',
  category: 'city',
  buildShape,
};
