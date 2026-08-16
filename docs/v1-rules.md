# Aetherion v1 Rules

Status: **locked, supersedes the 2026-08-16 food/industry draft.** Implement these numbers. Do not invent extra systems.
Repo: https://github.com/jaycann/aetherion
Reference: Civilization IV on a star-lane graph. Not Stellaris. Not real-time.
Slice: 30 systems, 1 human + 2 AI, 25–40 turns, polished UI.

Each resource has **one job**:
- **Energy** — empire stock. Pays fleet upkeep.
- **Minerals** — local to a colony. Pays the build queue.
- **Research** — empire stock. Pays the tech queue.

No fourth resource. No food, gold, happiness, culture, or maintenance beyond energy upkeep.

Players (Art IDs):
| Id | Name | Kind | Color |
|---:|---|---|---|
| 0 | Helion Concord | human | gold |
| 1 | Vesper Reach | AI (contest) | crimson |
| 2 | Aurel Compact | AI (expand) | teal |

Out of v1: diplomacy, trade, tactical combat, multiplayer, unique faction kits, culture borders, workers, wonders besides the science capstone.

---

## 1. Map

Undirected graph. Nodes = systems. Edges = hyperlanes (the tile grid).

- **30 systems.** Legal range 24–36; 30 is the default seed.
- Fields: `id`, `name`, `x,y,z` (keep `y` small so the galaxy reads as a disk), `links[]`, `colonizable: bool`, `bias: {energy, minerals, research}`, `owner: PlayerId | null`, `colony: Colony | null`.
- Average degree 2.6–3.0. MST, then extra edges. No isolates.
- **16 colonizable**, **14 waypoints**. Waypoints never have a colony and are never owned. Fleets may occupy them.
- 3 homes, pairwise **graph distance ≥ 4**. Player `i`’s home is home `i`.
- Seeded. Same seed → same graph.

Colonizable biases (homes are balanced):

| Count | Bias | energy | minerals | research |
|---:|---|---:|---:|---:|
| 3 homes | balanced | 0 | 0 | 0 |
| 5 | solar | +2 | 0 | 0 |
| 5 | mineral | 0 | +2 | 0 |
| 3 | academic | 0 | 0 | +2 |

Fog: a player knows a system if they own it, occupy it, or it is adjacent to either. A lane from known → unknown is visible; entering reveals the destination.

---

## 2. Turn structure

Sequential I-go-you-go. Order: Helion → Vesper → Aurel.

```
turn = 1
while winner is null:
  for p in [0, 1, 2]:
    beginTurn(p)
    if winner: break
    if p == 0: accept orders until EndTurn
    else: AI_ORDERS(p); EndTurn
  if winner: break
  turn += 1
  if turn > 40: scoreVictory()
```

### 2.1 beginTurn(p) — this exact order

1. Tick each of `p`’s colonies: apply **minerals** to the queue; complete builds (§4).
2. Tick **research** (§5).
3. Tick **energy** (§4.2). Set `brownout`.
4. Refresh MP: each living ship of `p` gets `mp = effectiveMP(ship)`, then:
   - ships spawned this beginTurn get `mp = 0`
   - if `brownout`, every ship with `upkeep > 0` gets `mp = 0`
5. Rebuild the decision queue (§2.3).
6. Check victory (§8). If set, stop.

### 2.2 Legal orders

| Action | Rules |
|---|---|
| Move ship | 1 MP per hop. §6. |
| Found colony | Colony ship in unowned, colonizable, enemy-empty system. Ship consumed. |
| Set production | One queue slot per colony. Changing item **discards progress**. Overflow applies to a new item chosen this turn. |
| Set research | One active tech. Changing target **keeps** `researchStored`. Illegal if done or prereq missing. |
| Skip ship | Removes it from this turn’s decision queue. MP stays. Next beginTurn it is un-skipped. |
| End turn | Required to pass. No timer. |

Illegal orders are rejected; no spend.

### 2.3 Decision queue (Next Decision vs End Turn)

After every successful order, rebuild. Priority, first match:

1. Colony of `p` with `queue == null` (lowest system id).
2. Ship of `p` with `mp > 0` and not skipped (lowest ship id).
3. `researching == null` and at least one legal tech.

If none: the only legal closer is **End Turn**. This is the Civ IV ceremony. The UI does not mash End Turn while a decision remains (player may still End Turn if they want; it is allowed, just not the default button).

---

## 3. Systems and colonies

A **colony is the city**. One per system. The system *is* the place (no inner-system, no planets).

- Owned iff it has a colony. `system.owner == colony.owner`.
- **Found:** colony ship + unowned + colonizable + no enemy ships → consume ship, create `{queue: null, buildings: [], overflow: 0}`, set owner.
- **Capture:** after combat, if the colony’s owner has 0 ships in the system and the other side has a living `canCapture` ship, **flip immediately**. Queue cleared. Buildings stay. Overflow 0.
- Scouts and colony ships: `canCapture = false`. Frigate and Cruiser: `true`.
- Empty enemy colony: walk a `canCapture` ship in. That move ends remaining MP.
- Cannot found on owned. Cannot abandon. Waypoints never owned.

---

## 4. Economy

### 4.1 Colony yields (computed, not stored)

```
energy   = 4 + (has Outpost  ? 2 : 0) + (owner has fusion_grid ? 1 : 0) + system.bias.energy
minerals = 4 + (has Shipyard ? 2 : 0) + (owner has deep_mining ? 1 : 0)
         + (has Shipyard and owner has long_yard ? 1 : 0)
         + system.bias.minerals
research = 2 + (has Lab ? 2 : 0) + (owner has computers ? 1 : 0) + system.bias.research
```

Home at start (balanced, no buildings, no techs): **E4 / M4 / R2**.

No population. No growth bar. A colony does not “grow” except by founding more colonies. Buildings are the only local upgrade.

### 4.2 Energy (empire)

```
gross  = sum(energy of p's colonies)
upkeep = sum(upkeep(ship) for p's ships)
         scout = 0; colony_ship = 1; frigate = 1; cruiser = 2
energyStock += gross - upkeep
if energyStock < 0:
  energyStock = 0
  brownout = true
else:
  brownout = false
```

Start `energyStock = 8`. Brownout does not destroy ships; paid ships simply get 0 MP this turn.

Energy has no other spend. Do not add rush-buy in v1.

### 4.3 Minerals (local queue)

One item. Progress in minerals.

```
if queue is set:
  queue.progress += minerals + overflow
  overflow = 0
  if queue.progress >= cost(item):
    overflow = queue.progress - cost
    complete(item)
    queue = null
```

`complete`:
- Building: add to `buildings` if absent. Queuing a duplicate is illegal.
- Ship: spawn in this system, full HP, `mp = 0`, owner = colony owner.

### 4.4 Build list

| Id | Cost | Kind | Notes |
|---|---:|---|---|
| scout | 12 | ship | MP 4, Atk 1, HP 1, upkeep 0, canCapture false |
| colony_ship | 24 | ship | MP 2, Atk 0, HP 2, upkeep 1, canCapture false. Cost **20** if Colony Charters. |
| frigate | 20 | ship | MP 3, Atk 3, HP 3, upkeep 1, canCapture true |
| cruiser | 36 | ship | MP 3, Atk 6, HP 6, upkeep 2, canCapture true. Requires Cruiser Keel. |
| outpost | 16 | building | +2 energy. Max 1. |
| shipyard | 16 | building | +2 minerals. Max 1. |
| lab | 16 | building | +2 research. Max 1. |

No other buildables.

Chrome: energy stock + research (name + stored/cost) are empire vitals. Minerals live on the selected colony inspector. (Design skyline was “science only”; it now shows **Energy + Research**. Minerals stay off the skyline.)

---

## 5. Tech tree (10)

One research target. At beginTurn:

```
researchStored += sum(colony.research)
if researching and researchStored >= cost(tech):
  researchStored -= cost
  mark researched
  apply effects immediately
  researching = null
  check victory
```

Overflow stays in `researchStored`.

```
EXPANSION                         GUNS
fusion_grid (8)                   directed_beams (8)
  └─ survey_net (16)                ├─ shield_geometry (16)
deep_mining (8)                     └─ cruiser_keel (16)
  ├─ colony_charters (16)
  └─ long_yard (16)
computers (8)

stellar_concord (36)  ← colony_charters AND shield_geometry   SCIENCE VICTORY
```

| Id | Cost | Prereqs | Effect |
|---|---:|---|---|
| fusion_grid | 8 | — | All colonies +1 energy |
| deep_mining | 8 | — | All colonies +1 minerals |
| computers | 8 | — | All colonies +1 research |
| directed_beams | 8 | — | Ships with base Atk ≥ 1 get +1 effective Atk |
| survey_net | 16 | fusion_grid | Scouts +2 effective MP. Systems adjacent to any of your scouts or colonies are known. |
| colony_charters | 16 | deep_mining | Colony ship costs 20. Colony ships +1 effective MP. |
| long_yard | 16 | deep_mining | Shipyard also +1 minerals |
| shield_geometry | 16 | directed_beams | All living ships +1 HP now; max HP is base+1 thereafter |
| cruiser_keel | 16 | directed_beams | Unlocks Cruiser |
| stellar_concord | 36 | colony_charters AND shield_geometry | Science victory |

Ten techs. No others.

---

## 6. Movement

A ship is one unit. Stacks have no cap.

- Lane cost **1 MP**. All lanes equal.
- Path: shortest hop-count. Ties: lowest next-system id (deterministic).
- Each hop: `mp -= 1`, enter system, run §7 if enemy ships are present.
- Entering **hostile** (enemy ships **or** enemy colony) **ends that ship’s movement**.
- Cannot path *through* hostile; path stops on the first hostile node.
- Friendly ships do not block.

```
effectiveMP(ship) =
  baseMP(type)
  + (type == scout and owner has survey_net ? 2 : 0)
  + (type == colony_ship and owner has colony_charters ? 1 : 0)
```

`fusion_grid` does not give MP. Survey Net and Colony Charters do.

---

## 7. Combat

Triggered when a ship enters a system that contains at least one **enemy** ship. Immediate. **Deterministic. No RNG. No retreat. No tactical screen.**

Planning asked for “one die before confirm.” **Rejected.** Stats dominate; the confirm shows the **exact** outcome because the formula has no hidden roll. That is the visible formula. Not a coin flip.

If more than one enemy faction is in the system, the mover fights each other faction’s stack **separately**, ascending `playerId`, and only continues to the next stack if the mover still has ships. Capture requires **zero** enemy ships left.

### 7.1 Resolution (one fight)

Both sides’ entire stacks in that system, including the arriver.

```
while attackers.length > 0 and defenders.length > 0:
  dmgToDef = sum(effectiveAtk(s) for s in attackers)
  dmgToAtk = sum(effectiveAtk(s) for s in defenders)
  applyDamage(defenders, dmgToDef)
  applyDamage(attackers, dmgToAtk)
```

```
effectiveAtk(ship) = baseAtk(type) + (owner has directed_beams AND baseAtk >= 1 ? 1 : 0)
```

`applyDamage(fleet, dmg)`:
1. Sort by (current HP asc, base Atk asc, id asc). Weakest first.
2. While `dmg > 0` and fleet non-empty: subtract `min(dmg, ship.hp)` from the first ship; if `hp <= 0`, destroy it and continue.

Volleys are simultaneous: both totals computed before either apply. Colony ships deal 0 (base Atk 0, Directed Beams does not apply). They only soak.

After the loop, at most one of the two sides has ships.

### 7.2 After combat

1. Dead ships are gone.
2. If a colony’s owner has 0 ships here and another player has a living `canCapture` ship here: flip to that player (§3). If two players still have `canCapture` ships (should not happen after pairwise fights), the current mover wins the flip.
3. The moving ship, if alive, has already stopped.

Worked: Cruiser 6/6 vs 2 Frigates 3/3 + 3/3. Volley 6 vs 6. Both frigates die; cruiser dies. No survivor, no capture.

Worked: Frigate 3/3 vs Scout 1/1. Volley 3 vs 1. Scout dies; frigate at 2 HP. Frigate can capture.

### 7.3 Confirm

Before a move that would enter a hostile system, the client **must** show Our power / Their power / predicted survivors (run §7.1 on a copy). Player confirms or cancels. Cancel spends nothing.

---

## 8. Victory

Checked after beginTurn step 6, after a tech completes, after a found, after a flip.

1. **Dominion** — a player owns **7** colonies (7/16 colonizable ≈ 44%, Planning’s “~40% systems”). They win immediately.
2. **Science** — a player finishes `stellar_concord`. They win immediately.

**Turn-40 score** (demo failsafe): if `turn > 40` and no winner,

```
score = 20 * colonies + 3 * ships + 5 * researchedCount + 6 * cruisers + energyStock
```

Highest score wins. Tie → Helion (human).

---

## 9. Starting state

Each player:

- Home colony, no buildings, empty queue, overflow 0.
- 1 Scout + 1 Colony Ship at home, full HP. `mp` is 0 until that player’s first beginTurn refresh (then Scout 4, Colony Ship 2).
- `researched = []`, `researching = null`, `researchStored = 0`, `energyStock = 8`.

Turn 1 beginTurn(Helion): tick M4 into an empty queue (no-op), R2 into storage, energy 8+4−1(colony_ship)=11, refresh MP, then human orders.

---

## 10. AI

Same fog, same rules, no cheats, no lookahead. Deterministic.

Shared pipeline, once per AI turn:

1. **Found** if a colony ship sits on a legal found tile. Closest colonizable unowned to that AI’s home (hops). Tie: lowest system id.
2. **Queue** each empty colony, first matching rule:
   - If AI has 0 colony ships in play AND colony count < target: `colony_ship`.
   - Else if Cruiser Keel and this is the highest-mineral colony and 0 cruisers in play/queue: `cruiser`.
   - Else if no Lab and `researchStored` pace is behind the human’s researched count: `lab`.
   - Else: `frigate`.
3. **Research:** cheapest legal unresearched tech. Tie: table order in §5. After the three cost-8 techs, Vesper prefers the guns branch; Aurel prefers the expansion branch.
4. **Move:**
   - Colony ships: path to nearest legal found site. They **will not** enter hostile.
   - Scouts: path to nearest unknown system.
   - Frigates/cruisers: see personality.
5. End turn.

Personality:

| AI | target colonies | combat ships |
|---|---:|---|
| Vesper Reach (contest) | 3 | Path to the nearest **human** colony. They will enter and fight. If the human has 0 colonies (already dead), nearest Aurel colony. |
| Aurel Compact (expand) | 5 | Path to nearest **threatened** own colony (enemy `canCapture` ship within 2 hops). If none, hold on own colonies (no move), unless a human colony is within 2 hops of a combat ship — then they contest that one. |

A third AI is a stretch and is **not** in v1.

---

## 11. Data shapes

```
PlayerId = 0 | 1 | 2

Game {
  turn: int                    // starts 1
  activePlayer: PlayerId
  seed: int
  winner: null | { playerId, kind: "dominion" | "science" | "score" }
  players: Player[3]
  systems: System[]            // length 30
  ships: Ship[]
}

Player {
  id: PlayerId
  name: string
  researched: TechId[]
  researching: TechId | null
  researchStored: int
  energyStock: int
}

System {
  id: string
  name: string
  x: float, y: float, z: float
  links: string[]
  colonizable: bool
  bias: { energy: int, minerals: int, research: int }
  owner: PlayerId | null
  colony: Colony | null
}

Colony {
  overflow: int
  queue: null | { item: BuildId, progress: int }
  buildings: BuildingId[]      // subset of outpost, shipyard, lab
}

Ship {
  id: string
  owner: PlayerId
  type: "scout" | "colony_ship" | "frigate" | "cruiser"
  systemId: string
  hp: int
  mp: int
  skipped: bool
}
```

---

## 12. Not in v1

Diplomacy, borders-as-culture, trade, gold, food, population, happiness, sliders, spies, workers, tile improvements, multiple planets, stack limits, RNG combat, retreat, tactical view, simultaneous turns, >3 players, unique kits, rush-buy, nukes, extra victories.

If a feature is not named above, it is not in the slice.
