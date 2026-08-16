import { FACTIONS } from "../game/constants";
import { isKnown, shipsAt } from "../game/rules";
import type { Session } from "../game/session";

const VOID = "#0B0E14";
const IVORY = "#E8E2D6";
const GOLD = "#C9A46A";
const INSPECTOR = 380;

export class Galaxy2D {
  readonly host: HTMLElement;
  private session: Session;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private ro: ResizeObserver;
  private raf = 0;
  private disposed = false;
  private lastRev = -1;
  private lastFocus = -1;
  private panX = 0;
  private panZ = 0;
  private scale = 11;
  private spin = 0;

  constructor(host: HTMLElement, session: Session) {
    this.host = host;
    this.session = session;
    this.canvas = document.createElement("canvas");
    const ctx = this.canvas.getContext("2d");
    if (!ctx) throw new Error("No 2D canvas");
    this.ctx = ctx;
    host.appendChild(this.canvas);
    this.resize();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.canvas.addEventListener("pointerdown", this.onPointer);
    const home = session.state.galaxy.systems[session.state.galaxy.homes[0]]!;
    this.panX = home.x;
    this.panZ = home.z;
    this.loop();
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.canvas.removeEventListener("pointerdown", this.onPointer);
    this.host.replaceChildren();
  }

  project(systemId: number): { x: number; y: number } | null {
    const sys = this.session.state.galaxy.systems[systemId];
    if (!sys || !isKnown(this.session.state, 0, systemId)) return null;
    return this.toScreen(sys.x, sys.z);
  }

  private resize() {
    const w = this.host.clientWidth || 1;
    const h = this.host.clientHeight || 1;
    const dpr = Math.min(window.devicePixelRatio, 2);
    this.canvas.width = w * dpr;
    this.canvas.height = h * dpr;
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private toScreen(x: number, z: number) {
    const w = this.host.clientWidth;
    const h = this.host.clientHeight;
    const cx = (w - INSPECTOR) * 0.5;
    const cy = h * 0.52;
    return {
      x: cx + (x - this.panX) * this.scale,
      y: cy + (z - this.panZ) * this.scale,
    };
  }

  private hitSystem(sx: number, sy: number): number | null {
    const state = this.session.state;
    let best: number | null = null;
    let bestD = 16;
    for (const sys of state.galaxy.systems) {
      if (!isKnown(state, 0, sys.id)) continue;
      const p = this.toScreen(sys.x, sys.z);
      const d = Math.hypot(p.x - sx, p.y - sy);
      if (d < bestD) {
        bestD = d;
        best = sys.id;
      }
    }
    return best;
  }

  private onPointer = (ev: PointerEvent) => {
    const rect = this.canvas.getBoundingClientRect();
    const id = this.hitSystem(ev.clientX - rect.left, ev.clientY - rect.top);
    if (id === null) return;
    const reach = this.session.reachableForSelected();
    if (this.session.ui.selectedShip !== null && reach.has(id)) this.session.previewMove(id);
    else this.session.selectSystem(id);
  };

  private loop = () => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    if (this.lastRev !== this.session.rev || this.lastFocus !== this.session.ui.focusToken) {
      this.lastRev = this.session.rev;
      this.lastFocus = this.session.ui.focusToken;
      const sel = this.session.ui.selectedSystem;
      if (sel !== null) {
        const sys = this.session.state.galaxy.systems[sel]!;
        this.panX = sys.x;
        this.panZ = sys.z;
      }
    }
    this.spin += 0.012;
    this.draw();
  };

  private draw() {
    const w = this.host.clientWidth;
    const h = this.host.clientHeight;
    const ctx = this.ctx;
    const state = this.session.state;
    ctx.fillStyle = VOID;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = "rgba(232,226,214,0.16)";
    ctx.lineWidth = 1;
    for (const [a, b] of state.galaxy.edges) {
      const ka = isKnown(state, 0, a);
      const kb = isKnown(state, 0, b);
      if (!ka && !kb) continue;
      const pa = this.toScreen(state.galaxy.systems[a]!.x, state.galaxy.systems[a]!.z);
      const pb = this.toScreen(state.galaxy.systems[b]!.x, state.galaxy.systems[b]!.z);
      ctx.beginPath();
      if (ka && kb) {
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
      } else {
        const from = ka ? pa : pb;
        const to = ka ? pb : pa;
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(from.x + (to.x - from.x) * 0.55, from.y + (to.y - from.y) * 0.55);
      }
      ctx.stroke();
    }

    const preview = this.session.ui.preview;
    if (preview) {
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      preview.path.forEach((id, i) => {
        const p = this.toScreen(state.galaxy.systems[id]!.x, state.galaxy.systems[id]!.z);
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.stroke();
    }

    for (const sys of state.galaxy.systems) {
      if (!isKnown(state, 0, sys.id)) continue;
      const p = this.toScreen(sys.x, sys.z);
      const r = sys.colonizable ? 5.2 : 3.1;
      ctx.beginPath();
      ctx.fillStyle = sys.owner !== null ? FACTIONS[sys.owner].color : sys.colonizable ? IVORY : "#8A93A3";
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
      if (sys.colonizable && sys.bias.kind !== "home") {
        ctx.fillStyle = sys.bias.kind === "solar" ? GOLD : sys.bias.kind === "mineral" ? "#4A8B7A" : "#7EB8B4";
        ctx.beginPath();
        ctx.arc(p.x + 8, p.y - 6, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      const ships = shipsAt(state, sys.id);
      ships.forEach((ship, i) => {
        ctx.fillStyle = FACTIONS[ship.owner].color;
        ctx.fillRect(p.x - 6 + i * 5, p.y + 8, 3.5, 3.5);
      });
    }

    const sel = this.session.ui.selectedSystem;
    if (sel !== null && isKnown(state, 0, sel)) {
      const sys = state.galaxy.systems[sel]!;
      const p = this.toScreen(sys.x, sys.z);
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 11 + Math.sin(this.spin) * 0.8, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}
