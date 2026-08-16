import { describe, expect, it } from "vitest";
import { MAP_SEED } from "./constants";
import { Session } from "./session";

describe("first-playable loop", () => {
  it("selects, moves, and ends a turn", async () => {
    const session = new Session(MAP_SEED);
    expect(session.state.players[0].energyStock).toBe(11);
    expect(session.state.decisions[0]?.kind).toBe("colony");

    const home = session.state.galaxy.homes[0];
    expect(session.ui.selectedSystem).toBe(home);
    expect(session.ui.inspector).toBe("system");
    session.nextDecision();
    expect(session.ui.selectedSystem).toBe(home);
    expect(session.ui.inspector).toBe("system");
    session.queue({ kind: "ship", ship: "scout" });
    expect(session.state.galaxy.systems[home]!.queue).toEqual({ kind: "ship", ship: "scout" });
    session.queue(null);
    session.selectSystem(home);
    session.queue({ kind: "building", building: "outpost" });
    expect(session.state.galaxy.systems[home]!.queue).toEqual({
      kind: "building",
      building: "outpost",
    });

    const scout = session.state.ships.find((s) => s.owner === 0 && s.type === "scout");
    expect(scout).toBeTruthy();
    session.selectShip(scout!.id);
    const dest = [...session.reachableForSelected().keys()][0];
    expect(dest).toBeDefined();
    session.previewMove(dest!);
    expect(session.ui.preview?.destId).toBe(dest);
    session.confirmPreview();
    expect(session.state.ships.find((s) => s.id === scout!.id)?.systemId).toBe(dest);
    expect(session.state.events[0]?.text.length).toBeGreaterThan(0);

    await session.endTurn({ instant: true });
    expect(session.state.turn).toBe(2);
    expect(session.state.active).toBe(0);
    expect(session.state.winner).toBeNull();
    expect(session.state.galaxy.systems[home]!.queueProgress).toBe(4);
  });
});
