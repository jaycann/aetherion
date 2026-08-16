import { FACTIONS, TECHS } from "./constants";
import { applyResolvedFight, forecastCombat } from "./combat";
import { canCapture, colonyYields, empireYields, legalTechs, maxHp, maxMp, queueCost, shipsAt, upkeepOf } from "./rules";
import { applyVictory } from "./victory";
import type { Decision, GameState, PlayerId, QueueItem, Ship, TechId } from "./types";

export function pushEvent(state: GameState, text: string) {
  state.events.unshift({ id: state.nextEventId++, text });
  if (state.events.length > 8) state.events.length = 8;
}

export function rebuildDecisions(state: GameState) {
  if (state.active !== 0 || state.winner) {
    state.decisions = [];
    return;
  }
  const decisions: Decision[] = [];
  const idle = state.galaxy.systems
    .filter((s) => s.owner === 0 && s.queue === null)
    .sort((a, b) => a.id - b.id);
  for (const s of idle) decisions.push({ kind: "colony", systemId: s.id });
  const ships = state.ships
    .filter((s) => s.owner === 0 && s.mp > 0 && !s.skipped)
    .sort((a, b) => a.id - b.id);
  for (const s of ships) decisions.push({ kind: "ship", shipId: s.id });
  if (state.players[0].researching === null && legalTechs(state, 0).length > 0) {
    decisions.push({ kind: "research" });
  }
  state.decisions = decisions;
}

function completeQueue(state: GameState, player: PlayerId, systemId: number) {
  const sys = state.galaxy.systems[systemId]!;
  const item = sys.queue;
  if (!item) return;
  const leftover = Math.max(0, sys.queueProgress - queueCost(item, state.players[player].techs));
  if (item.kind === "building") {
    sys.buildings[item.building] = true;
    pushEvent(state, `${sys.name} raised an ${item.building}.`);
  } else {
    const ship = {
      id: state.nextShipId++,
      type: item.ship,
      owner: player,
      systemId,
      hp: maxHp(item.ship, state.players[player].techs),
      mp: 0,
      skipped: false,
      justBuilt: true,
    } satisfies Ship;
    state.ships.push(ship);
    pushEvent(state, `${FACTIONS[player].short} launched a ${item.ship.replace("_", " ")} at ${sys.name}.`);
  }
  sys.queue = null;
  sys.queueProgress = 0;
  sys.overflow = leftover;
}

export function tickMinerals(state: GameState, player: PlayerId) {
  for (const sys of state.galaxy.systems) {
    if (sys.owner !== player || !sys.queue) continue;
    const y = colonyYields(state, sys);
    sys.queueProgress += y.minerals + sys.overflow;
    sys.overflow = 0;
    if (sys.queueProgress >= queueCost(sys.queue, state.players[player].techs)) {
      completeQueue(state, player, sys.id);
    }
  }
}

function grantTech(state: GameState, player: PlayerId, tech: TechId) {
  const p = state.players[player];
  if (p.techs.includes(tech)) return;
  p.techs.push(tech);
  if (tech === "shield_geometry") {
    for (const ship of state.ships) {
      if (ship.owner === player) ship.hp += 1;
    }
  }
  pushEvent(state, `${FACTIONS[player].short} completed ${tech.replace("_", " ")}.`);
}

export function tickResearch(state: GameState, player: PlayerId) {
  const p = state.players[player];
  const y = empireYields(state, player);
  p.researchProgress += y.research;
  if (!p.researching) return;
  const cost = TECHS[p.researching].cost;
  if (p.researchProgress >= cost) {
    p.researchProgress -= cost;
    const done = p.researching;
    p.researching = null;
    grantTech(state, player, done);
    applyVictory(state);
  }
}

export function tickEnergy(state: GameState, player: PlayerId) {
  const p = state.players[player];
  const y = empireYields(state, player);
  p.energyStock += y.net;
  if (p.energyStock < 0) {
    p.energyStock = 0;
    p.brownout = true;
    pushEvent(state, "Fleets dark this turn.");
  } else {
    p.brownout = false;
  }
}

export function refreshMp(state: GameState, player: PlayerId) {
  const p = state.players[player];
  const techs = p.techs;
  for (const ship of state.ships) {
    if (ship.owner !== player) continue;
    ship.skipped = false;
    if (ship.justBuilt) {
      ship.mp = 0;
      ship.justBuilt = false;
      continue;
    }
    if (p.brownout && upkeepOf(ship.type) > 0) {
      ship.mp = 0;
      continue;
    }
    ship.mp = maxMp(ship.type, techs);
  }
}

export function beginTurn(state: GameState, player: PlayerId) {
  state.active = player;
  tickMinerals(state, player);
  tickResearch(state, player);
  tickEnergy(state, player);
  refreshMp(state, player);
  rebuildDecisions(state);
  applyVictory(state);
}

export function setQueue(state: GameState, systemId: number, item: QueueItem | null) {
  const sys = state.galaxy.systems[systemId]!;
  if (sys.owner !== state.active) return;
  sys.queue = item;
  sys.queueProgress = 0;
  if (item && sys.overflow > 0) {
    sys.queueProgress = sys.overflow;
    sys.overflow = 0;
    if (sys.queueProgress >= queueCost(item, state.players[state.active].techs)) {
      completeQueue(state, state.active, systemId);
    }
  }
  rebuildDecisions(state);
}

export function setResearch(state: GameState, tech: TechId | null) {
  const p = state.players[state.active];
  if (tech && !legalTechs(state, state.active).includes(tech)) return;
  p.researching = tech;
  rebuildDecisions(state);
}

export function skipShip(state: GameState, shipId: number) {
  const ship = state.ships.find((s) => s.id === shipId);
  if (!ship || ship.owner !== state.active) return;
  ship.skipped = true;
  rebuildDecisions(state);
}

export function canFound(state: GameState, ship: Ship): boolean {
  if (ship.type !== "colony_ship") return false;
  const sys = state.galaxy.systems[ship.systemId]!;
  if (!sys.colonizable || sys.owner !== null) return false;
  if (shipsAt(state, sys.id).some((s) => s.owner !== ship.owner)) return false;
  return true;
}

export function foundColony(state: GameState, shipId: number): boolean {
  const ship = state.ships.find((s) => s.id === shipId);
  if (!ship || ship.owner !== state.active || !canFound(state, ship)) return false;
  const sys = state.galaxy.systems[ship.systemId]!;
  sys.owner = ship.owner;
  sys.queue = null;
  sys.queueProgress = 0;
  sys.overflow = 0;
  sys.buildings = { outpost: false, shipyard: false, lab: false };
  state.ships = state.ships.filter((s) => s.id !== ship.id);
  pushEvent(state, `${FACTIONS[ship.owner].name} founded ${sys.name}.`);
  rebuildDecisions(state);
  applyVictory(state);
  return true;
}

function flipColony(state: GameState, destId: number, player: PlayerId) {
  const sys = state.galaxy.systems[destId]!;
  if (sys.owner === null || sys.owner === player) return false;
  if (!state.ships.some((s) => s.systemId === destId && s.owner === player && canCapture(s.type))) return false;
  if (state.ships.some((s) => s.systemId === destId && s.owner !== player)) return false;
  sys.owner = player;
  sys.queue = null;
  sys.queueProgress = 0;
  sys.overflow = 0;
  pushEvent(state, `${FACTIONS[player].name} took ${sys.name}.`);
  return true;
}

export function commitMove(state: GameState, shipId: number, path: number[]): boolean {
  const ship = state.ships.find((s) => s.id === shipId);
  if (!ship || ship.owner !== state.active || path.length < 2) return false;
  const hops = path.length - 1;
  if (ship.mp < hops) return false;
  ship.skipped = false;

  for (const hop of path.slice(1)) {
    const live = state.ships.find((s) => s.id === shipId);
    if (!live || live.mp <= 0) break;
    live.mp -= 1;
    live.systemId = hop;
    const enemies = shipsAt(state, hop).filter((s) => s.owner !== live.owner && s.id !== live.id);
    if (enemies.length > 0) {
      const forecast = forecastCombat(state, live.owner, hop, [live]);
      applyResolvedFight(state, hop, live.owner, [live], forecast);
      const after = state.ships.find((s) => s.id === shipId);
      if (after) after.mp = 0;
      if (forecast.ourSurvivors.length && !forecast.theirSurvivors.length) {
        flipColony(state, hop, live.owner);
      } else if (forecast.ourSurvivors.length) {
        pushEvent(state, `Combat at ${state.galaxy.systems[hop]!.name} — ${FACTIONS[live.owner].short} holds.`);
      } else {
        pushEvent(state, `Combat at ${state.galaxy.systems[hop]!.name} — ${FACTIONS[enemies[0]!.owner].name} holds.`);
      }
      break;
    }
    const sys = state.galaxy.systems[hop]!;
    if (sys.owner !== null && sys.owner !== live.owner) {
      live.mp = 0;
      flipColony(state, hop, live.owner);
      break;
    }
  }

  rebuildDecisions(state);
  applyVictory(state);
  return true;
}

export function nextDecision(state: GameState): Decision | null {
  return state.decisions[0] ?? null;
}
