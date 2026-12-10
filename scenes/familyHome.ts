import { createChaosPositions, createRandomFactors } from './shared';
import type { SceneBuildContext, SceneDefinition, SceneShape } from './types';

const WALL_LEFT = -4.4;
const WALL_RIGHT = 4.4;
const WALL_BOTTOM = 4.6;
const WALL_TOP = 9.2;
const ROOF_HALF = 5.4;
const ROOF_APEX_Y = 12.6;
const DOOR_HALF = 0.9;
const DOOR_TOP = 6.9;
const CHIMNEY_LEFT = 2.5;
const CHIMNEY_RIGHT = 3.4;
const CHIMNEY_TOP = 12.0;
const CHIMNEY_BOTTOM = 10.1;

function randomBetween(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function wallPerimeter(): [number, number] {
  if (Math.random() < 0.5) {
    const x = Math.random() < 0.5 ? WALL_LEFT : WALL_RIGHT;
    return [x, randomBetween(WALL_BOTTOM, WALL_TOP)];
  }
  return [randomBetween(WALL_LEFT, WALL_RIGHT), WALL_BOTTOM];
}

function doorPerimeter(): [number, number] {
  const side = Math.random();
  if (side < 0.5) {
    const x = Math.random() < 0.5 ? -DOOR_HALF : DOOR_HALF;
    return [x, randomBetween(WALL_BOTTOM, DOOR_TOP)];
  }
  return [randomBetween(-DOOR_HALF, DOOR_HALF), side < 0.75 ? WALL_BOTTOM : DOOR_TOP];
}

function chimneyPerimeter(): [number, number] {
  const side = Math.random();
  if (side < 0.5) {
    const x = Math.random() < 0.5 ? CHIMNEY_LEFT : CHIMNEY_RIGHT;
    return [x, randomBetween(CHIMNEY_BOTTOM, CHIMNEY_TOP)];
  }
  return [randomBetween(CHIMNEY_LEFT, CHIMNEY_RIGHT), side < 0.75 ? CHIMNEY_BOTTOM : CHIMNEY_TOP];
}

function buildShape({ count }: SceneBuildContext): SceneShape {
  const chaosPositions = createChaosPositions(count);
  const targetPositions = new Float32Array(count * 3);
  const randoms = createRandomFactors(count);

  for (let i = 0; i < count; i++) {
    const category = Math.random();
    let x = 0;
    let y = 0;
    let z = (Math.random() - 0.5) * 0.5;

    if (category < 0.22) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const t = Math.random();
      x = side * ROOF_HALF * (1 - t);
      y = WALL_TOP + t * (ROOF_APEX_Y - WALL_TOP);
    } else if (category < 0.38) {
      [x, y] = wallPerimeter();
    } else if (category < 0.74) {
      x = randomBetween(WALL_LEFT, WALL_RIGHT);
      y = randomBetween(WALL_BOTTOM, WALL_TOP);
      z = (Math.random() - 0.5) * 0.7;
    } else if (category < 0.81) {
      [x, y] = doorPerimeter();
    } else if (category < 0.86) {
      [x, y] = chimneyPerimeter();
    } else if (category < 0.92) {
      const t = Math.random();
      x = (Math.random() * 2 - 1) * ROOF_HALF * (1 - t);
      y = WALL_TOP + t * (ROOF_APEX_Y - WALL_TOP);
    } else {
      x = randomBetween(-8, 8);
      y = 4.3;
      z = randomBetween(-3, 3);
    }

    targetPositions[i * 3] = x;
    targetPositions[i * 3 + 1] = y;
    targetPositions[i * 3 + 2] = z;
  }

  return { chaosPositions, targetPositions, randoms };
}

export const familyHomeScene: SceneDefinition = {
  id: 'family-home',
  name: '全家福之家',
  category: 'memory',
  buildShape,
};
