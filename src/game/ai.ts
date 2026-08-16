import { AI_TARGET, TECH_ORDER, TECHS } from "./constants";
import { firstHostile, pathTo, reachable } from "./path";
import {
  canBuild,
  coloniesOf,
  hasTech,
  isKnown,
  legalTechs,
  shipsAt,
} from "./rules";
import { canFound, commitMove, foundColony, setQueue, setResearch } from "./turn";
import { colonyCount } from "./victory";
import type { GameState, PlayerId, QueueItem, Ship, System, TechId } from "./types";

const VESPER_PREF: TechId[] = [
  "directed_beams",
  "shield_geometry",
  "cruiser_keel",
  "computers",
  "fusion_grid",
  "deep_mining",
  "survey_net",
  "colony_charters",
  "long_yard",
  "stellar_concord",
];

const AUREL_PREF: TechId[] = [
  "deep_mining",
  "colony_charters",
  "long_yard",
  "fusion_grid",
  "survey_net",
  "computers",
  "directed_beams",
  "shield_geometry",
  "cruiser_keel",
  "stellar_concord",
];

const TIER8: TechId[] = ["fusion_grid", "deep_mining", "computers", "directed_beams"];

function pickResearch(state: GameState, player: PlayerId): TechId | null {
  const legal = legalTechs(state, player);
  if (legal.length === 0) return null;
  const cheap = Math.min(...legal.map((id) => TECHS[id].cost));
  const tier = legal.filter((id) => TECHS[id].cost === cheap);
  const finished8 = TIER8.filter((id) => state.players[player].techs.includes(id)).length;
  const pref = finished8 >= 3 ? (player === 1 ? VESPER_PREF : AUREL_PREF) : TECH_ORDER;
  return [...tier].sort((a, b) => pref.indexOf(a) - pref.indexOf(b))[0] ?? null;
}

function richestColony(state: GameState, player: PlayerId): System | null {
  const cols = coloniesOf(state, player);
  if (cols.length === 0) return null;
  return [...cols].sort((a, b) => {
    const ma = 4 + (a.buildings.shipyard ? 2 : 0) + a.bias.M;
    const mb = 4 + (b.buildings.shipyard ? 2 : 0) + b.bias.M;
    return mb - ma || a.id - b.id;
  })[0]!;
}

function queuedOrLive(state: GameState, player: PlayerId, type: Ship["type"]): boolean {
  if (state.ships.some((s) => s.owner === player && s.type === type)) return true;
  return state.galaxy.systems.some(
    (s) => s.owner === player && s.queue?.kind === "ship" && s.queue.ship === type,
  );
}

function queueFor(state: GameState, player: 1 | 2, sys: System): QueueItem | null {
  const target = AI_TARGET[player];
  const under = colonyCount(state, player) < target;
  if (under && !queuedOrLive(state, player, "colony_ship")) {
    return { kind: "ship", ship: "colony_ship" };
  }
  const richest = richestColony(state, player);
  if (
    hasTech(state, player, "cruiser_keel") &&
    !queuedOrLive(state, player, "cruiser") &&
    richest &&
    richest.id === sys.id
  ) {
    return { kind: "ship", ship: "cruiser" };
  }
  const humanTechs = state.players[0].techs.length;
  if (state.players[player].techs.length < humanTechs && !sys.buildings.lab) {
    return { kind: "building", building: "lab" };
  }
  return { kind: "ship", ship: "frigate" };
}

function nearestHumanColony(state: GameState, player: PlayerId, from: number): number | null {
  let best: number[] | null = null;
  for (const col of coloniesOf(state, 0)) {
    if (!isKnown(state, player, col.id)) continue;
    const path = pathTo(state, player, from, col.id, true);
    if (!path) continue;
    if (!best || path.length < best.length) best = path;
  }
  return best ? best[best.length - 1]! : null;
}

function exploreTarget(state: GameState, player: PlayerId, from: number, mp: number): number | null {
  const reach = reachable(state, player, from, mp);
  let bestId: number | null = null;
  let bestScore = -1;
  for (const [id, path] of reach) {
    let unknown = 0;
    for (const n of state.galaxy.neighbors[id]!) {
      if (!isKnown(state, player, n)) unknown++;
    }
    const score = unknown * 10 - (path.length - 1);
    if (score > bestScore) {
      bestScore = score;
      bestId = id;
    }
  }
  if (bestId !== null && bestScore > 0) return bestId;
  const known = [...reach.keys()];
  return known[0] ?? null;
}

function foundSite(state: GameState, player: PlayerId): number | null {
  const home = state.galaxy.homes[player]!;
  let best: { id: number; hops: number } | null = null;
  for (const sys of state.galaxy.systems) {
    if (!sys.colonizable || sys.owner !== null) continue;
    if (!isKnown(state, player, sys.id)) continue;
    if (shipsAt(state, sys.id).some((s) => s.owner !== player)) continue;
    const path = pathTo(state, player, home, sys.id, true);
    if (!path) continue;
    const hops = path.length - 1;
    if (!best || hops < best.hops || (hops === best.hops && sys.id < best.id)) {
      best = { id: sys.id, hops };
    }
  }
  return best?.id ?? null;
}

function stepToward(state: GameState, ship: Ship, dest: number, avoidHostile = false) {
  const reach = reachable(state, ship.owner, ship.systemId, ship.mp);
  let path = reach.get(dest);
  if (!path) {
    const full = pathTo(state, ship.owner, ship.systemId, dest, true);
    if (!full || full.length < 2) return;
    path = full.slice(0, ship.mp + 1);
  }
  const hostile = firstHostile(state, ship.owner, path);
  if (hostile !== null) {
    if (avoidHostile) {
      const cut = path.indexOf(hostile);
      path = path.slice(0, cut);
    } else {
      path = path.slice(0, path.indexOf(hostile) + 1);
    }
  }
  if (path.length >= 2) commitMove(state, ship.id, path);
}

function hopsBetween(state: GameState, player: PlayerId, from: number, to: number): number | null {
  const path = pathTo(state, player, from, to, isKnown(state, player, to));
  return path ? path.length - 1 : null;
}

function combatDest(state: GameState, player: 1 | 2, ship: Ship): number | null {
  if (player === 1) {
    const human = nearestHumanColony(state, player, ship.systemId);
    if (human !== null) return human;
    let best: { id: number; hops: number } | null = null;
    for (const col of coloniesOf(state, 2)) {
      if (!isKnown(state, player, col.id)) continue;
      const hops = hopsBetween(state, player, ship.systemId, col.id);
      if (hops === null) continue;
      if (!best || hops < best.hops || (hops === best.hops && col.id < best.id)) best = { id: col.id, hops };
    }
    return best?.id ?? null;
  }
  let threatenedBest: { id: number; hops: number } | null = null;
  for (const col of coloniesOf(state, player)) {
    const danger = state.ships.some((s) => {
      if (s.owner === player || !canCaptureType(s.type)) return false;
      if (!isKnown(state, player, s.systemId)) return false;
      const hops = hopsBetween(state, player, s.systemId, col.id);
      return hops !== null && hops <= 2;
    });
    if (!danger) continue;
    const hops = hopsBetween(state, player, ship.systemId, col.id);
    if (hops === null) continue;
    if (!threatenedBest || hops < threatenedBest.hops || (hops === threatenedBest.hops && col.id < threatenedBest.id)) {
      threatenedBest = { id: col.id, hops };
    }
  }
  if (threatenedBest) return threatenedBest.id;
  let contest: { id: number; hops: number } | null = null;
  for (const col of coloniesOf(state, 0)) {
    if (!isKnown(state, player, col.id)) continue;
    const hops = hopsBetween(state, player, ship.systemId, col.id);
    if (hops === null || hops > 2) continue;
    if (!contest || hops < contest.hops || (hops === contest.hops && col.id < contest.id)) contest = { id: col.id, hops };
  }
  return contest?.id ?? null;
}

function canCaptureType(type: Ship["type"]) {
  return type === "frigate" || type === "cruiser";
}

export function runAi(state: GameState, player: 1 | 2) {
  if (state.winner) return;
  const research = pickResearch(state, player);
  if (state.players[player].researching === null && research) setResearch(state, research);

  for (const sys of coloniesOf(state, player).sort((a, b) => a.id - b.id)) {
    if (sys.queue) continue;
    const item = queueFor(state, player, sys);
    if (item && canBuild(state, player, item, sys)) setQueue(state, sys.id, item);
  }

  const ships = state.ships.filter((s) => s.owner === player && s.mp > 0).sort((a, b) => a.id - b.id);
  for (const ship of ships) {
    const live = state.ships.find((s) => s.id === ship.id);
    if (!live || live.mp <= 0) continue;
    if (live.type === "colony_ship") {
      if (canFound(state, live)) {
        foundColony(state, live.id);
        continue;
      }
      const site = foundSite(state, player);
      if (site !== null) stepToward(state, live, site, true);
      continue;
    }
    if (live.type === "scout") {
      const dest = exploreTarget(state, player, live.systemId, live.mp);
      if (dest !== null && dest !== live.systemId) stepToward(state, live, dest, true);
      continue;
    }
    const dest = combatDest(state, player, live);
    if (dest !== null && dest !== live.systemId) stepToward(state, live, dest, false);
  }
}
