import { shortestPath } from "./graph";
import { isHostileSystem, isKnown, shipsAt } from "./rules";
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
    const blocked = hops > 0 && hasBlocker(state, player, cur.id);
    if (blocked) continue;
    for (const n of state.galaxy.neighbors[cur.id]!) {
      if (!isKnown(state, player, n)) continue;
      const nextHops = hops + 1;
      if (nextHops > mp) continue;
      const prev = best.get(n);
      if (prev !== undefined && prev <= nextHops) continue;
      best.set(n, nextHops);
      const path = [...cur.path, n];
      out.set(n, path);
      q.push({ id: n, path });
    }
  }
  return out;
}

function hasBlocker(state: GameState, player: PlayerId, systemId: number): boolean {
  return shipsAt(state, systemId).some((s) => s.owner !== player);
}

export function pathTo(
  state: GameState,
  player: PlayerId,
  from: number,
  to: number,
  knownOnly = true,
): number[] | null {
  const adj = state.galaxy.neighbors.map((row, id) => {
    if (knownOnly && !isKnown(state, player, id)) return [];
    return row.filter((n) => !knownOnly || isKnown(state, player, n));
  });
  return shortestPath(adj, from, to);
}

export function firstHostile(state: GameState, player: PlayerId, path: number[]): number | null {
  for (let i = 1; i < path.length; i++) {
    const id = path[i]!;
    if (isHostileSystem(state, id, player) && shipsAt(state, id).some((s) => s.owner !== player)) {
      return id;
    }
  }
  return null;
}
