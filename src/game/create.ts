import { FACTIONS, START_ENERGY } from "./constants";
import { generateGalaxy } from "./map";
import { spawnShip } from "./rules";
import { beginTurn, pushEvent } from "./turn";
import type { GameState, PlayerState } from "./types";

function player(id: 0 | 1 | 2): PlayerState {
  return {
    id,
    energyStock: START_ENERGY,
    brownout: false,
    researching: null,
    researchProgress: 0,
    techs: [],
  };
}

export function createGame(seed?: number): GameState {
  const galaxy = generateGalaxy(seed);
  const state: GameState = {
    galaxy,
    turn: 1,
    active: 0,
    players: [player(0), player(1), player(2)],
    ships: [],
    nextShipId: 1,
    nextEventId: 1,
    decisions: [],
    winner: null,
    events: [],
  };

  for (const p of FACTIONS) {
    const home = galaxy.homes[p.id]!;
    spawnShip(state, "scout", p.id, home);
    spawnShip(state, "colony_ship", p.id, home);
  }
  for (const ship of state.ships) ship.justBuilt = false;

  pushEvent(state, "Three polities wake on a dark disk.");
  beginTurn(state, 0);
  return state;
}
