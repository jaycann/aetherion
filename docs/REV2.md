# Aetherion art — Design rev 2 pack

Lean UI set. Production files are the transparent SVGs (no `-on-void` suffix).
`-on-void` twins and `png/rev2/*-16|24|48.png` are previews / fallbacks.

Palette locked: void `#0B0E14`, ivory `#E8E2D6`, gold `#C9A46A`, crimson `#B85A5A`, teal `#4A8B7A`, scan cyan `#6BA8B8`.

## Aurel chrome
Use this in the skyline, not the painted seal.

- `svg/chrome/aurel.svg` (24)
- `svg/chrome/aurel-16.svg` (16)

Hex ring + three pips. Teal. Holds at 16px.

## Tech marks (24, ids match Rules)
`svg/tech/<id>.svg`

| id | read |
|---|---|
| fusion_grid | lattice + gold core |
| deep_mining | facet + teal pick |
| computers | three linked nodes |
| directed_beams | nested chevron |
| survey_net | ring + ticks |
| colony_charters | gold ring, ivory diamond |
| long_yard | dock brackets around a hull |
| shield_geometry | hex in hex |
| cruiser_keel | long delta + gold fins |
| stellar_concord | gold star in ring (victory) |

## Ship ticks (map, ~16–24px)
`svg/ship-ticks/<type>.svg` and `<type>-16.svg`

scout (needle) · frigate (short delta) · colony_ship (habitat capsule) · cruiser (long delta, twin shoulders)

Ivory fill. Owner tint is a CSS/Three overlay (ivory / crimson / teal), not baked in.

## Bias pips (shape, not a number)
`svg/pips/<bias>.svg` (12) and `<bias>-8.svg`

solar = gold disk · mineral = teal diamond · academic = cyan 4-point

## Brownout
Energy numeral stays a number. No glow, no icon swap.

- rest: ivory `#E8E2D6`
- brownout: `#C47A7A` (crimson whisper — `#B85A5A` lifted toward ivory)
- `svg/state/energy-numeral.svg`
- `svg/state/energy-numeral-brownout.svg`
- `svg/state/brownout.css`

## Preview
`preview/rev2-pack.png`
