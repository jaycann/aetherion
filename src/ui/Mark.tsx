import type { BiasKind, ShipType, TechId } from "../game/types";

const SHIPS = new Set(["scout", "colony_ship", "frigate", "cruiser"]);
const PIPS = new Set(["solar", "mineral", "academic"]);

function srcFor(id: string, size: number): string | undefined {
  if (id === "aurel") return size <= 16 ? "/art/chrome/aurel-16.svg" : "/art/chrome/aurel.svg";
  if (id === "home") return undefined;
  if (SHIPS.has(id)) return size <= 16 ? `/art/ship-ticks/${id}-16.svg` : `/art/ship-ticks/${id}.svg`;
  if (PIPS.has(id)) return size <= 8 ? `/art/pips/${id}-8.svg` : `/art/pips/${id}.svg`;
  return `/art/tech/${id}.svg`;
}

export function Mark({
  id,
  size = 24,
  tint,
  label,
}: {
  id: TechId | ShipType | BiasKind | "aurel";
  size?: 8 | 16 | 20 | 24 | 28;
  tint?: string;
  label?: string;
}) {
  const src = srcFor(id, size);
  if (!src) return null;
  return (
    <span className="mark" style={{ width: size, height: size }} title={label ?? id}>
      <img src={src} alt="" width={size} height={size} draggable={false} />
      {tint ? <span className="mark-tint" style={{ background: tint }} /> : null}
    </span>
  );
}
