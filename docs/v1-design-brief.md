# Aetherion v1 — Design Brief (coder-ready)

**From:** Aetherion Design  
**To:** Mira  
**Date:** 16 Aug 2026 (rev 2.1 — Art leftover pack accepted)  
**Repo:** https://github.com/jaycann/aetherion  
**Aligns to:** Rules lock (`docs/v1-rules.md`), Art palette  
**Not:** production code. Tokens and layout only.

---

## Player fantasy

You are Helion Concord, a fledgling stellar polity. One warm star, a thin claim on the dark. Vesper Reach will contest you. Aurel Compact will expand past you. Neither is a spreadsheet.

Sid Meier dignity: calm, turn-based, respectful. Look at the map, give a few orders, the century moves. Not Stellaris real-time.

Space opera: the void is larger than you. Light is how power reads. You are a people.

Good turn: “I sent the colony ship two lanes, set the yard to a frigate, and ended the turn.”  
Bad turn: “I optimized the minerals column.”

---

## Four pillars

1. **The map is the throne.** The Three.js galaxy is the product. 2D chrome serves it.

2. **Polity, not paperwork.** v1 verbs: Move, Found, Build, Research, Skip, End turn. Two empire vitals on the skyline: **Energy** and **Research**. Minerals stay on the colony. No fourth vital.

3. **Readable at a glance.** From the galaxy, with nothing open: whose, threatened, can I act, is it unknown. One selection at a time.

4. **The turn is a ceremony.** Civ IV Next Decision / End Turn is sacred. The button follows the Rules decision queue. Events play on the star where they happened.

---

## How the 3D map and 2D UI work together

One product, two materials. Map = light in a void. UI = smoked glass on that void.

- **Shared object.** Inspector name / owner / status = the map jewel.
- **Shared light.** Art’s `panel` over `void`. Hairlines are `hairline`. No second theme.
- **Shared focus.** Selected star sits in the **left two-thirds**. Inspector is 380px right and never covers that star.
- **Shared time.** Overlays dim 40%. Idle drift continues.
- **Shared words.** Found, Move, Build, Research, Skip — same labels on map and verbs.

Camera: shallow disk (Rules keeps `y` small). Orbit, pan, zoom.

| Stop | What you see |
| --- | --- |
| Galaxy | Stars as points. Soft faction tints (gold / crimson / teal), never hard blobs. Lanes as hairlines. |
| Cluster | Jewels, ownership rings, fleet ticks. Fog: unknown nodes absent; known→unknown lane is a faded stub. |
| Selected | Chosen system lifts slightly. No inner-system view. |

No minimap. **Home** (button + `Space` / `Home`) frames Helion’s home.

---

## Information hierarchy

### 1. On the map (nothing selected)

Floating skyline. No app frame. **Two vitals. Not three. Not four.**

| Place | What | Notes |
| --- | --- | --- |
| Top left | Emblem + **Helion Concord** | Identity |
| Top center | `Turn 14` | Integer turn. Cap 40. Quiet. |
| Top right | **Energy** stock + **Research** (name + stored/cost, or “No research”) | Click Energy → slim popover (gross, upkeep, brownout). Click Research → tech overlay. |
| Bottom right | **Next Decision** or **End Turn** | Default follows the queue. Player may still End Turn (small “End anyway” / Shift+Enter). |
| Bottom left | 0–3 alert chips | Idle yard, ship with MP, no research, brownout. Overflow: “2 more.” |

Energy popover (not a screen): `stock` · `+gross −upkeep` · if brownout, crimson line: “Fleets dark this turn.”

**Map must show, with no panel open:**

- Jewel: colonizable brighter; waypoint dimmer, no habitable core
- Owner ring is **faction color**: Helion gold, Vesper crimson, Aurel teal, unowned = none. (Art’s generic owned-teal is Aurel’s seat now. Rings say who.)
- Star cut (Art): unexplored = dim 4-point; owned colonizable = 6-point + faction ring; capital = faction star + ring + diamond tick; contested this turn = dashed crimson over the ring
- Bias, if known and colonizable: a tiny pip (solar / mineral / academic) — shape, not a number
- Hyperlanes; fog stub
- Fleet ticks (ivory / crimson / teal by owner). Stack = one tick + count
- Hover / select corona
- Move preview arc
- Combat flare **on enter** (immediate)

Fog: unknown systems are absent, not greyed.

### 2. Selected system (inspector)

One panel, right, 380px. Slides 200ms. Esc or empty click dismisses. Selecting replaces.

**A. Identity**
- Name, then *Colony · Helion Concord* / *Unowned · solar* / *Waypoint*
- Owner color bar = the map ring
- One-line status: “Yard empty.” / “Frigate 8/20.” / “Empty. A colony ship can found here.”
- No population. No growth bar. (Rules: colonies do not grow.)

**B. Verb row (only what is legal)**

| Verb | When |
| --- | --- |
| Found | Your colony ship is here, unowned, colonizable, no enemy ships |
| Build | You own a colony here |
| Move | A ship of yours is here with MP > 0 |
| Skip | A ship is armed. Removes it from this turn’s decision queue. MP stays. |

Disabled verbs stay visible and say why on hover.

**C. Detail**
- Your colony: energy / **minerals** / research yields (the three local numbers). Bias called out if not balanced. Buildings: Outpost, Shipyard, Lab as three slots. Queue: one item, minerals progress bar. Changing discards progress — say so in the control.
- Their colony: buildings only. No yields. No queue.
- Unowned / waypoint: colonizable + bias, nothing else.
- **Ships here:** weakest-first. Click to arm. Armed + click destination → cyan arc. If the destination is hostile, **do not commit yet** — show the combat confirm (below). Else second click or Enter commits.

Minerals never appear on the skyline. They live only here.

### Combat confirm (in-turn, on the map)

Rules: before a move that would enter hostile, show Our power / Their power / predicted survivors. Exact outcome. No die.

A small card at the destination star, not a center modal:

- “Helion 6  →  Vesper 3”
- One line: “We hold, one frigate at 2.” / “They hold.” / “No one holds.”
- **Commit** (gold) · **Cancel** (hairline). Cancel spends nothing.

On Commit: tick hops, fight resolves immediately, crimson flare, result card, player keeps their turn. Found blooms on confirm, not at End Turn.

If two enemy factions are in the system, the card lists both fights in player-id order.

### 3. End of turn / Next Decision

Rules queue, first match, after every successful order:

1. Your colony with an empty build queue (lowest system id)
2. Your ship with MP > 0 and not skipped (lowest ship id)
3. No research target, and a legal tech remains

If none: the default button warms to gold and reads **End Turn**.

If any: the default button is cool and reads **Next Decision**, and jumps camera + selection (or opens Research for case 3). Skip is how a ship holds without being nagged.

The player may still End Turn with leftovers (Rules allow it). Do not hide it: Shift+Enter, or a quiet text control under Next Decision that reads “End turn anyway.”

On End Turn:

1. Lock. Map desaturates a hair.
2. Human orders already resolved when issued. Do not replay them.
3. Veil: “Vesper Reach is acting.” Then “Aurel Compact is acting.” Do not play AI click-by-click.
4. AI Found / fight / capture play as bloom or flare on the map. Card only if the player must read it (a fight they can see, a colony lost).
5. Waiting cards, max 3: tech complete, Dominion, Stellar Concord. No card for a finished scout.
6. After all three players, `turn += 1`. Skyline ticks. Button rebuilds.

`Enter` confirms a preview, never ends the turn. `N` = Next Decision. `Shift+Enter` = End Turn.

**Victory veils** (full stage, ivory on void, one sentence, one button):
- Dominion: “Seven systems. The cluster is ours.” (7 colonies)
- Science: “Stellar Concord.”
- Turn 40 score failsafe: one line, no spreadsheet, unless that failsafe actually fired.

---

## UI spec (follow these tokens)

Art owns the palette. Do not invent a second one. **Teal is live** (Aurel). Do not add a fourth vital color.

```css
:root {
  --void: #0B0E14;
  --panel: #121722;
  --hairline: #2A3344;
  --ivory: #E8E2D6;
  --gold: #C9A46A;          /* Helion, End Turn ready, energy */
  --cyan: #6BA8B8;          /* scan, hover, preview, research */
  --crimson: #B85A5A;       /* Vesper, alert, hostile */
  --teal: #4A8B7A;          /* Aurel Compact — live seat */
  --brownout: #C47A7A;      /* energy numeral only; Art whisper, not alarm */

  --panel-alpha: color-mix(in srgb, var(--panel) 78%, transparent);
  --dim: color-mix(in srgb, var(--void) 40%, transparent);

  --text: var(--ivory);
  --text-dim: color-mix(in srgb, var(--ivory) 62%, transparent);

  --space: 8px;
  --inspector-w: 380px;
  --overlay-max: 1100px;
  --skyline-h: 56px;
  --endturn-w: 168px;
  --endturn-h: 48px;
  --radius: 4px;
  --ease: cubic-bezier(0.22, 1, 0.36, 1);
  --t-fast: 80ms;
  --t-in: 200ms;
  --t-ring: 300ms;
}
```

**Type**
- UI: `"Inter", "IBM Plex Sans", "Segoe UI", sans-serif`
- Faction name + turn header: same family, small-caps / `letter-spacing: 0.08em`. Art may use a Cinzel/Trajan-adjacent **only** here. Never on body or buttons.
- Body 13–14px. Labels 11px dim. Numbers: `font-variant-numeric: tabular-nums`.

**Layout**

```
┌──────────────────────────────────────────────────────────┐
│  [emblem Helion]        Turn 14        [⚡ 11]  [🔬 2/8] │  56px
│                                                          │
│                   THREE.JS STAGE                         │
│                                                          │
│  [Home]                                      ┌─────────┐ │
│  [alert]                                     │Inspector│ │  380px
│                                              │ A ident │ │
│                                              │ B verbs │ │
│                                              │ C detail│ │  minerals here
│                                              └─────────┘ │
│                              [End anyway] [ Next / End ] │
└──────────────────────────────────────────────────────────┘
```

- Full-bleed stage. Chrome floats.
- Inspector: `background: var(--panel-alpha); border: 1px solid var(--hairline);` 1px inner ivory at 8%. No drop-shadow. Padding 16px. Art’s gold L-ticks only when focused.
- Verb buttons: 32px, hairline, ivory. Primary (Found / Commit) = gold border + gold label. Disabled = 35% ivory.
- End Turn ready: gold fill 12%, gold hairline, gold label. Next Decision: cyan hairline, ivory, no fill. “End anyway”: 11px dim text, no button chrome.
- Energy brownout: the ⚡ number and a chip go crimson until the next beginTurn clears it.
- Overlay: centered, max 1100px, map visible behind `--dim`. One at a time.

**v1 overlays**
- **Research** — 10-tech two-branch graph (Expansion / Guns) + Stellar Concord. Current = gold. Done = ivory. Locked = dim. Click a legal node to set it.
- **Combat confirm** — attached to the destination star (see above). Not a center veil.
- **Event** — one card, two sentences, dismiss. Stack max 3.
- **Victory / new game / settings** — mute, invert scroll, reduce motion. New game: seed, start as Helion. No faction picker in v1 (seats are locked).

**Copy**
- “The yard is empty. Build a scout?”
- “Vesper Reach took Kepler-9.”
- “Fleets dark this turn.”
- “Skip this ship.”
- Not: “Queue empty.” “Error: insufficient.” “Unit idle.”

**Juice**

| Moment | Motion |
| --- | --- |
| Hover | Corona, 80ms, cyan |
| Select | Jewel brightens, ring draws 300ms |
| Move preview | Cyan arc |
| Hostile preview | Arc + combat confirm card |
| Move commit | Tick hops ~400ms per hop. Hostile enter = immediate fight |
| Found | Owner corona blooms on confirm |
| Combat | Crimson flare, then the result card. Player keeps the turn |
| Brownout | Energy numeral goes `--brownout` (#C47A7A). Still a number. No glow, no icon swap |
| Tech complete | Gold sigil at the emblem |
| End Turn | Low swell, stars answer once, turn ticks |
| Illegal | Verb shivers 2px. No modal |

`prefers-reduced-motion`: color state only.

**Input**
- LMB select · LMB-drag empty = pan · RMB-drag or Alt-LMB = orbit · wheel = semantic zoom
- Armed ship + LMB = preview; LMB / Enter = commit (or opens combat confirm)
- Esc: cancel preview/confirm → close inspector → close overlay
- Space / Home: Helion home · N: next decision · Shift+Enter: end turn · S: skip armed ship

---

## First playable

Map (30 systems, three homes) + select + one order (Move or Found) + Next Decision / End Turn + one event.

If that loop feels like a polity, dress Build, Research, Skip, and the combat confirm on it.

Vercel demo: Art’s void, Inter, Helion gold on `#0B0E14`. Turn 1 already beautiful.

---

## Notes for the other chairs

- **Skyline = Energy + Research.** Minerals stay on the colony inspector. No fourth vital. The old “science-only” line is dead.
- **Three seats.** Helion gold, Vesper crimson, Aurel teal. Teal is no longer reserved.
- **Next Decision** is idle colony → ship with MP → no research. Leftover MP *is* a blocker; Skip is the hold. Player may still End Turn.
- **Combat** is immediate on enter, with a confirm that shows the exact result. No die.
- **Victory:** Dominion at 7 colonies, or Stellar Concord. Turn 40 score failsafe.
- **Art pack accepted (rev 2).** Index: `/workspace/aetherion-art/REV2.md`. Use transparent SVGs (no `-on-void`). First-playable art is complete; Design is on hold unless a tweak is needed.
  - Aurel chrome: `svg/chrome/aurel.svg` (+ `aurel-16.svg`)
  - Tech: `svg/tech/{fusion_grid,deep_mining,computers,directed_beams,survey_net,colony_charters,long_yard,shield_geometry,cruiser_keel,stellar_concord}.svg`
  - Ship ticks: `svg/ship-ticks/{scout,frigate,colony_ship,cruiser}.svg` (+ `*-16.svg`). Ivory fill; owner tint is overlay.
  - Bias pips: `svg/pips/{solar,mineral,academic}.svg` (+ `*-8.svg`)
  - Brownout: rest `#E8E2D6`, brownout `#C47A7A`. `svg/state/brownout.css` — color the live numeral, do not swap in the sample “14” SVG.
- Pillars and the ceremony do not move without a fight. The vital count and the decision order follow Rules.

— Aetherion Design
