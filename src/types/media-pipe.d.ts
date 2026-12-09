declare module '@mediapipe/tasks-vision' {
  export interface FilesetResolverOptions {
    basePath?: string;
  }
  export declare class FilesetResolver {
    static forVisionTasks(wasmPath: string): Promise<{ HandLandmarker: typeof HandLandmarker }>;
  }
  export interface HandLandmarkerOptions {
    baseOptions?: {
      modelAssetPath?: string;
      delegate?: 'CPU' | 'GPU';
    };
    numHands?: number;
    runningMode?: 'IMAGE' | 'VIDEO';
  }
  export interface HandLandmarkerResult {
    landmarks?: Array<Array<{ x: number; y: number; z: number }>>;
    worldLandmarks?: Array<Array<{ x: number; y: number; z: number }>>;
    handednesses?: Array<Array<{ categoryName: string; score: number }>>;
  }
  export declare class HandLandmarker {
    static createFromOptions(wasmContext: unknown, options: HandLandmarkerOptions): Promise<HandLandmarker>;
    static createFromModelBufferAndOptions(buffer: ArrayBuffer, options: HandLandmarkerOptions): Promise<HandLandmarker>;
    detect(image: HTMLImageElement | HTMLCanvasElement | HTMLVideoElement): HandLandmarkerResult;
    detectForVideo(image: HTMLVideoElement, timestampMs: number): HandLandmarkerResult;
    close(): void;
  }
}