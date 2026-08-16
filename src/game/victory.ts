import { DOMINION_COLONIES, SCORE_TURN } from "./constants";
import { coloniesOf, hasTech } from "./rules";
import type { GameState, PlayerId, Victory } from "./types";

export function colonyCount(state: GameState, player: PlayerId): number {
  return coloniesOf(state, player).length;
}

export function scoreOf(state: GameState, player: PlayerId): number {
  const colonies = colonyCount(state, player);
  const ships = state.ships.filter((s) => s.owner === player);
  const cruisers = ships.filter((s) => s.type === "cruiser").length;
  const techs = state.players[player].techs.length;
  return 20 * colonies + 3 * ships.length + 5 * techs + 6 * cruisers + state.players[player].energyStock;
}

export function checkVictory(state: GameState): Victory | null {
  if (state.winner) return state.winner;
  for (const p of [0, 1, 2] as const) {
    if (hasTech(state, p, "stellar_concord")) return { kind: "science", player: p };
  }
  for (const p of [0, 1, 2] as const) {
    if (colonyCount(state, p) >= DOMINION_COLONIES) return { kind: "dominion", player: p };
  }
  if (state.turn > SCORE_TURN) {
    const scores: [number, number, number] = [scoreOf(state, 0), scoreOf(state, 1), scoreOf(state, 2)];
    let player: PlayerId = 0;
    let best = scores[0];
    for (const p of [1, 2] as const) {
      if (scores[p] > best) {
        best = scores[p];
        player = p;
      }
    }
    const tied = scores.filter((s) => s === best).length > 1;
    return { kind: "score", player: tied ? 0 : player, scores };
  }
  return null;
}

export function applyVictory(state: GameState) {
  state.winner = checkVictory(state);
}
