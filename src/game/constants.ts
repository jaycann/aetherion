import type { Bias, Building, PlayerId, ShipType, TechId } from "./types";

export const PLAYER_COUNT = 3;
export const HUMAN: PlayerId = 0;
export const VESPER: PlayerId = 1;
export const AUREL: PlayerId = 2;

export const FACTIONS = [
  { id: 0 as const, name: "Helion Concord", short: "Helion", color: "#C9A46A" },
  { id: 1 as const, name: "Vesper Reach", short: "Vesper", color: "#B85A5A" },
  { id: 2 as const, name: "Aurel Compact", short: "Aurel", color: "#4A8B7A" },
] as const;

export const SYSTEM_COUNT = 30;
export const COLONIZABLE_COUNT = 16;
export const WAYPOINT_COUNT = 14;
export const DOMINION_COLONIES = 7;
export const SCORE_TURN = 40;
export const START_ENERGY = 8;
export const BUILDING_COST = 16;
export const BUILDINGS: Building[] = ["outpost", "shipyard", "lab"];

export const BIAS_HOME: Bias = { kind: "home", E: 0, M: 0, R: 0 };
export const BIAS_SOLAR: Bias = { kind: "solar", E: 2, M: 0, R: 0 };
export const BIAS_MINERAL: Bias = { kind: "mineral", E: 0, M: 2, R: 0 };
export const BIAS_ACADEMIC: Bias = { kind: "academic", E: 0, M: 0, R: 2 };

export const SHIP_BASE: Record<
  ShipType,
  { cost: number; mp: number; atk: number; hp: number; upkeep: number; canCapture: boolean }
> = {
  scout: { cost: 12, mp: 4, atk: 1, hp: 1, upkeep: 0, canCapture: false },
  colony_ship: { cost: 24, mp: 2, atk: 0, hp: 2, upkeep: 1, canCapture: false },
  frigate: { cost: 20, mp: 3, atk: 3, hp: 3, upkeep: 1, canCapture: true },
  cruiser: { cost: 36, mp: 3, atk: 6, hp: 6, upkeep: 2, canCapture: true },
};

export const TECHS: Record<
  TechId,
  { id: TechId; name: string; cost: number; requires: TechId[]; mark: string }
> = {
  fusion_grid: { id: "fusion_grid", name: "Fusion Grid", cost: 8, requires: [], mark: "fusion_grid" },
  deep_mining: { id: "deep_mining", name: "Deep Mining", cost: 8, requires: [], mark: "deep_mining" },
  computers: { id: "computers", name: "Computers", cost: 8, requires: [], mark: "computers" },
  directed_beams: {
    id: "directed_beams",
    name: "Directed Beams",
    cost: 8,
    requires: [],
    mark: "directed_beams",
  },
  survey_net: {
    id: "survey_net",
    name: "Survey Net",
    cost: 16,
    requires: ["fusion_grid"],
    mark: "survey_net",
  },
  colony_charters: {
    id: "colony_charters",
    name: "Colony Charters",
    cost: 16,
    requires: ["deep_mining"],
    mark: "colony_charters",
  },
  long_yard: {
    id: "long_yard",
    name: "Long Yard",
    cost: 16,
    requires: ["deep_mining"],
    mark: "long_yard",
  },
  shield_geometry: {
    id: "shield_geometry",
    name: "Shield Geometry",
    cost: 16,
    requires: ["directed_beams"],
    mark: "shield_geometry",
  },
  cruiser_keel: {
    id: "cruiser_keel",
    name: "Cruiser Keel",
    cost: 16,
    requires: ["directed_beams"],
    mark: "cruiser_keel",
  },
  stellar_concord: {
    id: "stellar_concord",
    name: "Stellar Concord",
    cost: 36,
    requires: ["colony_charters", "shield_geometry"],
    mark: "stellar_concord",
  },
};

export const TECH_ORDER: TechId[] = [
  "fusion_grid",
  "deep_mining",
  "computers",
  "directed_beams",
  "survey_net",
  "colony_charters",
  "long_yard",
  "shield_geometry",
  "cruiser_keel",
  "stellar_concord",
];

export const STAR_NAMES = [
  "Lyra",
  "Kael",
  "Nimbus",
  "Vela",
  "Prax",
  "Solace",
  "Mire",
  "Quill",
  "Ashen",
  "Icarus",
  "Thorn",
  "Cinder",
  "Wisp",
  "Harrow",
  "Sable",
  "Nock",
  "Rook",
  "Pell",
  "Dusk",
  "Meridian",
  "Calyx",
  "Bramble",
  "Hollow",
  "Skein",
  "Umbra",
  "Fenn",
  "Oriel",
];

export const HOME_NAMES = ["Helion", "Vesper", "Aurel"] as const;

export const AI_TARGET: Record<1 | 2, number> = {
  1: 3,
  2: 5,
};

export const MAP_SEED = 21407;
