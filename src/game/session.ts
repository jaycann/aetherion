import { runAi } from "./ai";
import { forecastCombat } from "./combat";
import { createGame } from "./create";
import { firstHostile, reachable } from "./path";
import { shipsAt } from "./rules";
import {
  beginTurn,
  canFound,
  commitMove,
  foundColony,
  nextDecision,
  rebuildDecisions,
  setQueue,
  setResearch,
  skipShip,
} from "./turn";
import type {
  CombatForecast,
  Decision,
  GameState,
  MovePreview,
  QueueItem,
  TechId,
} from "./types";

export type InspectorMode = "system" | "research";

export interface SessionUI {
  selectedSystem: number | null;
  selectedShip: number | null;
  preview: MovePreview | null;
  combat: CombatForecast | null;
  veil: string | null;
  inspector: InspectorMode;
  focusToken: number;
}

export class Session {
  state: GameState;
  ui: SessionUI;
  rev = 0;
  private listeners = new Set<() => void>();
  private ending = false;

  constructor(seed?: number) {
    this.state = createGame(seed);
    const home = this.state.galaxy.homes[0];
    this.ui = {
      selectedSystem: home,
      selectedShip: null,
      preview: null,
      combat: null,
      veil: null,
      inspector: "system",
      focusToken: 1,
    };
    const first = nextDecision(this.state);
    this.applyDecision(first);
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };

  getRev = () => this.rev;

  private notify() {
    this.rev += 1;
    for (const fn of this.listeners) fn();
  }

  private applyDecision(d: Decision | null) {
    if (!d) {
      if (this.ui.selectedSystem === null) this.ui.selectedSystem = this.state.galaxy.homes[0];
      return;
    }
    if (d.kind === "colony") {
      this.ui.selectedSystem = d.systemId;
      this.ui.selectedShip = null;
      this.ui.inspector = "system";
    } else if (d.kind === "ship") {
      const ship = this.state.ships.find((s) => s.id === d.shipId);
      this.ui.selectedShip = d.shipId;
      this.ui.selectedSystem = ship?.systemId ?? this.ui.selectedSystem;
      this.ui.inspector = "system";
    } else {
      this.ui.inspector = "research";
    }
    this.ui.focusToken += 1;
  }

  selectSystem(id: number | null) {
    this.ui.selectedSystem = id;
    this.ui.inspector = "system";
    if (id !== null) {
      const ships = shipsAt(this.state, id, 0);
      if (!ships.some((s) => s.id === this.ui.selectedShip)) {
        this.ui.selectedShip = ships[0]?.id ?? null;
      }
    }
    this.clearPreview();
    this.notify();
  }

  selectShip(id: number | null) {
    this.ui.selectedShip = id;
    const ship = this.state.ships.find((s) => s.id === id);
    if (ship) this.ui.selectedSystem = ship.systemId;
    this.ui.inspector = "system";
    this.clearPreview();
    this.notify();
  }

  openResearch() {
    this.ui.inspector = "research";
    this.notify();
  }

  private clearPreview() {
    this.ui.preview = null;
    this.ui.combat = null;
  }

  reachableForSelected(): Map<number, number[]> {
    const ship = this.state.ships.find((s) => s.id === this.ui.selectedShip);
    if (!ship || ship.owner !== 0) return new Map();
    return reachable(this.state, 0, ship.systemId, ship.mp);
  }

  previewMove(destId: number) {
    const ship = this.state.ships.find((s) => s.id === this.ui.selectedShip);
    if (!ship || ship.owner !== 0 || this.state.active !== 0 || this.state.winner) return;
    const reach = reachable(this.state, 0, ship.systemId, ship.mp);
    const path = reach.get(destId);
    if (!path) return;
    const hostileHop = firstHostile(this.state, 0, path);
    const usePath = hostileHop !== null ? path.slice(0, path.indexOf(hostileHop) + 1) : path;
    const dest = usePath[usePath.length - 1]!;
    const enemyShips = shipsAt(this.state, dest).some((s) => s.owner !== 0);
    this.ui.preview = { shipId: ship.id, path: usePath, destId: dest, hostile: enemyShips };
    this.ui.selectedSystem = dest;
    this.ui.combat = enemyShips ? forecastCombat(this.state, 0, dest, [ship]) : null;
    this.notify();
  }

  confirmPreview() {
    const preview = this.ui.preview;
    if (!preview || this.state.active !== 0 || this.state.winner) return;
    const ok = commitMove(this.state, preview.shipId, preview.path);
    if (ok) {
      const ship = this.state.ships.find((s) => s.id === preview.shipId);
      this.ui.selectedSystem = ship?.systemId ?? preview.destId;
      this.ui.selectedShip = ship?.id ?? null;
    }
    this.clearPreview();
    this.notify();
  }

  cancelPreview() {
    this.clearPreview();
    this.notify();
  }

  found() {
    if (this.ui.selectedShip === null) return;
    foundColony(this.state, this.ui.selectedShip);
    this.ui.selectedShip = null;
    this.notify();
  }

  canFoundSelected(): boolean {
    const ship = this.state.ships.find((s) => s.id === this.ui.selectedShip);
    return !!ship && canFound(this.state, ship);
  }

  queue(item: QueueItem | null) {
    if (this.ui.selectedSystem === null) return;
    setQueue(this.state, this.ui.selectedSystem, item);
    this.notify();
  }

  research(tech: TechId | null) {
    setResearch(this.state, tech);
    this.notify();
  }

  skip() {
    if (this.ui.selectedShip === null) return;
    skipShip(this.state, this.ui.selectedShip);
    this.notify();
  }

  nextDecision() {
    rebuildDecisions(this.state);
    const d = nextDecision(this.state);
    this.applyDecision(d);
    if (d?.kind === "colony") {
      this.ui.selectedSystem = d.systemId;
      this.ui.selectedShip = null;
      this.ui.inspector = "system";
    }
    if (this.ui.selectedSystem === null) this.ui.selectedSystem = this.state.galaxy.homes[0];
    this.clearPreview();
    this.notify();
  }

  goHome() {
    this.ui.selectedSystem = this.state.galaxy.homes[0];
    this.ui.selectedShip = null;
    this.ui.inspector = "system";
    this.ui.focusToken += 1;
    this.clearPreview();
    this.notify();
  }

  async endTurn(opts?: { instant?: boolean }) {
    if (this.ending || this.state.winner || this.state.active !== 0) return;
    this.ending = true;
    this.clearPreview();
    const pause = opts?.instant ? async () => undefined : wait;
    this.ui.veil = "Vesper Reach is acting.";
    this.notify();
    await pause(520);
    if (!this.state.winner) {
      beginTurn(this.state, 1);
      runAi(this.state, 1);
    }
    this.ui.veil = "Aurel Compact is acting.";
    this.notify();
    await pause(520);
    if (!this.state.winner) {
      beginTurn(this.state, 2);
      runAi(this.state, 2);
    }
    this.ui.veil = null;
    if (!this.state.winner) {
      this.state.turn += 1;
      beginTurn(this.state, 0);
      const first = nextDecision(this.state);
      this.applyDecision(first);
    }
    this.ending = false;
    this.notify();
  }
}

function wait(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}
