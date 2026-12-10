import { createChaosPositions, createRandomFactors } from './shared';
import type { SceneBuildContext, SceneDefinition, SceneShape } from './types';

const CENTER_Y = 9;
const MOON_RADIUS = 4.75;
const CRATERS = [
  { x: -1.55, y: 1.15, radius: 0.82 },
  { x: 1.35, y: 0.65, radius: 0.58 },
  { x: -0.35, y: -1.45, radius: 1.0 },
  { x: 2.05, y: -1.55, radius: 0.46 },
] as const;

function insideCrater(x: number, y: number): boolean {
  return CRATERS.some((crater) => {
    const dx = x - crater.x;
    const dy = y - crater.y;
    return dx * dx + dy * dy < crater.radius * crater.radius;
  });
}

function buildShape({ count }: SceneBuildContext): SceneShape {
  const chaosPositions = createChaosPositions(count);
  const targetPositions = new Float32Array(count * 3);
  const randoms = createRandomFactors(count);

  for (let i = 0; i < count; i++) {
    const category = Math.random();
    let x = 0;
    let y = CENTER_Y;
    let z = 0;

    if (category < 0.88) {
      // 月面：在环形山区域降低采样密度，形成可辨识的暗斑
      do {
        const radius = Math.sqrt(Math.random()) * MOON_RADIUS;
        const theta = Math.random() * Math.PI * 2;
        x = Math.cos(theta) * radius;
        y = Math.sin(theta) * radius;
      } while (insideCrater(x, y) && Math.random() < 0.68);
      y += CENTER_Y;
      z = (Math.random() - 0.5) * 0.5;
    } else if (category < 0.95) {
      // 月亮外围的柔和光晕
      const theta = Math.random() * Math.PI * 2;
      const radius = MOON_RADIUS + 0.25 + Math.random() * 1.1;
      x = Math.cos(theta) * radius;
      y = CENTER_Y + Math.sin(theta) * radius;
      z = -0.5 + (Math.random() - 0.5) * 0.35;
    } else {
      // 周围稀疏星屑
      x = (Math.random() - 0.5) * 23;
      y = 4.5 + Math.random() * 13;
      z = -2 + Math.random() * 4;
    }

    targetPositions[i * 3] = x;
    targetPositions[i * 3 + 1] = y;
    targetPositions[i * 3 + 2] = z;
  }

  return { chaosPositions, targetPositions, randoms };
}

export const moonScene: SceneDefinition = {
  id: 'moon',
  name: '月兔桂影',
  category: 'festival',
  particlePalette: {
    silver: '#FFF7D6',
    ice: '#FFD976',
    sapphire: '#6E8FB4',
  },
  buildShape,
};
