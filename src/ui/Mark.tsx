import type { BiasKind, ShipType, TechId } from "../game/types";

const ART: Record<string, string> = {
  aurel: "/art/aurel.svg",
  fusion_grid: "/art/fusion_grid.svg",
  deep_mining: "/art/deep_mining.svg",
  computers: "/art/computers.svg",
  directed_beams: "/art/directed_beams.svg",
  survey_net: "/art/survey_net.svg",
  colony_charters: "/art/colony_charters.svg",
  long_yard: "/art/long_yard.svg",
  shield_geometry: "/art/shield_geometry.svg",
  cruiser_keel: "/art/cruiser_keel.svg",
  stellar_concord: "/art/stellar_concord.svg",
  scout: "/art/scout.svg",
  colony_ship: "/art/colony_ship.svg",
  frigate: "/art/frigate.svg",
  cruiser: "/art/cruiser.svg",
  solar: "/art/solar.svg",
  mineral: "/art/mineral.svg",
  academic: "/art/academic.svg",
};

export function Mark({
  id,
  size = 24,
  tint,
  label,
}: {
  id: TechId | ShipType | BiasKind | "aurel";
  size?: 16 | 20 | 24 | 28;
  tint?: string;
  label?: string;
}) {
  const src = ART[id];
  if (!src) return null;
  return (
    <span className="mark" style={{ width: size, height: size }} title={label ?? id}>
      <img src={src} alt="" width={size} height={size} draggable={false} />
      {tint ? <span className="mark-tint" style={{ background: tint }} /> : null}
    </span>
  );
}
