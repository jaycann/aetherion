import { useEffect } from "react";
import { BUILDINGS, FACTIONS, TECHS, TECH_ORDER } from "../game/constants";
import {
  buildBlockedReason,
  colonyYields,
  legalTechs,
  maxMp,
  queueCost,
  queueLabel,
  shipCost,
  shipsAt,
} from "../game/rules";
import type { Session } from "../game/session";
import type { BiasKind, QueueItem, ShipType, System } from "../game/types";
import { Mark } from "./Mark";
import { useSession } from "./useSession";

const SHIPS: ShipType[] = ["scout", "colony_ship", "frigate", "cruiser"];

export function Inspector({ session }: { session: Session }) {
  const { state, ui } = useSession(session);
  useEffect(() => {
    if (ui.inspector !== "system") return;
    document.getElementById("build-yard")?.scrollIntoView({ block: "nearest" });
  }, [ui.focusToken, ui.inspector, ui.selectedSystem]);

  if (ui.inspector === "research") return <ResearchPane session={session} />;
  const sys = resolveSystem(session);
  if (!sys) {
    return (
      <aside className="inspector">
        <p className="waypoint">Select a star.</p>
      </aside>
    );
  }
  const owned = sys.owner === 0;
  const y = colonyYields(state, sys);
  const ships = shipsAt(state, sys.id);
  const techs = state.players[0].techs;
  const scoutItem: QueueItem = { kind: "ship", ship: "scout" };
  const emptyYard = owned && sys.queue === null;
  return (
    <aside className="inspector">
      <div className="row">
        <h2>{sys.name}</h2>
        {sys.colonizable && sys.bias.kind !== "home" ? (
          <Mark id={sys.bias.kind as BiasKind} size={16} label={sys.bias.kind} />
        ) : null}
      </div>
      <div className="owner" style={{ color: sys.owner !== null ? FACTIONS[sys.owner].color : "var(--muted)" }}>
        {sys.owner !== null ? FACTIONS[sys.owner].name : sys.colonizable ? "Unclaimed" : "Waypoint"}
      </div>
      {sys.colonizable ? (
        <div className="yields">
          <span>
            E <strong>{y.energy}</strong>
          </span>
          {owned ? (
            <span>
              M <strong>{y.minerals}</strong>
            </span>
          ) : null}
          <span>
            R <strong>{y.research}</strong>
          </span>
        </div>
      ) : (
        <p className="waypoint">A dark transit. No charter will hold here.</p>
      )}

      {owned ? (
        <>
          <h3>Colony</h3>
          <div className="row">
            {BUILDINGS.map((b) =>
              sys.buildings[b] ? (
                <span key={b} className="kicker">
                  {b}
                </span>
              ) : null,
            )}
            {!sys.buildings.outpost && !sys.buildings.shipyard && !sys.buildings.lab ? (
              <span className="kicker">no buildings</span>
            ) : null}
          </div>
          <div className="queue" id="build-yard">
            {sys.queue ? (
              <>
                <strong>
                  {queueLabel(sys.queue)} {sys.queueProgress}/{queueCost(sys.queue, techs)}
                </strong>
                <span className="kicker">Minerals arrive at End Turn. +{y.minerals} at this yard.</span>
              </>
            ) : (
              <span className="kicker">The yard is empty.</span>
            )}
          </div>
          <h3>Build</h3>
          {emptyYard ? (
            <button
              className="gold verb primary-build"
              type="button"
              onClick={() => session.queue(scoutItem)}
            >
              <Mark id="scout" size={16} /> Build a scout
            </button>
          ) : null}
          <div className="choices">
            {BUILDINGS.map((b) => {
              const item: QueueItem = { kind: "building", building: b };
              return (
                <BuildChip
                  key={b}
                  label={`${queueLabel(item)} · 16`}
                  disabledReason={buildBlockedReason(state, 0, item, sys)}
                  onClick={() => session.queue(item)}
                />
              );
            })}
            {SHIPS.map((ship) => {
              const item: QueueItem = { kind: "ship", ship };
              return (
                <BuildChip
                  key={ship}
                  label={`${queueLabel(item)} · ${shipCost(ship, techs)}`}
                  mark={ship}
                  disabledReason={buildBlockedReason(state, 0, item, sys)}
                  onClick={() => session.queue(item)}
                />
              );
            })}
            {sys.queue ? (
              <button type="button" className="quiet" onClick={() => session.queue(null)}>
                Clear queue
              </button>
            ) : null}
          </div>
        </>
      ) : null}

      <h3>Ships</h3>
      {ships.length === 0 ? <p className="waypoint">None on station.</p> : null}
      {ships.map((ship) => (
        <button
          key={ship.id}
          type="button"
          className={ui.selectedShip === ship.id ? "ship-line active" : "ship-line"}
          onClick={() => session.selectShip(ship.id)}
        >
          <Mark id={ship.type} size={16} tint={FACTIONS[ship.owner].color} />
          <span>
            {ship.type.replace("_", " ")} · {FACTIONS[ship.owner].short}
          </span>
          <span className="kicker">
            MP {ship.mp}/{maxMp(ship.type, state.players[ship.owner].techs)} · HP {ship.hp}
          </span>
        </button>
      ))}

      {ui.selectedShip !== null && ships.some((s) => s.id === ui.selectedShip && s.owner === 0) ? (
        <div className="choices" style={{ marginTop: "0.7rem" }}>
          <span className="kicker">Click a lit star to preview Move. Enter confirms.</span>
          {session.canFoundSelected() ? (
            <button className="gold" type="button" onClick={() => session.found()}>
              Found
            </button>
          ) : null}
          <button type="button" onClick={() => session.skip()}>
            Skip this ship
          </button>
        </div>
      ) : null}
    </aside>
  );
}

function BuildChip({
  label,
  mark,
  disabledReason,
  onClick,
}: {
  label: string;
  mark?: ShipType;
  disabledReason: string | null;
  onClick: () => void;
}) {
  const blocked = disabledReason !== null;
  return (
    <span className="tip" title={blocked ? disabledReason : undefined}>
      <button type="button" className="verb" disabled={blocked} onClick={onClick}>
        {mark ? <Mark id={mark} size={16} /> : null}
        {label}
      </button>
    </span>
  );
}

function resolveSystem(session: Session): System | undefined {
  const { state, ui } = session;
  if (ui.selectedSystem !== null) {
    const selected = state.galaxy.systems[ui.selectedSystem];
    if (selected) return selected;
  }
  const idle = state.decisions.find((d) => d.kind === "colony");
  if (idle && idle.kind === "colony") return state.galaxy.systems[idle.systemId];
  return state.galaxy.systems[state.galaxy.homes[0]];
}

function ResearchPane({ session }: { session: Session }) {
  const { state } = useSession(session);
  const legal = legalTechs(state, 0);
  const p = state.players[0];
  return (
    <aside className="inspector">
      <h2>Research</h2>
      <p className="waypoint">
        Bank {p.researchProgress}
        {p.researching ? ` into ${TECHS[p.researching].name}` : ". Choose a legal art."}
      </p>
      {TECH_ORDER.map((id) => {
        const tech = TECHS[id];
        const done = p.techs.includes(id);
        const open = legal.includes(id);
        const why = done ? "Already complete." : open ? undefined : `Needs ${tech.requires.map((r) => TECHS[r].name).join(" and ")}.`;
        return (
          <span key={id} className="tip" title={why}>
            <button
              type="button"
              className={p.researching === id ? "tech-line active" : "tech-line"}
              disabled={done || !open}
              onClick={() => session.research(id)}
            >
              <Mark id={id} size={24} />
              <span>
                {tech.name}
                <br />
                <span className="kicker">{done ? "complete" : open ? `${tech.cost}` : why}</span>
              </span>
            </button>
          </span>
        );
      })}
    </aside>
  );
}
