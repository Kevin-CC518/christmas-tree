import * as React from 'react';
import { Foliage } from './Foliage';
import { buildSilhouetteShape } from '../scenes/silhouette';
import { buildPhotoSilhouetteShape } from '../scenes/silhouetteSampling';
import type { SceneShape } from '../scenes/types';
import type { ThemePalette } from '../constants';
import type { TreeMode } from '../types';

interface SilhouetteParticlesProps {
  mode: TreeMode;
  count: number;
  theme: ThemePalette;
  photos: string[];
}

export const SilhouetteParticles: React.FC<SilhouetteParticlesProps> = ({ mode, count, theme, photos }) => {
  const fallback = React.useMemo(() => buildSilhouetteShape({ count }), [count]);
  const selectedPhotos = React.useMemo(() => photos.slice(0, 2), [photos]);
  const requestId = React.useRef(0);
  const [resolved, setResolved] = React.useState<{ key: number; shape: SceneShape } | null>(null);

  React.useEffect(() => {
    const currentRequest = ++requestId.current;
    let cancelled = false;
    setResolved(null);

    if (selectedPhotos.length === 0) {
      return () => {
        cancelled = true;
      };
    }

    buildPhotoSilhouetteShape(count, selectedPhotos).then((shape) => {
      if (!cancelled && requestId.current === currentRequest) {
        setResolved({ key: currentRequest, shape });
      }
    }).catch(() => {
      // 采样函数已逐侧回退；此兜底保证意外异常也不会清空场景。
    });

    return () => {
      cancelled = true;
    };
  }, [count, selectedPhotos]);

  return (
    <Foliage
      mode={mode}
      count={count}
      theme={theme}
      sceneId="silhouette"
      shape={resolved?.shape ?? fallback}
      shapeKey={resolved ? `photo-${resolved.key}` : `fallback-${count}`}
    />
  );
};
