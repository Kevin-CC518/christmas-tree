import { christmasScene } from './christmas';
import { familyHomeScene } from './familyHome';
import { heartScene } from './heart';
import { initialsScene } from './initials';
import { audioScene } from './audio';
import { birthdayScene } from './birthday';
import { moonScene } from './moon';
import { skylineScene } from './skyline';
import { springScene } from './spring';
import type { SceneDefinition, SceneId } from './types';

const REGISTRY: Partial<Record<SceneId, SceneDefinition>> = {
  christmas: christmasScene,
  heart: heartScene,
  initials: initialsScene,
  'family-home': familyHomeScene,
  skyline: skylineScene,
  spring: springScene,
  moon: moonScene,
  birthday: birthdayScene,
  audio: audioScene,
};

export const SCENE_LIST: SceneDefinition[] = Object.values(REGISTRY);

export function isSceneAvailable(id: string): id is SceneId {
  return Object.prototype.hasOwnProperty.call(REGISTRY, id);
}

export function getScene(id: string | null | undefined): SceneDefinition {
  if (id && Object.prototype.hasOwnProperty.call(REGISTRY, id)) {
    return REGISTRY[id as SceneId]!;
  }
  return christmasScene;
}
