import { canCapture, effectiveAtk } from "./rules";
import type { CombatForecast, GameState, PlayerId, Ship, TechId } from "./types";

export interface Combatant {
  id: number;
  type: Ship["type"];
  owner: PlayerId;
  hp: number;
  atk: number;
}

export function toCombatant(ship: Ship, techs: readonly TechId[]): Combatant {
  return {
    id: ship.id,
    type: ship.type,
    owner: ship.owner,
    hp: ship.hp,
    atk: effectiveAtk(ship.type, techs),
  };
}

export function applyDamage(ships: Combatant[], damage: number): Combatant[] {
  const live = ships.filter((s) => s.hp > 0).map((s) => ({ ...s }));
  let dmg = damage;
  while (dmg > 0) {
    const targets = live.filter((s) => s.hp > 0);
    if (targets.length === 0) break;
    targets.sort((a, b) => a.hp - b.hp || a.atk - b.atk || a.id - b.id);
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

export function forecastCombat(
  state: GameState,
  attacker: PlayerId,
  destId: number,
  incoming: Ship[],
): CombatForecast {
  const defenders = state.ships.filter((s) => s.systemId === destId && s.owner !== attacker);
  const ourTechs = state.players[attacker].techs;
  const theirOwner = defenders[0]?.owner;
  const theirTechs = theirOwner !== undefined ? state.players[theirOwner].techs : [];
  const ours = incoming.map((s) => toCombatant(s, ourTechs));
  const theirs = defenders.map((s) => toCombatant(s, theirTechs));
  const result = resolveVolleys(ours, theirs);
  const sys = state.galaxy.systems[destId]!;
  const capture =
    result.ours.some((s) => canCapture(s.type)) &&
    result.theirs.length === 0 &&
    sys.owner !== null &&
    sys.owner !== attacker;
  return {
    ourPower: ours.reduce((n, s) => n + s.atk, 0),
    theirPower: theirs.reduce((n, s) => n + s.atk, 0),
    ourSurvivors: result.ours.map((c) => {
      const src = incoming.find((s) => s.id === c.id)!;
      return { ...src, hp: c.hp, systemId: destId };
    }),
    theirSurvivors: result.theirs.map((c) => {
      const src = defenders.find((s) => s.id === c.id)!;
      return { ...src, hp: c.hp };
    }),
    capture,
  };
}
