/** Gerador pseudoaleatório determinístico: mesma semente → mesmas escolhas no mesmo dia. */
export function hashString(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rng(seed: string) {
  return mulberry32(hashString(seed));
}

export function pickOne<T>(list: T[], seed: string): T {
  return list[Math.floor(rng(seed)() * list.length)];
}

/** Escolhe `n` itens distintos de forma determinística. */
export function pickMany<T>(list: T[], n: number, seed: string): T[] {
  const r = rng(seed);
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, n);
}
