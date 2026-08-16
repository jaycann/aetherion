import * as THREE from "three";
import { FACTIONS } from "../game/constants";
import { isKnown } from "../game/rules";
import type { Session } from "../game/session";
import type { System } from "../game/types";

const VOID = 0x0b0e14;
const IVORY = 0xe8e2d6;
const GOLD = 0xc9a46a;
const INSPECTOR = 380;

export class GalaxyView {
  readonly host: HTMLElement;
  private session: Session;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private stars = new Map<number, THREE.Mesh>();
  private rings = new Map<number, THREE.Mesh>();
  private pips = new Map<number, THREE.Mesh>();
  private lane: THREE.LineSegments | null = null;
  private pathLine: THREE.Line | null = null;
  private shipsGroup = new THREE.Group();
  private selectRing: THREE.Mesh;
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private ro: ResizeObserver;
  private raf = 0;
  private disposed = false;
  private focus = new THREE.Vector3();
  private camPos = new THREE.Vector3(8, 38, 56);
  private wantFocus = new THREE.Vector3();
  private wantCam = new THREE.Vector3(8, 38, 56);
  private lastFocusToken = -1;
  private lastRev = -1;

  constructor(host: HTMLElement, session: Session) {
    this.host = host;
    this.session = session;
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      failIfMajorPerformanceCaveat: false,
    });
    if (!this.renderer.getContext()) {
      this.renderer.dispose();
      throw new Error("WebGL unavailable");
    }
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setClearColor(VOID, 1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400);
    this.camera.position.copy(this.camPos);
    this.scene.fog = new THREE.FogExp2(VOID, 0.012);
    this.scene.add(new THREE.AmbientLight(0xb8c4d4, 0.55));
    const key = new THREE.DirectionalLight(0xfff2d4, 0.55);
    key.position.set(20, 40, 10);
    this.scene.add(key);

    this.selectRing = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.38, 40),
      new THREE.MeshBasicMaterial({ color: GOLD, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }),
    );
    this.selectRing.rotation.x = -Math.PI / 2;
    this.scene.add(this.selectRing);
    this.scene.add(this.shipsGroup);

    this.buildStatic();
    this.resize();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.renderer.domElement.addEventListener("pointerdown", this.onPointer);
    this.loop();
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.renderer.domElement.removeEventListener("pointerdown", this.onPointer);
    this.renderer.dispose();
    this.host.replaceChildren();
  }

  project(systemId: number): { x: number; y: number } | null {
    const sys = this.session.state.galaxy.systems[systemId];
    if (!sys || !isKnown(this.session.state, 0, systemId)) return null;
    const v = new THREE.Vector3(sys.x, sys.y, sys.z).project(this.camera);
    const w = this.host.clientWidth;
    const h = this.host.clientHeight;
    return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h };
  }

  private buildStatic() {
    const { systems } = this.session.state.galaxy;
    for (const sys of systems) {
      const geo = new THREE.SphereGeometry(sys.colonizable ? 0.62 : 0.34, 18, 14);
      const mat = new THREE.MeshStandardMaterial({
        color: IVORY,
        emissive: IVORY,
        emissiveIntensity: 0.18,
        roughness: 0.45,
        metalness: 0.15,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(sys.x, sys.y, sys.z);
      mesh.userData.systemId = sys.id;
      this.scene.add(mesh);
      this.stars.set(sys.id, mesh);

      const halo = new THREE.Mesh(
        new THREE.SphereGeometry(sys.colonizable ? 1.05 : 0.62, 12, 10),
        new THREE.MeshBasicMaterial({ color: IVORY, transparent: true, opacity: 0.07 }),
      );
      halo.position.copy(mesh.position);
      this.scene.add(halo);
      this.rings.set(sys.id, halo);

      if (sys.colonizable && sys.bias.kind !== "home") {
        const pip = new THREE.Mesh(
          pipGeo(sys.bias.kind),
          new THREE.MeshBasicMaterial({ color: pipColor(sys.bias.kind) }),
        );
        pip.position.set(sys.x + 1.05, sys.y + 0.55, sys.z);
        this.scene.add(pip);
        this.pips.set(sys.id, pip);
      }
    }

    for (const id of this.session.state.galaxy.homes) {
      const sys = this.session.state.galaxy.systems[id]!;
      const light = new THREE.PointLight(FACTIONS[sys.owner ?? 0].color, 1.4, 18, 2);
      light.position.set(sys.x, sys.y + 1.2, sys.z);
      this.scene.add(light);
    }
  }

  private rebuildLanes(known: Set<number>) {
    if (this.lane) {
      this.scene.remove(this.lane);
      this.lane.geometry.dispose();
      this.lane = null;
    }
    const pos: number[] = [];
    for (const [a, b] of this.session.state.galaxy.edges) {
      const ka = known.has(a);
      const kb = known.has(b);
      if (!ka && !kb) continue;
      const sa = this.session.state.galaxy.systems[a]!;
      const sb = this.session.state.galaxy.systems[b]!;
      if (ka && kb) {
        pos.push(sa.x, sa.y, sa.z, sb.x, sb.y, sb.z);
        continue;
      }
      const from = ka ? sa : sb;
      const to = ka ? sb : sa;
      pos.push(from.x, from.y, from.z, from.x + (to.x - from.x) * 0.55, from.y + (to.y - from.y) * 0.55, from.z + (to.z - from.z) * 0.55);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    this.lane = new THREE.LineSegments(
      geo,
      new THREE.LineBasicMaterial({ color: IVORY, transparent: true, opacity: 0.16 }),
    );
    this.scene.add(this.lane);
  }

  private sync() {
    const state = this.session.state;
    const known = new Set<number>();
    for (const sys of state.galaxy.systems) {
      if (isKnown(state, 0, sys.id)) known.add(sys.id);
    }
    this.rebuildLanes(known);

    for (const [id, mesh] of this.stars) {
      const vis = known.has(id);
      mesh.visible = vis;
      this.rings.get(id)!.visible = vis;
      const pip = this.pips.get(id);
      if (pip) pip.visible = vis;
      if (!vis) continue;
      const sys = state.galaxy.systems[id]!;
      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (sys.owner !== null) {
        const c = new THREE.Color(FACTIONS[sys.owner].color);
        mat.color.copy(c);
        mat.emissive.copy(c);
        mat.emissiveIntensity = 0.42;
      } else if (sys.colonizable) {
        mat.color.set(IVORY);
        mat.emissive.set(IVORY);
        mat.emissiveIntensity = 0.22;
      } else {
        mat.color.set(0x8a93a3);
        mat.emissive.set(0x8a93a3);
        mat.emissiveIntensity = 0.1;
      }
    }

    this.shipsGroup.clear();
    const grouped = new Map<number, typeof state.ships>();
    for (const ship of state.ships) {
      if (!known.has(ship.systemId)) continue;
      const list = grouped.get(ship.systemId) ?? [];
      list.push(ship);
      grouped.set(ship.systemId, list);
    }
    for (const [sysId, list] of grouped) {
      const sys = state.galaxy.systems[sysId]!;
      list.forEach((ship, i) => {
        const mesh = shipMesh(ship.type);
        const ang = (i / Math.max(list.length, 1)) * Math.PI * 2;
        mesh.position.set(sys.x + Math.cos(ang) * 1.35, sys.y + 0.55, sys.z + Math.sin(ang) * 1.35);
        const color = new THREE.Color(FACTIONS[ship.owner].color);
        (mesh.material as THREE.MeshStandardMaterial).emissive.copy(color);
        (mesh.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.28;
        mesh.userData.systemId = sysId;
        mesh.userData.shipId = ship.id;
        this.shipsGroup.add(mesh);
      });
    }

    if (this.pathLine) {
      this.scene.remove(this.pathLine);
      this.pathLine.geometry.dispose();
      this.pathLine = null;
    }
    const preview = this.session.ui.preview;
    if (preview) {
      const pts = preview.path.map((id) => {
        const s = state.galaxy.systems[id]!;
        return new THREE.Vector3(s.x, s.y + 0.2, s.z);
      });
      this.pathLine = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color: GOLD, transparent: true, opacity: 0.85 }),
      );
      this.scene.add(this.pathLine);
    }

    const sel = this.session.ui.selectedSystem;
    if (sel !== null && known.has(sel)) {
      const sys = state.galaxy.systems[sel]!;
      this.selectRing.visible = true;
      this.selectRing.position.set(sys.x, sys.y + 0.05, sys.z);
    } else {
      this.selectRing.visible = false;
    }

    if (this.session.ui.focusToken !== this.lastFocusToken && sel !== null) {
      this.lastFocusToken = this.session.ui.focusToken;
      this.aimAt(state.galaxy.systems[sel]!);
    }
  }

  private aimAt(sys: System) {
    this.wantFocus.set(sys.x, sys.y, sys.z);
    this.wantCam.set(sys.x + 6, 28, sys.z + 22);
  }

  private resize() {
    const w = this.host.clientWidth || 1;
    const h = this.host.clientHeight || 1;
    this.camera.aspect = w / h;
    this.camera.setViewOffset(w, h, -INSPECTOR * 0.28, 0, w, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  private onPointer = (ev: PointerEvent) => {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects([...this.stars.values()].filter((m) => m.visible), false);
    const hit = hits[0];
    if (!hit) return;
    const id = hit.object.userData.systemId as number;
    const reach = this.session.reachableForSelected();
    if (this.session.ui.selectedShip !== null && reach.has(id)) {
      this.session.previewMove(id);
    } else {
      this.session.selectSystem(id);
    }
  };

  private loop = () => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    if (this.lastRev !== this.session.rev) {
      this.lastRev = this.session.rev;
      this.sync();
    }
    this.focus.lerp(this.wantFocus, 0.06);
    this.camPos.lerp(this.wantCam, 0.05);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.focus);
    this.selectRing.rotation.z += 0.004;
    this.renderer.render(this.scene, this.camera);
  };
}

function pipColor(kind: string) {
  if (kind === "solar") return GOLD;
  if (kind === "mineral") return 0x4a8b7a;
  return 0x7eb8b4;
}

function pipGeo(kind: string) {
  if (kind === "solar") return new THREE.SphereGeometry(0.22, 10, 8);
  if (kind === "mineral") return new THREE.OctahedronGeometry(0.28);
  return new THREE.OctahedronGeometry(0.26);
}

function shipMesh(type: string) {
  const mat = new THREE.MeshStandardMaterial({
    color: IVORY,
    emissive: IVORY,
    emissiveIntensity: 0.12,
    roughness: 0.35,
    metalness: 0.2,
  });
  if (type === "colony_ship") {
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.28, 4, 8), mat);
    m.rotation.z = 0.4;
    return m;
  }
  const h = type === "cruiser" ? 0.62 : type === "frigate" ? 0.48 : 0.36;
  const m = new THREE.Mesh(new THREE.ConeGeometry(0.16, h, 5), mat);
  m.rotation.x = Math.PI / 2;
  return m;
}

