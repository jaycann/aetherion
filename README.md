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

`npm run build` must succeed.

Locked rules live in `docs/v1-rules.md`. UI marks are lean SVGs in `public/art`.
