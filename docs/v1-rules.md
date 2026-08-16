# Aetherion v1 lock

Turn-based space 4X. Three polities. Three vitals. Ten techs.

## Players

- 0 Helion Concord — human — `#C9A46A`
- 1 Vesper Reach — AI contest — `#B85A5A`
- 2 Aurel Compact — AI expand — `#4A8B7A`

## Vitals

Energy is empire stock and pays fleet upkeep. Minerals are local to a colony queue. Research is empire tech. Skyline shows Energy + Research only.

## Map

30 systems, 16 colonizable / 14 waypoints, average degree 2.6–3.0, seeded disk. Three homes at graph distance ≥ 4. Biases: 3 balanced homes, 5 solar +2E, 5 mineral +2M, 3 academic +2R. Fog: known if owned, occupied, or adjacent. Unknown systems are absent.

## Start

Each player: home colony, no buildings, 1 scout + 1 colony ship (0 MP until first `beginTurn`), energy 8, research 0. Turn 1 Helion energy is 11 (8+4−1).

## Loop

Helion → Vesper → Aurel. `beginTurn` ticks minerals, research, energy/brownout, refreshes MP, rebuilds the decision queue, then checks victory. Next Decision: idle colony → ship with MP → research if none selected. Skip drops a ship from the queue; MP stays. Shift+Enter ends the turn anyway.

## Combat

Deterministic simultaneous volleys. `effectiveAtk = base + (directed_beams and baseAtk≥1 ? 1 : 0)`. Damage weakest-first by HP, Atk, id. Confirm before entering a hostile star. Capture needs a surviving `canCapture` ship and 0 defending ships.
