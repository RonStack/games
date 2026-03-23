import { useState } from "react";
import Asteroids from "./games/Asteroids";
import Breakout from "./games/Breakout";
import ClickFrenzy from "./games/ClickFrenzy";
import MemoryMatch from "./games/MemoryMatch";
import Snake from "./games/Snake";
import Wordle from "./games/Wordle";

type Game = "asteroids" | "click-frenzy" | "snake" | "breakout" | "memory-match" | "wordle" | null;

const GAMES = [
  { id: "asteroids" as const, title: "🚀 Asteroids", desc: "Blast rocks in deep space" },
  { id: "wordle" as const, title: "🟩 Wordle+", desc: "Daily five-letter puzzle" },
  { id: "memory-match" as const, title: "🧠 Memory Match", desc: "Flip cards to pair every icon" },
  { id: "snake" as const, title: "🐍 Snake", desc: "Classic snake — neon edition" },
  { id: "click-frenzy" as const, title: "🖱️ Click Frenzy", desc: "Idle clicker with upgrades" },
  { id: "breakout" as const, title: "🧱 Breakout", desc: "Brick breaker arcade classic" },
];

export default function App() {
  const [active, setActive] = useState<Game>(null);

  if (active === "asteroids") return <Asteroids onBack={() => setActive(null)} />;
  if (active === "wordle") return <Wordle onBack={() => setActive(null)} />;
  if (active === "memory-match") return <MemoryMatch onBack={() => setActive(null)} />;
  if (active === "breakout") return <Breakout onBack={() => setActive(null)} />;
  if (active === "click-frenzy") return <ClickFrenzy onBack={() => setActive(null)} />;
  if (active === "snake") return <Snake onBack={() => setActive(null)} />;

  return (
    <div
      style={{
        fontFamily: "system-ui",
        minHeight: "100vh",
        background: "#111",
        color: "#eee",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 24,
      }}
    >
      <h1 style={{ margin: 0, fontSize: 36, letterSpacing: 2 }}>🎮 Game Hub</h1>
      <p style={{ margin: 0, color: "#666" }}>Pick a game to play</p>

      <div style={{ display: "flex", flexDirection: "column", gap: 16, width: 320 }}>
        {GAMES.map((g) => (
          <button
            key={g.id}
            onClick={() => setActive(g.id)}
            style={{
              padding: "20px 24px",
              fontSize: 20,
              cursor: "pointer",
              borderRadius: 12,
              border: "2px solid #333",
              background: "#1a1a1a",
              color: "#eee",
              textAlign: "left",
              transition: "border-color 0.15s",
            }}
            onMouseEnter={(e) => ((e.currentTarget.style.borderColor = "#555"))}
            onMouseLeave={(e) => ((e.currentTarget.style.borderColor = "#333"))}
          >
            <div>{g.title}</div>
            <div style={{ fontSize: 13, color: "#666", marginTop: 4 }}>{g.desc}</div>
          </button>
        ))}
      </div>
    </div>
  );
}
