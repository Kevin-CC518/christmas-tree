export type SceneId =
  | 'christmas'
  | 'heart'
  | 'initials'
  | 'family-home'
  | 'skyline'
  | 'spring'
  | 'moon'
  | 'birthday'
  | 'audio'
  | 'silhouette'
  | 'growth-tree'
  | 'city-facade'
  | 'galaxy';

export type SceneSetting = 'auto' | SceneId;

export type SceneCategory = 'memory' | 'festival' | 'city' | 'abstract';

export interface SceneParticlePalette {
  silver: string;
  ice: string;
  sapphire: string;
}

export interface SceneShape {
  chaosPositions: Float32Array;
  targetPositions: Float32Array;
  randoms: Float32Array;
}

export interface SceneBuildContext {
  count: number;
  text?: string;
}

export interface SceneDefinition {
  id: SceneId;
  name: string;
  category: SceneCategory;
  particlePalette?: SceneParticlePalette;
  buildShape: (ctx: SceneBuildContext) => SceneShape;
}
