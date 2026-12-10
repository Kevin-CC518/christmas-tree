import { createChaosPositions, createRandomFactors } from './shared';
import type { SceneBuildContext, SceneDefinition, SceneShape } from './types';

export const BIRTHDAY_TIERS = [
  { bottom: 4.35, height: 1.65, radius: 3.6 },
  { bottom: 6.0, height: 1.35, radius: 2.75 },
  { bottom: 7.35, height: 1.15, radius: 1.9 },
] as const;

export const BIRTHDAY_CANDLE_BASE_Y = 8.5;
export const BIRTHDAY_CANDLE_HEIGHT = 1.05;
export const BIRTHDAY_FLAME_Y = 9.78;
const PLATE_Y = 4.25;
export const BIRTHDAY_CANDLES = Array.from({ length: 5 }, (_, index) => {
  const angle = (index / 5) * Math.PI * 2;
  return { x: Math.cos(angle) * 1.15, z: Math.sin(angle) * 1.15 };
});

function buildShape({ count }: SceneBuildContext): SceneShape {
  const chaosPositions = createChaosPositions(count);
  const targetPositions = new Float32Array(count * 3);
  const randoms = createRandomFactors(count);

  for (let i = 0; i < count; i++) {
    const category = Math.random();
    let x = 0;
    let y = 4.3;
    let z = 0;

    if (category < 0.68) {
      // 三层圆柱蛋糕：侧面为主，顶面补少量粒子
      const tier = BIRTHDAY_TIERS[Math.floor(Math.random() * BIRTHDAY_TIERS.length)];
      const theta = Math.random() * Math.PI * 2;
      if (Math.random() < 0.72) {
        const radius = tier.radius + (Math.random() - 0.5) * 0.12;
        x = Math.cos(theta) * radius;
        z = Math.sin(theta) * radius;
        y = tier.bottom + Math.random() * tier.height;
      } else {
        const radius = Math.sqrt(Math.random()) * tier.radius;
        x = Math.cos(theta) * radius;
        z = Math.sin(theta) * radius;
        y = tier.bottom + tier.height + (Math.random() - 0.5) * 0.08;
      }
    } else if (category < 0.8) {
      // 每层顶部的奶油描边
      const tier = BIRTHDAY_TIERS[Math.floor(Math.random() * BIRTHDAY_TIERS.length)];
      const theta = Math.random() * Math.PI * 2;
      const radius = tier.radius + (Math.random() - 0.5) * 0.16;
      x = Math.cos(theta) * radius;
      z = Math.sin(theta) * radius;
      y = tier.bottom + tier.height + (Math.random() - 0.5) * 0.14;
    } else if (category < 0.91) {
      // 五根蜡烛
      const candle = BIRTHDAY_CANDLES[Math.floor(Math.random() * BIRTHDAY_CANDLES.length)];
      const theta = Math.random() * Math.PI * 2;
      const radius = Math.random() * 0.075;
      x = candle.x + Math.cos(theta) * radius;
      z = candle.z + Math.sin(theta) * radius;
      y = BIRTHDAY_CANDLE_BASE_Y + Math.random() * BIRTHDAY_CANDLE_HEIGHT;
    } else if (category < 0.965) {
      // 蜡烛顶部的火苗粒子
      const candle = BIRTHDAY_CANDLES[Math.floor(Math.random() * BIRTHDAY_CANDLES.length)];
      const theta = Math.random() * Math.PI * 2;
      const radius = Math.sqrt(Math.random()) * 0.13;
      x = candle.x + Math.cos(theta) * radius;
      z = candle.z + Math.sin(theta) * radius;
      y = BIRTHDAY_FLAME_Y + (Math.random() - 0.5) * 0.36;
    } else {
      // 蛋糕托盘
      const theta = Math.random() * Math.PI * 2;
      const radius = Math.sqrt(Math.random()) * 4.1;
      x = Math.cos(theta) * radius;
      z = Math.sin(theta) * radius;
      y = PLATE_Y + (Math.random() - 0.5) * 0.08;
    }

    targetPositions[i * 3] = x;
    targetPositions[i * 3 + 1] = y;
    targetPositions[i * 3 + 2] = z;
  }

  return { chaosPositions, targetPositions, randoms };
}

export const birthdayScene: SceneDefinition = {
  id: 'birthday',
  name: '生日蛋糕',
  category: 'festival',
  particlePalette: {
    silver: '#FFF0F2',
    ice: '#FF9E9E',
    sapphire: '#6850A4',
  },
  buildShape,
};
