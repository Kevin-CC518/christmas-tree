import { createChaosPositions, createRandomFactors } from './shared';
import type { SceneBuildContext, SceneDefinition, SceneShape } from './types';

const CENTER_Y = 9;
const MAX_WIDTH = 15;
const MAX_HEIGHT = 6.5;
const CANVAS_WIDTH = 1024;
const CANVAS_HEIGHT = 512;
const FONT_STACK = '"Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif';

interface Point {
  x: number;
  y: number;
}

export function sampleText(text: string): Point[] {
  if (typeof document === 'undefined') return [];

  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_WIDTH;
  canvas.height = CANVAS_HEIGHT;

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return [];

  const value = text.trim() || 'LOVE';
  let fontSize = 300;
  ctx.font = `bold ${fontSize}px ${FONT_STACK}`;

  const measured = ctx.measureText(value).width;
  const maxWidth = CANVAS_WIDTH * 0.88;
  if (measured > maxWidth) {
    fontSize = Math.max(40, Math.floor((fontSize * maxWidth) / measured));
    ctx.font = `bold ${fontSize}px ${FONT_STACK}`;
  }

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(value, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);

  const data = ctx.getImageData(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT).data;
  const points: Point[] = [];
  const stride = 3;

  for (let y = 0; y < CANVAS_HEIGHT; y += stride) {
    for (let x = 0; x < CANVAS_WIDTH; x += stride) {
      if (data[(y * CANVAS_WIDTH + x) * 4 + 3] > 128) {
        points.push({ x, y });
      }
    }
  }

  return points;
}

function buildShape({ count, text }: SceneBuildContext): SceneShape {
  const chaosPositions = createChaosPositions(count);
  const targetPositions = new Float32Array(count * 3);
  const randoms = createRandomFactors(count);
  const points = sampleText(text ?? 'LOVE');

  if (points.length === 0) {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      targetPositions[i * 3] = Math.cos(angle) * 4.5;
      targetPositions[i * 3 + 1] = CENTER_Y + Math.sin(angle) * 2.2;
      targetPositions[i * 3 + 2] = 0;
    }
    return { chaosPositions, targetPositions, randoms };
  }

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
  const scale = Math.min(MAX_WIDTH / width, MAX_HEIGHT / height);
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;

  for (let i = 0; i < count; i++) {
    const point = points[Math.floor(Math.random() * points.length)];
    targetPositions[i * 3] = (point.x - centerX) * scale + (Math.random() - 0.5) * 0.06;
    targetPositions[i * 3 + 1] =
      CENTER_Y - (point.y - centerY) * scale + (Math.random() - 0.5) * 0.06;
    targetPositions[i * 3 + 2] = (Math.random() - 0.5) * 0.9;
  }

  return { chaosPositions, targetPositions, randoms };
}

export const initialsScene: SceneDefinition = {
  id: 'initials',
  name: '名字纪念日',
  category: 'memory',
  buildShape,
};
