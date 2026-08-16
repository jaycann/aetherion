import { SHIP_BASE } from "./constants";
import { canCapture, effectiveAtk } from "./rules";
import type { CombatForecast, GameState, PlayerId, Ship, TechId } from "./types";

export interface Combatant {
  id: number;
  type: Ship["type"];
  owner: PlayerId;
  hp: number;
  atk: number;
  baseAtk: number;
}

export function toCombatant(ship: Ship, techs: readonly TechId[]): Combatant {
  return {
    id: ship.id,
    type: ship.type,
    owner: ship.owner,
    hp: ship.hp,
    atk: effectiveAtk(ship.type, techs),
    baseAtk: SHIP_BASE[ship.type].atk,
  };
}

export function applyDamage(ships: Combatant[], damage: number): Combatant[] {
  const live = ships.filter((s) => s.hp > 0).map((s) => ({ ...s }));
  let dmg = damage;
  while (dmg > 0) {
    const targets = live.filter((s) => s.hp > 0);
    if (targets.length === 0) break;
    targets.sort((a, b) => a.hp - b.hp || a.baseAtk - b.baseAtk || a.id - b.id);
    const t = targets[0]!;
    const hit = Math.min(t.hp, dmg);
    t.hp -= hit;
    dmg -= hit;
    const idx = live.findIndex((s) => s.id === t.id);
    if (idx >= 0) live[idx] = t;
  }
  return live.filter((s) => s.hp > 0);
}

export function resolveVolleys(ours: Combatant[], theirs: Combatant[]): {
  ours: Combatant[];
  theirs: Combatant[];
} {
  let a = ours.map((s) => ({ ...s }));
  let b = theirs.map((s) => ({ ...s }));
  let guard = 0;
  while (a.length && b.length && guard++ < 64) {
    const dmgB = a.reduce((n, s) => n + s.atk, 0);
    const dmgA = b.reduce((n, s) => n + s.atk, 0);
    if (dmgA === 0 && dmgB === 0) break;
    const nextA = applyDamage(a, dmgA);
    const nextB = applyDamage(b, dmgB);
    a = nextA;
    b = nextB;
  }
  return { ours: a, theirs: b };
}

function stackAt(state: GameState, destId: number, player: PlayerId, incoming: Ship[]): Ship[] {
  const here = state.ships.filter((s) => s.systemId === destId && s.owner === player);
  const extra = incoming.filter((s) => s.owner === player && !here.some((h) => h.id === s.id));
  return [...here, ...extra];
}

export function forecastCombat(
  state: GameState,
  attacker: PlayerId,
  destId: number,
  incoming: Ship[],
): CombatForecast {
  let ours = stackAt(state, destId, attacker, incoming).map((s) =>
    toCombatant(s, state.players[attacker].techs),
  );
  const factions = [...new Set(state.ships.filter((s) => s.systemId === destId && s.owner !== attacker).map((s) => s.owner))].sort(
    (a, b) => a - b,
  );
  let theirSurvivors: Combatant[] = [];
  let theirPower = 0;
  const ourPower = ours.reduce((n, s) => n + s.atk, 0);
  for (const foe of factions) {
    const theirs = state.ships
      .filter((s) => s.systemId === destId && s.owner === foe)
      .map((s) => toCombatant(s, state.players[foe].techs));
    theirPower += theirs.reduce((n, s) => n + s.atk, 0);
    const result = resolveVolleys(ours, theirs);
    ours = result.ours;
    theirSurvivors = theirSurvivors.concat(result.theirs);
    if (ours.length === 0) break;
  }
  const sys = state.galaxy.systems[destId]!;
  const capture =
    ours.some((s) => canCapture(s.type)) &&
    theirSurvivors.length === 0 &&
    sys.owner !== null &&
    sys.owner !== attacker;
  const allOurs = stackAt(state, destId, attacker, incoming);
  const allTheirs = state.ships.filter((s) => s.systemId === destId && s.owner !== attacker);
  return {
    ourPower,
    theirPower,
    ourSurvivors: ours.map((c) => {
      const src = allOurs.find((s) => s.id === c.id)!;
      return { ...src, hp: c.hp, systemId: destId };
    }),
    theirSurvivors: theirSurvivors.map((c) => {
      const src = allTheirs.find((s) => s.id === c.id)!;
      return { ...src, hp: c.hp };
    }),
    capture,
  };
}

export function applyResolvedFight(
  state: GameState,
  destId: number,
  attacker: PlayerId,
  incoming: Ship[],
  forecast: CombatForecast,
) {
  const involved = new Set([
    ...stackAt(state, destId, attacker, incoming).map((s) => s.id),
    ...state.ships.filter((s) => s.systemId === destId && s.owner !== attacker).map((s) => s.id),
  ]);
  state.ships = state.ships.filter((s) => !involved.has(s.id));
  for (const s of forecast.ourSurvivors) state.ships.push({ ...s, systemId: destId });
  for (const s of forecast.theirSurvivors) state.ships.push({ ...s });
}
