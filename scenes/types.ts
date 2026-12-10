export type SceneId =
  | 'christmas'
  | 'heart'
  | 'initials'
  | 'family-home'
  | 'skyline'
  | 'spring'
  | 'moon'
  | 'birthday';

export type SceneSetting = 'auto' | SceneId;

export type SceneCategory = 'memory' | 'festival' | 'city' | 'abstract';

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
  buildShape: (ctx: SceneBuildContext) => SceneShape;
}
