import { useEffect, useMemo, useState, type CSSProperties } from "react";

const ICONS = [
  "🌙",
  "⚡",
  "🌵",
  "🎧",
  "🚀",
  "🪐",
  "🎲",
  "🍀",
];

type Card = {
  id: number;
  icon: string;
  matched: boolean;
};

function shuffle<T>(input: T[]): T[] {
  const arr = [...input];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function createDeck(): Card[] {
  let id = 0;
  const deck = ICONS.flatMap((icon) => [
    { id: id++, icon, matched: false },
    { id: id++, icon, matched: false },
  ]);
  return shuffle(deck);
}

const cardStyle: CSSProperties = {
  width: "min(80px, 20vw)",
  aspectRatio: "3 / 4",
  borderRadius: 12,
  border: "2px solid #2a2a2a",
  background: "linear-gradient(145deg,#1c1c1c,#111)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: 36,
  cursor: "pointer",
  transition: "transform 0.2s, border-color 0.2s",
  userSelect: "none",
};

export default function MemoryMatch({ onBack }: { onBack: () => void }) {
  const [cards, setCards] = useState<Card[]>(() => createDeck());
  const [flipped, setFlipped] = useState<number[]>([]);
  const [locked, setLocked] = useState(false);
  const [moves, setMoves] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [won, setWon] = useState(false);

  useEffect(() => {
    if (won) return undefined;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [won]);

  useEffect(() => {
    if (cards.every((card) => card.matched) && !won) {
      setWon(true);
      setLocked(true);
    }
  }, [cards, won]);

  const gridTemplate = useMemo(() => {
    const cols = 4;
    return `repeat(${cols}, minmax(60px, 1fr))`;
  }, []);

  const resetGame = () => {
    setCards(createDeck());
    setFlipped([]);
    setLocked(false);
    setMoves(0);
    setSeconds(0);
    setWon(false);
  };

  const handleFlip = (index: number) => {
    if (locked) return;
    if (flipped.includes(index)) return;
    if (cards[index].matched) return;

    const next = [...flipped, index];
    setFlipped(next);

    if (next.length === 2) {
      setLocked(true);
      setMoves((m) => m + 1);
      const [a, b] = next;
      const match = cards[a].icon === cards[b].icon;
      setTimeout(() => {
        if (match) {
          setCards((prev) =>
            prev.map((card, idx) =>
              idx === a || idx === b ? { ...card, matched: true } : card
            )
          );
        }
        setFlipped([]);
        setLocked(false);
      }, match ? 450 : 850);
    }
  };

  const formatTime = (total: number) => {
    const mins = Math.floor(total / 60)
      .toString()
      .padStart(2, "0");
    const secs = (total % 60).toString().padStart(2, "0");
    return `${mins}:${secs}`;
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "radial-gradient(circle at top,#1b1b1b,#050505)",
        color: "#f8f8f8",
        fontFamily: "'Space Grotesk', system-ui, sans-serif",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        padding: "40px 16px",
        gap: 24,
      }}
    >
      <div style={{ width: "100%", maxWidth: 520, display: "flex", justifyContent: "space-between" }}>
        <button
          onClick={onBack}
          style={{
            background: "transparent",
            border: "1px solid #333",
            color: "#aaa",
            padding: "6px 14px",
            borderRadius: 8,
            cursor: "pointer",
          }}
        >
          ← Back
        </button>
        <button
          onClick={resetGame}
          style={{
            background: "#222",
            border: "1px solid #444",
            color: "#f8f8f8",
            padding: "6px 18px",
            borderRadius: 8,
            cursor: "pointer",
          }}
        >
          Reset
        </button>
      </div>

      <div style={{ textAlign: "center" }}>
        <div style={{ fontSize: 32, letterSpacing: 2 }}>🧠 Memory Match</div>
        <p style={{ marginTop: 8, color: "#888" }}>Flip two cards to find every pair.</p>
      </div>

      <div style={{ display: "flex", gap: 24, color: "#bbb" }}>
        <div>
          Time
          <div style={{ fontSize: 28, color: "#fff" }}>{formatTime(seconds)}</div>
        </div>
        <div>
          Moves
          <div style={{ fontSize: 28, color: "#fff" }}>{moves}</div>
        </div>
        <div>
          Progress
          <div style={{ fontSize: 28, color: "#fff" }}>
            {cards.filter((c) => c.matched).length}/{cards.length}
          </div>
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: gridTemplate,
          gap: 18,
          width: "100%",
          maxWidth: 520,
        }}
      >
        {cards.map((card, idx) => {
          const isFlipped = flipped.includes(idx) || card.matched;
          return (
            <div
              key={`${card.id}-${card.icon}`}
              onClick={() => handleFlip(idx)}
              style={{
                ...cardStyle,
                borderColor: card.matched ? "#4ade80" : isFlipped ? "#888" : "#2a2a2a",
                background: card.matched
                  ? "linear-gradient(145deg,#0f2918,#031105)"
                  : cardStyle.background,
                transform: isFlipped ? "scale(1.02)" : "scale(1)",
                boxShadow: card.matched
                  ? "0 0 18px #22c55e55"
                  : "0 6px 14px rgba(0,0,0,0.45)",
                color: isFlipped ? "#fff" : "transparent",
              }}
            >
              {card.icon}
            </div>
          );
        })}
      </div>

      {won && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "#000000d0",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 16,
            textAlign: "center",
            color: "#f0fff4",
          }}
        >
          <div style={{ fontSize: 40 }}>✨ Perfect Memory!</div>
          <p style={{ fontSize: 18, color: "#a7f3d0" }}>
            {moves} moves · {formatTime(seconds)}
          </p>
          <button
            onClick={resetGame}
            style={{
              border: "none",
              background: "#22c55e",
              color: "#031105",
              padding: "10px 36px",
              borderRadius: 999,
              fontSize: 18,
              cursor: "pointer",
            }}
          >
            Play Again
          </button>
        </div>
      )}
    </div>
  );
}
