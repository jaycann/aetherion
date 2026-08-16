import { FACTIONS, TECHS } from "../game/constants";
import { empireYields } from "../game/rules";
import type { Session } from "../game/session";
import { useSession } from "./useSession";

export function Skyline({ session }: { session: Session }) {
  const { state } = useSession(session);
  const p = state.players[0];
  const y = empireYields(state, 0);
  const ready = state.decisions.length === 0 && !state.winner;
  const tech = p.researching ? TECHS[p.researching] : null;
  return (
    <header className="skyline">
      <div className="wordmark">Aetherion</div>
      <div className="vital">
        <label>Energy</label>
        <b className={p.brownout ? "vital-energy is-brownout" : "vital-energy"}>{p.energyStock}</b>
      </div>
      <button className="quiet" onClick={() => session.openResearch()} type="button">
        <div className="vital">
          <label>Research</label>
          <b className="rest">
            {tech ? `${p.researchProgress}/${tech.cost}` : p.researchProgress}
          </b>
        </div>
      </button>
      <div className="vital">
        <label>{FACTIONS[0].short}</label>
        <b className="rest" style={{ color: "var(--gold)", fontSize: "1rem" }}>
          Turn {state.turn}
        </b>
      </div>
      <div className="skyline-actions">
        <span className="kicker">
          {y.net >= 0 ? `+${y.net}` : y.net} net
        </span>
        {ready ? (
          <button className="gold" type="button" onClick={() => void session.endTurn()}>
            End Turn
          </button>
        ) : (
          <>
            <button className="cyan" type="button" onClick={() => session.nextDecision()}>
              Next Decision
            </button>
            <button className="quiet" type="button" onClick={() => void session.endTurn()}>
              End turn anyway
            </button>
          </>
        )}
      </div>
    </header>
  );
}
