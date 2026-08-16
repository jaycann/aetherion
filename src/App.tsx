import { useEffect, useRef, useState } from "react";
import type { Session } from "./game/session";
import { Galaxy2D } from "./render/Galaxy2D";
import { GalaxyView } from "./render/GalaxyView";
import { CombatCard, EventLine, Help, TurnVeil, VictoryVeil } from "./ui/Overlays";
import { Inspector } from "./ui/Inspector";
import { Skyline } from "./ui/Skyline";
import { useSession } from "./ui/useSession";

export function App({ session }: { session: Session }) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<{ dispose: () => void; project: (id: number) => { x: number; y: number } | null } | null>(
    null,
  );
  const { ui, rev } = useSession(session);
  const [cardPos, setCardPos] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!host.current) return;
    let v: GalaxyView | Galaxy2D;
    try {
      v = new GalaxyView(host.current, session);
    } catch {
      v = new Galaxy2D(host.current, session);
    }
    view.current = v;
    return () => {
      v.dispose();
      view.current = null;
    };
  }, [session]);

  useEffect(() => {
    const dest = ui.preview?.destId;
    if (dest === undefined || !view.current) {
      setCardPos(null);
      return;
    }
    setCardPos(view.current.project(dest));
  }, [ui.preview, rev]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === " " || e.key === "Home") {
        e.preventDefault();
        session.goHome();
        return;
      }
      if (e.key === "n" || e.key === "N") {
        session.nextDecision();
        return;
      }
      if (e.key === "s" || e.key === "S") {
        session.skip();
        return;
      }
      if (e.key === "Enter" && e.shiftKey) {
        e.preventDefault();
        void session.endTurn();
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        if (session.ui.preview) session.confirmPreview();
        return;
      }
      if (e.key === "Escape") session.cancelPreview();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [session]);

  return (
    <>
      <div className="galaxy-host" ref={host} />
      <Skyline session={session} />
      <Inspector session={session} />
      <EventLine session={session} />
      <Help />
      <CombatCard session={session} pos={cardPos} />
      <TurnVeil session={session} />
      <VictoryVeil session={session} />
    </>
  );
}
