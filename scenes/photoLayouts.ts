export type MemoryPhotoLayout = 'growth-tree' | 'city-facade' | 'galaxy';

export interface PhotoSlot {
  id: string;
  position: [number, number, number];
  chaosPosition: [number, number, number];
  rotation: [number, number, number];
  chaosRotation: [number, number, number];
  size: [number, number];
}

function chaosFor(index: number): Pick<PhotoSlot, 'chaosPosition' | 'chaosRotation'> {
  const angle = index * 2.39996;
  const radius = 8 + (index % 5) * 1.25;
  return {
    chaosPosition: [
      Math.cos(angle) * radius,
      5.5 + (index % 6) * 1.35,
      3.5 + Math.sin(angle) * 5.5,
    ],
    chaosRotation: [
      Math.sin(index) * 0.55,
      Math.cos(index * 0.7) * 0.8,
      Math.sin(index * 0.4) * 0.6,
    ],
  };
}

export function buildPhotoSlots(layout: MemoryPhotoLayout): PhotoSlot[] {
  const count = layout === 'galaxy' ? 16 : 12;

  return Array.from({ length: count }, (_, index) => {
    const chaos = chaosFor(index);
    const base = { id: `${layout}-${index}`, ...chaos };

    if (layout === 'growth-tree') {
      const side = index % 2 === 0 ? -1 : 1;
      const level = Math.floor(index / 2);
      return {
        ...base,
        position: [side * (1.35 + level * 0.34), 5.85 + level * 1.25 + (index % 2) * 0.22, 0.95 + Math.sin(index) * 0.35],
        rotation: [0, side * -0.16, side * 0.035],
        size: [1.22, 0.98],
      };
    }

    if (layout === 'city-facade') {
      const row = Math.floor(index / 3);
      const column = index % 3;
      return {
        ...base,
        position: [(column - 1) * 2.35, 6.15 + row * 2.0, 1.9],
        rotation: [0, 0, 0],
        size: [1.55, 1.25],
      };
    }

    const t = (index + 1) / count;
    const angle = t * Math.PI * 4.5;
    const radius = 2.0 + t * 7.35;
    return {
      ...base,
      position: [
        Math.cos(angle) * radius,
        9.3 + Math.sin(angle) * radius * 0.66,
        1.25 + Math.sin(angle * 0.55) * 0.75,
      ],
      rotation: [0, 0, angle + Math.PI / 2],
      size: [0.92 + t * 0.25, 0.78 + t * 0.2],
    };
  });
}
