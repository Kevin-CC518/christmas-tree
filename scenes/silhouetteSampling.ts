import { buildSilhouetteShape } from './silhouette';
import type { SceneShape } from './types';

const SAMPLE_WIDTH = 192;
const SAMPLE_HEIGHT = 256;
const EDGE_RATIO = 0.65;
const PERSON_CENTERS = [-2.75, 2.75] as const;
const PERSON_BASE_Y = 4.5;
const PERSON_TOP_Y = 13.6;

interface Point {
  x: number;
  y: number;
}

interface PersonSamples {
  edge: Point[];
  interior: Point[];
  minX: number;
  minY: number;
  width: number;
  height: number;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      image.onload = null;
      image.onerror = null;
      resolve(image);
    };
    image.onerror = () => {
      image.onload = null;
      image.onerror = null;
      reject(new Error('Unable to decode silhouette photo'));
    };
    if (/^https?:/i.test(url)) image.crossOrigin = 'anonymous';
    image.src = url;
  });
}

function isForeground(data: Uint8ClampedArray, index: number, background: number[]): boolean {
  const offset = index * 4;
  const dr = data[offset] - background[0];
  const dg = data[offset + 1] - background[1];
  const db = data[offset + 2] - background[2];
  return Math.sqrt(dr * dr + dg * dg + db * db) > 58;
}

async function samplePerson(url: string): Promise<PersonSamples | null> {
  const canvas = document.createElement('canvas');
  canvas.width = SAMPLE_WIDTH;
  canvas.height = SAMPLE_HEIGHT;

  try {
    const image = await loadImage(url);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx || !image.naturalWidth || !image.naturalHeight) return null;

    const scale = Math.max(SAMPLE_WIDTH / image.naturalWidth, SAMPLE_HEIGHT / image.naturalHeight);
    const width = image.naturalWidth * scale;
    const height = image.naturalHeight * scale;
    ctx.drawImage(image, (SAMPLE_WIDTH - width) / 2, (SAMPLE_HEIGHT - height) / 2, width, height);

    const data = ctx.getImageData(0, 0, SAMPLE_WIDTH, SAMPLE_HEIGHT).data;
    const border: number[] = [];
    for (let y = 0; y < SAMPLE_HEIGHT; y += 3) {
      for (let x = 0; x < SAMPLE_WIDTH; x += 3) {
        if (x > 4 && x < SAMPLE_WIDTH - 5 && y > 4 && y < SAMPLE_HEIGHT - 5) continue;
        border.push(y * SAMPLE_WIDTH + x);
      }
    }
    if (border.length === 0) return null;

    const background = [0, 0, 0];
    border.forEach((pixel) => {
      const offset = pixel * 4;
      background[0] += data[offset];
      background[1] += data[offset + 1];
      background[2] += data[offset + 2];
    });
    background[0] /= border.length;
    background[1] /= border.length;
    background[2] /= border.length;

    const rawMask = new Uint8Array(SAMPLE_WIDTH * SAMPLE_HEIGHT);
    let foregroundCount = 0;
    for (let i = 0; i < rawMask.length; i += 1) {
      if (isForeground(data, i, background)) {
        rawMask[i] = 1;
        foregroundCount += 1;
      }
    }

    const ratio = foregroundCount / rawMask.length;
    if (ratio < 0.035 || ratio > 0.82) return null;

    const mask = new Uint8Array(rawMask.length);
    for (let y = 1; y < SAMPLE_HEIGHT - 1; y += 1) {
      for (let x = 1; x < SAMPLE_WIDTH - 1; x += 1) {
        let neighbors = 0;
        for (let oy = -1; oy <= 1; oy += 1) {
          for (let ox = -1; ox <= 1; ox += 1) {
            neighbors += rawMask[(y + oy) * SAMPLE_WIDTH + x + ox];
          }
        }
        const index = y * SAMPLE_WIDTH + x;
        mask[index] = neighbors >= 5 ? 1 : neighbors <= 2 ? 0 : rawMask[index];
      }
    }

    const edge: Point[] = [];
    const interior: Point[] = [];
    let minX = SAMPLE_WIDTH;
    let minY = SAMPLE_HEIGHT;
    let maxX = 0;
    let maxY = 0;

    for (let y = 2; y < SAMPLE_HEIGHT - 2; y += 1) {
      for (let x = 2; x < SAMPLE_WIDTH - 2; x += 1) {
        const index = y * SAMPLE_WIDTH + x;
        if (!mask[index]) continue;
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);

        const gx =
          -mask[index - SAMPLE_WIDTH - 1] + mask[index - SAMPLE_WIDTH + 1]
          - 2 * mask[index - 1] + 2 * mask[index + 1]
          - mask[index + SAMPLE_WIDTH - 1] + mask[index + SAMPLE_WIDTH + 1];
        const gy =
          -mask[index - SAMPLE_WIDTH - 1] - 2 * mask[index - SAMPLE_WIDTH] - mask[index - SAMPLE_WIDTH + 1]
          + mask[index + SAMPLE_WIDTH - 1] + 2 * mask[index + SAMPLE_WIDTH] + mask[index + SAMPLE_WIDTH + 1];
        if (Math.abs(gx) + Math.abs(gy) > 0) edge.push({ x, y });
        else if ((x + y) % 2 === 0) interior.push({ x, y });
      }
    }

    if (edge.length < 36 || interior.length < 24 || maxX <= minX || maxY <= minY) return null;
    return { edge, interior, minX, minY, width: maxX - minX + 1, height: maxY - minY + 1 };
  } catch {
    return null;
  } finally {
    canvas.width = 1;
    canvas.height = 1;
  }
}

export async function buildPhotoSilhouetteShape(count: number, photos: string[]): Promise<SceneShape> {
  const fallback = buildSilhouetteShape({ count });
  if (photos.length === 0 || typeof document === 'undefined') return fallback;

  const samples = await Promise.all(
    photos.slice(0, 2).map((url) => samplePerson(url))
  );
  const targetPositions = new Float32Array(fallback.targetPositions);
  const half = Math.floor(count / 2);

  samples.forEach((sample, side) => {
    if (!sample) return;
    const start = side === 0 ? 0 : half;
    const end = side === 0 ? half : count;
    const pointCount = end - start;
    const edgeCount = Math.floor(pointCount * EDGE_RATIO);
    const scale = Math.min(4.25 / sample.width, (PERSON_TOP_Y - PERSON_BASE_Y) / sample.height);
    const centerX = sample.minX + sample.width / 2;

    for (let i = start; i < end; i += 1) {
      const points = i - start < edgeCount ? sample.edge : sample.interior;
      const point = points[Math.floor(Math.random() * points.length)];
      targetPositions[i * 3] = PERSON_CENTERS[side] + (point.x - centerX) * scale;
      targetPositions[i * 3 + 1] = PERSON_TOP_Y - (point.y - sample.minY) * scale;
      targetPositions[i * 3 + 2] = (Math.random() - 0.5) * 0.5;
    }
  });

  return { ...fallback, targetPositions };
}
