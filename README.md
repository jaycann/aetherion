# Aetherion

Browser space 4X in the spirit of Civilization IV. Helion gold on Art’s void. Vite, TypeScript, Three.js, thin React chrome.

## Play

```bash
npm install
npm run dev
```

Open the local URL. You should see the galaxy, three homes, and Helion’s first decision.

- Click a star to inspect it.
- Select a ship, click a reachable star, press Enter to Move (or Found on an unclaimed world).
- **Next Decision** (N) walks idle colonies, ships with movement, then research.
- **End Turn** when the queue is clear; Shift+Enter ends anyway.
- Space / Home returns to Helion.

`npm run build` writes a static site to `dist`. Deploy with `vercel --prod` (no env vars, no auth wall).

Locked rules: `docs/v1-rules.md`. Design: `docs/v1-design-brief.md`. Art index: `docs/REV2.md`.

Use the transparent SVGs in `public/art/{chrome,tech,ship-ticks,pips}` as-is. Energy uses `public/art/state/brownout.css` on the live numeral — no sample “14” SVGs.
