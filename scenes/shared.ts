export function createChaosPositions(count: number): Float32Array {
  const chaos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const r = 25 * Math.cbrt(Math.random());
    const theta = Math.random() * 2 * Math.PI;
    const phi = Math.acos(2 * Math.random() - 1);

    chaos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    chaos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) + 5;
    chaos[i * 3 + 2] = r * Math.cos(phi);
  }
  return chaos;
}

export function createRandomFactors(count: number): Float32Array {
  const randoms = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    randoms[i] = Math.random();
  }
  return randoms;
}
