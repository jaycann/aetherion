import { BUILDING_COST, SHIP_BASE, TECHS, TECH_ORDER } from "./constants";
import type { GameState, PlayerId, QueueItem, Ship, ShipType, System, TechId } from "./types";

export function hasTech(state: GameState, player: PlayerId, tech: TechId): boolean {
  return state.players[player].techs.includes(tech);
}

export function legalTechs(state: GameState, player: PlayerId): TechId[] {
  const owned = new Set(state.players[player].techs);
  return TECH_ORDER.filter((id) => {
    if (owned.has(id)) return false;
    return TECHS[id].requires.every((req) => owned.has(req));
  });
}

export function shipCost(type: ShipType, techs: readonly TechId[]): number {
  if (type === "colony_ship" && techs.includes("colony_charters")) return 20;
  return SHIP_BASE[type].cost;
}

export function queueCost(item: QueueItem, techs: readonly TechId[]): number {
  return item.kind === "building" ? BUILDING_COST : shipCost(item.ship, techs);
}

export function maxHp(type: ShipType, techs: readonly TechId[]): number {
  return SHIP_BASE[type].hp + (techs.includes("shield_geometry") ? 1 : 0);
}

export function maxMp(type: ShipType, techs: readonly TechId[]): number {
  let mp = SHIP_BASE[type].mp;
  if (type === "scout" && techs.includes("survey_net")) mp += 2;
  if (type === "colony_ship" && techs.includes("colony_charters")) mp += 1;
  return mp;
}

export function effectiveAtk(type: ShipType, techs: readonly TechId[]): number {
  const base = SHIP_BASE[type].atk;
  if (base >= 1 && techs.includes("directed_beams")) return base + 1;
  return base;
}

export function canCapture(type: ShipType): boolean {
  return SHIP_BASE[type].canCapture;
}

export function upkeepOf(type: ShipType): number {
  return SHIP_BASE[type].upkeep;
}

export function colonyYields(state: GameState, system: System) {
  if (!system.colonizable || system.owner === null) {
    return { energy: 0, minerals: 0, research: 0 };
  }
  const techs = state.players[system.owner].techs;
  const energy =
    4 +
    (system.buildings.outpost ? 2 : 0) +
    (techs.includes("fusion_grid") ? 1 : 0) +
    system.bias.E;
  const minerals =
    4 +
    (system.buildings.shipyard ? 2 : 0) +
    (techs.includes("deep_mining") ? 1 : 0) +
    (system.buildings.shipyard && techs.includes("long_yard") ? 1 : 0) +
    system.bias.M;
  const research =
    2 + (system.buildings.lab ? 2 : 0) + (techs.includes("computers") ? 1 : 0) + system.bias.R;
  return { energy, minerals, research };
}

export function empireYields(state: GameState, player: PlayerId) {
  let energy = 0;
  let research = 0;
  for (const sys of state.galaxy.systems) {
    if (sys.owner !== player) continue;
    const y = colonyYields(state, sys);
    energy += y.energy;
    research += y.research;
  }
  const upkeep = state.ships.filter((s) => s.owner === player).reduce((n, s) => n + upkeepOf(s.type), 0);
  return { energy, research, upkeep, net: energy - upkeep };
}

export function coloniesOf(state: GameState, player: PlayerId): System[] {
  return state.galaxy.systems.filter((s) => s.owner === player);
}

export function shipsAt(state: GameState, systemId: number, player?: PlayerId): Ship[] {
  return state.ships.filter((s) => s.systemId === systemId && (player === undefined || s.owner === player));
}

export function occupant(state: GameState, systemId: number): PlayerId | null {
  const ships = shipsAt(state, systemId);
  return ships[0]?.owner ?? null;
}

export function isHostileSystem(state: GameState, systemId: number, player: PlayerId): boolean {
  const sys = state.galaxy.systems[systemId]!;
  if (sys.owner !== null && sys.owner !== player) return true;
  const here = shipsAt(state, systemId);
  return here.some((s) => s.owner !== player);
}

export function knownSystems(state: GameState, player: PlayerId): Set<number> {
  const known = new Set<number>();
  const mark = (id: number) => {
    known.add(id);
    for (const n of state.galaxy.neighbors[id]!) known.add(n);
  };
  for (const sys of state.galaxy.systems) {
    if (sys.owner === player) mark(sys.id);
  }
  for (const ship of state.ships) {
    if (ship.owner === player) mark(ship.systemId);
  }
  return known;
}

export function isKnown(state: GameState, player: PlayerId, systemId: number): boolean {
  return knownSystems(state, player).has(systemId);
}

export function canBuild(state: GameState, player: PlayerId, item: QueueItem, system: System): boolean {
  return buildBlockedReason(state, player, item, system) === null;
}

export function buildBlockedReason(
  state: GameState,
  player: PlayerId,
  item: QueueItem,
  system: System,
): string | null {
  if (system.owner !== player) return "Not your colony.";
  if (item.kind === "building") {
    return system.buildings[item.building] ? "Already built." : null;
  }
  if (item.ship === "cruiser" && !hasTech(state, player, "cruiser_keel")) return "Needs Cruiser Keel.";
  return null;
}

export function queueLabel(item: QueueItem): string {
  if (item.kind === "building") {
    return item.building === "lab" ? "Lab" : item.building[0]!.toUpperCase() + item.building.slice(1);
  }
  if (item.ship === "colony_ship") return "Colony ship";
  return item.ship[0]!.toUpperCase() + item.ship.slice(1);
}

export function spawnShip(state: GameState, type: ShipType, owner: PlayerId, systemId: number): Ship {
  const techs = state.players[owner].techs;
  const ship: Ship = {
    id: state.nextShipId++,
    type,
    owner,
    systemId,
    hp: maxHp(type, techs),
    mp: 0,
    skipped: false,
    justBuilt: true,
  };
  state.ships.push(ship);
  return ship;
}
