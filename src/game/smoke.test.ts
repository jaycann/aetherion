import { describe, expect, it } from "vitest";
import { MAP_SEED } from "./constants";
import { Session } from "./session";

describe("multi-turn smoke", () => {
  it("survives ten full rounds", async () => {
    const session = new Session(MAP_SEED);
    for (let i = 0; i < 10; i++) {
      const scout = session.state.ships.find((s) => s.owner === 0 && s.mp > 0 && s.type === "scout");
      if (scout) {
        session.selectShip(scout.id);
        const dest = [...session.reachableForSelected().keys()][0];
        if (dest !== undefined) {
          session.previewMove(dest);
          session.confirmPreview();
        }
      }
      const idle = session.state.galaxy.systems.find((s) => s.owner === 0 && s.queue === null);
      if (idle) session.selectSystem(idle.id);
      if (idle) session.queue({ kind: "ship", ship: "scout" });
      if (session.state.players[0].researching === null) session.research("fusion_grid");
      await session.endTurn({ instant: true });
    }
    expect(session.state.turn).toBe(11);
    expect(session.state.ships.length).toBeGreaterThan(6);
    expect(session.state.players[0].techs.includes("fusion_grid") || session.state.players[0].researchProgress > 0).toBe(
      true,
    );
  });
});
