import { shortestPath } from "./graph";
import { isHostileSystem, isKnown } from "./rules";
import type { GameState, PlayerId } from "./types";

export function reachable(state: GameState, player: PlayerId, from: number, mp: number): Map<number, number[]> {
  const out = new Map<number, number[]>();
  if (mp <= 0) return out;
  const q: { id: number; path: number[] }[] = [{ id: from, path: [from] }];
  const best = new Map<number, number>([[from, 0]]);
  while (q.length) {
    const cur = q.shift()!;
    const hops = cur.path.length - 1;
    if (hops >= mp) continue;
    const blocked = hops > 0 && isHostileSystem(state, cur.id, player);
    if (blocked) continue;
    const neighbors = [...state.galaxy.neighbors[cur.id]!].sort((a, b) => a - b);
    for (const n of neighbors) {
      const known = isKnown(state, player, n);
      if (!known && !isKnown(state, player, cur.id)) continue;
      const nextHops = hops + 1;
      if (nextHops > mp) continue;
      const prev = best.get(n);
      if (prev !== undefined && prev <= nextHops) continue;
      best.set(n, nextHops);
      const path = [...cur.path, n];
      out.set(n, path);
      if (known && !isHostileSystem(state, n, player)) q.push({ id: n, path });
    }
  }
  return out;
}

export function pathTo(
  state: GameState,
  player: PlayerId,
  from: number,
  to: number,
  knownOnly = true,
): number[] | null {
  const adj = state.galaxy.neighbors.map((row, id) => {
    if (!knownOnly) return [...row].sort((a, b) => a - b);
    if (id === to) return [];
    if (!isKnown(state, player, id) && id !== from) return [];
    return row.filter((n) => isKnown(state, player, n) || n === to).sort((a, b) => a - b);
  });
  return shortestPath(adj, from, to);
}

export function firstHostile(state: GameState, player: PlayerId, path: number[]): number | null {
  for (let i = 1; i < path.length; i++) {
    const id = path[i]!;
    if (isHostileSystem(state, id, player)) return id;
  }
  return null;
}
