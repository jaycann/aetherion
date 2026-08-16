export type PlayerId = 0 | 1 | 2;
export type ShipType = "scout" | "colony_ship" | "frigate" | "cruiser";
export type Building = "outpost" | "shipyard" | "lab";
export type BiasKind = "home" | "solar" | "mineral" | "academic";
export type TechId =
  | "fusion_grid"
  | "deep_mining"
  | "computers"
  | "directed_beams"
  | "survey_net"
  | "colony_charters"
  | "long_yard"
  | "shield_geometry"
  | "cruiser_keel"
  | "stellar_concord";

export type QueueItem =
  | { kind: "building"; building: Building }
  | { kind: "ship"; ship: ShipType };

export interface Bias {
  kind: BiasKind;
  E: number;
  M: number;
  R: number;
}

export interface System {
  id: number;
  name: string;
  x: number;
  y: number;
  z: number;
  colonizable: boolean;
  bias: Bias;
  owner: PlayerId | null;
  buildings: Record<Building, boolean>;
  queue: QueueItem | null;
  queueProgress: number;
  overflow: number;
}

export interface Ship {
  id: number;
  type: ShipType;
  owner: PlayerId;
  systemId: number;
  hp: number;
  mp: number;
  skipped: boolean;
  justBuilt: boolean;
}

export interface PlayerState {
  id: PlayerId;
  energyStock: number;
  brownout: boolean;
  researching: TechId | null;
  researchProgress: number;
  techs: TechId[];
}

export type Decision =
  | { kind: "colony"; systemId: number }
  | { kind: "ship"; shipId: number }
  | { kind: "research" };

export type VictoryKind = "dominion" | "science" | "score";

export interface Victory {
  kind: VictoryKind;
  player: PlayerId;
  scores?: [number, number, number];
}

export interface GameEvent {
  id: number;
  text: string;
}

export interface Galaxy {
  seed: number;
  systems: System[];
  edges: [number, number][];
  neighbors: number[][];
  homes: [number, number, number];
}

export interface GameState {
  galaxy: Galaxy;
  turn: number;
  active: PlayerId;
  players: [PlayerState, PlayerState, PlayerState];
  ships: Ship[];
  nextShipId: number;
  nextEventId: number;
  decisions: Decision[];
  winner: Victory | null;
  events: GameEvent[];
}

export interface MovePreview {
  shipId: number;
  path: number[];
  destId: number;
  hostile: boolean;
}

export interface CombatForecast {
  ourPower: number;
  theirPower: number;
  ourSurvivors: Ship[];
  theirSurvivors: Ship[];
  capture: boolean;
}
