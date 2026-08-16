import {
  BIAS_ACADEMIC,
  BIAS_HOME,
  BIAS_MINERAL,
  BIAS_SOLAR,
  COLONIZABLE_COUNT,
  HOME_NAMES,
  MAP_SEED,
  STAR_NAMES,
  SYSTEM_COUNT,
} from "./constants";
import { addEdge, averageDegree, bfsDist, emptyAdj, mstEdges } from "./graph";
import { mulberry32, shuffle } from "./rng";
import type { Bias, Galaxy, System } from "./types";

function dist3(
  a: { x: number; y: number; z: number },
  b: { x: number; y: number; z: number },
): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;
  return Math.hypot(dx, dy, dz);
}

function placePoints(rng: () => number, n: number) {
  const golden = Math.PI * (3 - Math.sqrt(5));
  const pts: { x: number; y: number; z: number }[] = [];
  for (let i = 0; i < n; i++) {
    const r = 46 * Math.sqrt((i + 0.5) / n);
    const t = i * golden + (rng() - 0.5) * 0.12;
    pts.push({
      x: r * Math.cos(t),
      y: (rng() - 0.5) * 1.35,
      z: r * Math.sin(t),
    });
  }
  return pts;
}

function tryGenerate(seed: number): Galaxy | null {
  const rng = mulberry32(seed);
  const pts = placePoints(rng, SYSTEM_COUNT);
  const adj = emptyAdj(SYSTEM_COUNT);
  const d = (a: number, b: number) => dist3(pts[a]!, pts[b]!);

  for (const [a, b] of mstEdges(SYSTEM_COUNT, d)) addEdge(adj, a, b);

  const near: { a: number; b: number; d: number }[] = [];
  for (let a = 0; a < SYSTEM_COUNT; a++) {
    for (let b = a + 1; b < SYSTEM_COUNT; b++) near.push({ a, b, d: d(a, b) });
  }
  near.sort((p, q) => p.d - q.d);

  for (const e of near) {
    if (averageDegree(adj) >= 2.82) break;
    if (adj[e.a]!.length >= 4 || adj[e.b]!.length >= 4) continue;
    addEdge(adj, e.a, e.b);
  }

  const deg = averageDegree(adj);
  if (deg < 2.6 || deg > 3.0) return null;

  const allDist = Array.from({ length: SYSTEM_COUNT }, (_, i) => bfsDist(adj, i));
  let best: [number, number, number] | null = null;
  let bestScore = -1;
  for (let a = 0; a < SYSTEM_COUNT; a++) {
    for (let b = a + 1; b < SYSTEM_COUNT; b++) {
      if (allDist[a]![b]! < 4) continue;
      for (let c = b + 1; c < SYSTEM_COUNT; c++) {
        if (allDist[a]![c]! < 4 || allDist[b]![c]! < 4) continue;
        const spread = Math.min(d(a, b), d(a, c), d(b, c));
        const hops = Math.min(allDist[a]![b]!, allDist[a]![c]!, allDist[b]![c]!);
        const score = spread * 2 + hops;
        if (score > bestScore) {
          bestScore = score;
          best = [a, b, c];
        }
      }
    }
  }
  if (!best) return null;

  const homes = best;
  const colonizable = new Set<number>(homes);
  const remaining = Array.from({ length: SYSTEM_COUNT }, (_, i) => i).filter((i) => !colonizable.has(i));

  const nearHome = remaining
    .map((id) => ({
      id,
      hop: Math.min(allDist[homes[0]]![id]!, allDist[homes[1]]![id]!, allDist[homes[2]]![id]!),
    }))
    .sort((a, b) => a.hop - b.hop);

  for (const row of nearHome) {
    if (colonizable.size >= 8) break;
    if (row.hop >= 1 && row.hop <= 3) colonizable.add(row.id);
  }

  const leftover = remaining.filter((id) => !colonizable.has(id));
  while (colonizable.size < COLONIZABLE_COUNT && leftover.length) {
    let pick = leftover[0]!;
    let pickScore = -1;
    for (const id of leftover) {
      let minD = Infinity;
      for (const c of colonizable) minD = Math.min(minD, d(id, c));
      if (minD > pickScore) {
        pickScore = minD;
        pick = id;
      }
    }
    colonizable.add(pick);
    leftover.splice(leftover.indexOf(pick), 1);
  }
  if (colonizable.size !== COLONIZABLE_COUNT) return null;

  const biasPool: Bias[] = [
    ...Array.from({ length: 5 }, () => BIAS_SOLAR),
    ...Array.from({ length: 5 }, () => BIAS_MINERAL),
    ...Array.from({ length: 3 }, () => BIAS_ACADEMIC),
  ];
  const shuffled = shuffle(rng, biasPool);
  const nonHomeCol = [...colonizable].filter((id) => !homes.includes(id));
  const biasOf = new Map<number, Bias>();
  homes.forEach((id) => biasOf.set(id, BIAS_HOME));
  nonHomeCol.forEach((id, i) => biasOf.set(id, shuffled[i]!));

  const namePool = STAR_NAMES.slice();
  const systems: System[] = pts.map((p, id) => {
    const isHome = homes.includes(id);
    const homeIdx = homes.indexOf(id);
    const name = isHome ? HOME_NAMES[homeIdx]! : namePool.shift() ?? `S${id}`;
    const isCol = colonizable.has(id);
    return {
      id,
      name,
      x: p.x,
      y: p.y,
      z: p.z,
      colonizable: isCol,
      bias: isCol ? biasOf.get(id)! : { kind: "home", E: 0, M: 0, R: 0 },
      owner: isHome ? (homeIdx as 0 | 1 | 2) : null,
      buildings: { outpost: false, shipyard: false, lab: false },
      queue: null,
      queueProgress: 0,
      overflow: 0,
    };
  });

  const edges: [number, number][] = [];
  for (let a = 0; a < SYSTEM_COUNT; a++) {
    for (const b of adj[a]!) if (a < b) edges.push([a, b]);
  }

  return { seed, systems, edges, neighbors: adj, homes };
}

export function generateGalaxy(seed = MAP_SEED): Galaxy {
  const locked = tryGenerate(seed);
  if (locked) return locked;
  for (let s = seed; s < seed + 8000; s++) {
    const g = tryGenerate(s);
    if (g) return g;
  }
  throw new Error("Failed to generate a legal galaxy");
}

export function mapStats(galaxy: Galaxy) {
  const deg = averageDegree(galaxy.neighbors);
  const [a, b, c] = galaxy.homes;
  const da = bfsDist(galaxy.neighbors, a);
  return {
    seed: galaxy.seed,
    degree: deg,
    colonizable: galaxy.systems.filter((s) => s.colonizable).length,
    homeHops: [da[b]!, da[c]!, bfsDist(galaxy.neighbors, b)[c]!],
  };
}
