# Games

Browser games built with React + TypeScript + Vite.

## 🚀 Asteroids

Canvas-based arcade shooter. Rotate and thrust your ship, blast asteroids into smaller pieces, survive as long as possible. Large→medium→small splits with increasing points.

## 🟩 Wordle+

Wordle-style five-letter puzzle with synchronized daily words and timezone-aware resets.

## 🧠 Memory Match

Neon-flavored card flip puzzle. Pair every icon in as few moves as possible while the timer tracks your best run.

## 🐍 Snake

Grid-based classic with neon styling, dynamic speed, and keyboard controls.

## 🧱 Breakout

Brick breaker arcade classic built with canvas rendering.

## 🖱️ Click Frenzy

A simple idle/clicker game. Click to earn points, buy upgrades for auto-clicking and increased click power.

## Getting Started

```bash
pnpm install
pnpm dev        # dev server at localhost:5173
pnpm build      # production build → dist/
pnpm preview    # preview the production build
```

Requires Node.js 18+ and pnpm (or use `npm` equivalently).

## Tech Stack

- **React 19** + **TypeScript**
- **Vite 8** (build & dev server)
- Zero runtime dependencies beyond React

## Deployment

Production assets are output to `dist/` via `pnpm build` — ready for static hosting (S3 + CloudFront, Vercel, etc.).

---

*Maintained by Ron — with a little help from Watson 🤖*
