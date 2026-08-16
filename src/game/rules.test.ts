import { describe, expect, it } from "vitest";
import { applyDamage, resolveVolleys } from "./combat";
import { MAP_SEED } from "./constants";
import { createGame } from "./create";
import { mapStats } from "./map";
import { colonyYields, empireYields } from "./rules";

describe("galaxy", () => {
  it("locks a legal 30-system disk", () => {
    const state = createGame(MAP_SEED);
    const stats = mapStats(state.galaxy);
    expect(state.galaxy.systems).toHaveLength(30);
    expect(stats.colonizable).toBe(16);
    expect(stats.degree).toBeGreaterThanOrEqual(2.6);
    expect(stats.degree).toBeLessThanOrEqual(3.0);
    expect(Math.min(...stats.homeHops)).toBeGreaterThanOrEqual(4);
    expect(state.galaxy.systems.filter((s) => s.bias.kind === "solar")).toHaveLength(5);
    expect(state.galaxy.systems.filter((s) => s.bias.kind === "mineral")).toHaveLength(5);
    expect(state.galaxy.systems.filter((s) => s.bias.kind === "academic")).toHaveLength(3);
  });
});

describe("turn 1 Helion", () => {
  it("starts at energy 11 after beginTurn", () => {
    const state = createGame(MAP_SEED);
    expect(state.turn).toBe(1);
    expect(state.active).toBe(0);
    expect(state.players[0].energyStock).toBe(11);
    expect(state.players[0].brownout).toBe(false);
    const home = state.galaxy.systems[state.galaxy.homes[0]]!;
    expect(colonyYields(state, home)).toEqual({ energy: 4, minerals: 4, research: 2 });
    expect(empireYields(state, 0).upkeep).toBe(1);
    const ships = state.ships.filter((s) => s.owner === 0);
    expect(ships).toHaveLength(2);
    expect(ships.find((s) => s.type === "scout")?.mp).toBe(4);
    expect(ships.find((s) => s.type === "colony_ship")?.mp).toBe(2);
    expect(state.players[0].researchProgress).toBe(2);
  });
});

describe("combat", () => {
  it("applies damage weakest-first by hp, atk, id", () => {
    const live = applyDamage(
      [
        { id: 2, type: "frigate", owner: 1, hp: 3, atk: 3, baseAtk: 3 },
        { id: 1, type: "scout", owner: 1, hp: 1, atk: 1, baseAtk: 1 },
      ],
      1,
    );
    expect(live.map((s) => s.id)).toEqual([2]);
  });

  it("resolves simultaneous volleys without rng", () => {
    const r = resolveVolleys(
      [{ id: 1, type: "frigate", owner: 0, hp: 3, atk: 3, baseAtk: 3 }],
      [{ id: 2, type: "scout", owner: 1, hp: 1, atk: 1, baseAtk: 1 }],
    );
    expect(r.ours).toHaveLength(1);
    expect(r.ours[0]?.hp).toBe(2);
    expect(r.theirs).toHaveLength(0);
  });
});
