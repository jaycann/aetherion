import { FACTIONS } from "../game/constants";
import type { Session } from "../game/session";
import { Mark } from "./Mark";
import { useSession } from "./useSession";

export function EventLine({ session }: { session: Session }) {
  const { state } = useSession(session);
  const ev = state.events[0];
  if (!ev) return null;
  return <div className="event">{ev.text}</div>;
}

export function Help() {
  return <div className="help">Space home · N next · Enter confirm · S skip · Shift+Enter end</div>;
}

export function TurnVeil({ session }: { session: Session }) {
  const { ui } = useSession(session);
  if (!ui.veil) return null;
  const aurel = ui.veil.startsWith("Aurel");
  return (
    <div className="veil">
      <p className="row">
        {aurel ? <Mark id="aurel" size={28} /> : null}
        {ui.veil}
      </p>
    </div>
  );
}

export function VictoryVeil({ session }: { session: Session }) {
  const { state } = useSession(session);
  if (!state.winner) return null;
  const w = state.winner;
  const title =
    w.kind === "dominion"
      ? "Seven systems. The cluster is ours."
      : w.kind === "science"
        ? "Stellar Concord."
        : "The disk is scored.";
  return (
    <div className="victory">
      <article>
        <h2>{title}</h2>
        <p>{FACTIONS[w.player].name}</p>
        {w.scores ? <p className="kicker">{w.scores.join(" · ")}</p> : null}
      </article>
    </div>
  );
}

export function CombatCard({
  session,
  pos,
}: {
  session: Session;
  pos: { x: number; y: number } | null;
}) {
  const { ui } = useSession(session);
  if (!ui.combat || !ui.preview || !pos) return null;
  const c = ui.combat;
  const our = summarize(c.ourSurvivors.map((s) => s.type));
  const their = summarize(c.theirSurvivors.map((s) => s.type));
  return (
    <div className="combat-card" style={{ left: pos.x, top: pos.y }}>
      <h4>Engage</h4>
      <dl>
        <dt>Our power</dt>
        <dd>{c.ourPower}</dd>
        <dt>Their power</dt>
        <dd>{c.theirPower}</dd>
        <dt>We keep</dt>
        <dd>{our}</dd>
        <dt>They keep</dt>
        <dd>{their}</dd>
      </dl>
      {c.capture ? <p className="kicker">Colony would fall.</p> : null}
      <div className="row">
        <button type="button" className="quiet" onClick={() => session.cancelPreview()}>
          Cancel
        </button>
        <button type="button" className="gold" onClick={() => session.confirmPreview()}>
          Confirm
        </button>
      </div>
    </div>
  );
}

function summarize(types: string[]) {
  if (types.length === 0) return "none";
  const counts = new Map<string, number>();
  for (const t of types) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts.entries()].map(([t, n]) => `${n} ${t.replace("_", " ")}`).join(", ");
}
