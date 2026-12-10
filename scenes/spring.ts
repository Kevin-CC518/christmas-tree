import { sampleText } from './initials';
import { createChaosPositions, createRandomFactors } from './shared';
import type { SceneBuildContext, SceneDefinition, SceneShape } from './types';

const CENTER_Y = 9;
const TEXT_SIZE = 7.2;
const TEXT_RATIO = 0.9;
const FRAME_RADIUS = 5.5;
const DIAMOND_VERTICES = [
  [0, FRAME_RADIUS],
  [FRAME_RADIUS, 0],
  [0, -FRAME_RADIUS],
  [-FRAME_RADIUS, 0],
] as const;

function buildShape({ count }: SceneBuildContext): SceneShape {
  const chaosPositions = createChaosPositions(count);
  const targetPositions = new Float32Array(count * 3);
  const randoms = createRandomFactors(count);
  const points = sampleText('福');

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const point of points) {
    minX = Math.min(minX, point.x);
    maxX = Math.max(maxX, point.x);
    minY = Math.min(minY, point.y);
    maxY = Math.max(maxY, point.y);
  }

  const width = Math.max(1, maxX - minX);
  const height = Math.max(1, maxY - minY);
  const scale = Math.min(TEXT_SIZE / width, TEXT_SIZE / height);
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;

  for (let i = 0; i < count; i++) {
    let x = 0;
    let y = CENTER_Y;
    let z = (Math.random() - 0.5) * 0.45;

    if (points.length > 0 && Math.random() < TEXT_RATIO) {
      const point = points[Math.floor(Math.random() * points.length)];
      x = (point.x - centerX) * scale + (Math.random() - 0.5) * 0.045;
      y = CENTER_Y - (point.y - centerY) * scale + (Math.random() - 0.5) * 0.045;
    } else {
      // 福字外的菱形金框
      const side = Math.floor(Math.random() * 4);
      const next = (side + 1) % 4;
      const t = Math.random();
      x = DIAMOND_VERTICES[side][0] * (1 - t) + DIAMOND_VERTICES[next][0] * t;
      y = CENTER_Y + DIAMOND_VERTICES[side][1] * (1 - t) + DIAMOND_VERTICES[next][1] * t;
      z = -0.05 + (Math.random() - 0.5) * 0.12;
    }

    targetPositions[i * 3] = x;
    targetPositions[i * 3 + 1] = y;
    targetPositions[i * 3 + 2] = z;
  }

  return { chaosPositions, targetPositions, randoms };
}

export const springScene: SceneDefinition = {
  id: 'spring',
  name: '福字烟花',
  category: 'festival',
  particlePalette: {
    silver: '#FFF2B0',
    ice: '#FFC447',
    sapphire: '#C52A20',
  },
  buildShape,
};
