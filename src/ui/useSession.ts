import { useSyncExternalStore } from "react";
import type { Session } from "../game/session";

export function useSession(session: Session) {
  const rev = useSyncExternalStore(session.subscribe, session.getRev, session.getRev);
  return { session, state: session.state, ui: session.ui, rev };
}
