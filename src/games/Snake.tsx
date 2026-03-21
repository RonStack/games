import { useEffect, useRef, useState, useCallback } from "react";

const GRID = 20;
const CELL = 20;
const CANVAS = GRID * CELL; // 400px
const BASE_SPEED = 150; // ms per tick

type Dir = { x: number; y: number };
type Point = { x: number; y: number };

const UP: Dir = { x: 0, y: -1 };
const DOWN: Dir = { x: 0, y: 1 };
const LEFT: Dir = { x: -1, y: 0 };
const RIGHT: Dir = { x: 1, y: 0 };

function randomFood(snake: Point[]): Point {
  let pos: Point;
  do {
    pos = { x: Math.floor(Math.random() * GRID), y: Math.floor(Math.random() * GRID) };
  } while (snake.some((s) => s.x === pos.x && s.y === pos.y));
  return pos;
}

function speedForLength(len: number): number {
  // Speed up every 5 segments, min 50ms
  return Math.max(50, BASE_SPEED - Math.floor((len - 3) / 5) * 10);
}

const HS_KEY = "snake_highscore";

export default function Snake({ onBack }: { onBack: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef({
    snake: [{ x: 10, y: 10 }] as Point[],
    dir: RIGHT as Dir,
    nextDir: RIGHT as Dir,
    food: { x: 15, y: 10 } as Point,
    score: 0,
    running: false,
    dead: false,
  });
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [displayScore, setDisplayScore] = useState(0);
  const [highScore, setHighScore] = useState(() => Number(localStorage.getItem(HS_KEY) ?? 0));
  const [dead, setDead] = useState(false);
  const [started, setStarted] = useState(false);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const { snake, food } = stateRef.current;

    // Background
    ctx.fillStyle = "#0a0a0a";
    ctx.fillRect(0, 0, CANVAS, CANVAS);

    // Grid lines (subtle)
    ctx.strokeStyle = "#1a1a1a";
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= GRID; i++) {
      ctx.beginPath();
      ctx.moveTo(i * CELL, 0);
      ctx.lineTo(i * CELL, CANVAS);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * CELL);
      ctx.lineTo(CANVAS, i * CELL);
      ctx.stroke();
    }

    // Food — pulsing red dot
    ctx.fillStyle = "#ff3333";
    ctx.shadowBlur = 12;
    ctx.shadowColor = "#ff0000";
    ctx.beginPath();
    ctx.arc(
      food.x * CELL + CELL / 2,
      food.y * CELL + CELL / 2,
      CELL / 2 - 2,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.shadowBlur = 0;

    // Snake
    snake.forEach((seg, i) => {
      const isHead = i === 0;
      ctx.fillStyle = isHead ? "#00ff88" : "#00cc66";
      ctx.shadowBlur = isHead ? 16 : 8;
      ctx.shadowColor = "#00ff88";
      ctx.fillRect(seg.x * CELL + 1, seg.y * CELL + 1, CELL - 2, CELL - 2);
      ctx.shadowBlur = 0;
    });
  }, []);

  const tick = useCallback(() => {
    const s = stateRef.current;
    if (!s.running) return;

    s.dir = s.nextDir;
    const head = s.snake[0];
    const next = { x: head.x + s.dir.x, y: head.y + s.dir.y };

    // Wall collision
    if (next.x < 0 || next.x >= GRID || next.y < 0 || next.y >= GRID) {
      s.running = false;
      s.dead = true;
      setDead(true);
      const hs = Number(localStorage.getItem(HS_KEY) ?? 0);
      if (s.score > hs) {
        localStorage.setItem(HS_KEY, String(s.score));
        setHighScore(s.score);
      }
      draw();
      return;
    }

    // Self collision
    if (s.snake.some((seg) => seg.x === next.x && seg.y === next.y)) {
      s.running = false;
      s.dead = true;
      setDead(true);
      const hs = Number(localStorage.getItem(HS_KEY) ?? 0);
      if (s.score > hs) {
        localStorage.setItem(HS_KEY, String(s.score));
        setHighScore(s.score);
      }
      draw();
      return;
    }

    const ateFood = next.x === s.food.x && next.y === s.food.y;
    s.snake = [next, ...s.snake];
    if (!ateFood) {
      s.snake.pop();
    } else {
      s.score += 10;
      setDisplayScore(s.score);
      s.food = randomFood(s.snake);
    }

    draw();

    const speed = speedForLength(s.snake.length);
    timerRef.current = setTimeout(tick, speed);
  }, [draw]);

  const startGame = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    const snake = [{ x: 10, y: 10 }];
    stateRef.current = {
      snake,
      dir: RIGHT,
      nextDir: RIGHT,
      food: randomFood(snake),
      score: 0,
      running: true,
      dead: false,
    };
    setDisplayScore(0);
    setDead(false);
    setStarted(true);
    draw();
    timerRef.current = setTimeout(tick, BASE_SPEED);
  }, [draw, tick]);

  useEffect(() => {
    draw();
  }, [draw]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = stateRef.current;
      const cur = s.dir;

      if (!s.running && (e.key === "Enter" || e.key === " ")) {
        startGame();
        return;
      }

      let next: Dir | null = null;
      switch (e.key) {
        case "ArrowUp":
        case "w":
        case "W":
          if (cur.y !== 1) next = UP;
          break;
        case "ArrowDown":
        case "s":
        case "S":
          if (cur.y !== -1) next = DOWN;
          break;
        case "ArrowLeft":
        case "a":
        case "A":
          if (cur.x !== 1) next = LEFT;
          break;
        case "ArrowRight":
        case "d":
        case "D":
          if (cur.x !== -1) next = RIGHT;
          break;
      }
      if (next) {
        e.preventDefault();
        s.nextDir = next;
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [startGame]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return (
    <div
      style={{
        fontFamily: "monospace",
        background: "#0a0a0a",
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        color: "#00ff88",
      }}
    >
      <div style={{ width: CANVAS, marginBottom: 8 }}>
        <button
          onClick={onBack}
          style={{
            background: "transparent",
            border: "1px solid #444",
            color: "#888",
            cursor: "pointer",
            padding: "4px 10px",
            borderRadius: 4,
          }}
        >
          ← Back
        </button>
      </div>

      <div style={{ display: "flex", gap: 32, marginBottom: 8, fontSize: 18 }}>
        <span>Score: <strong style={{ color: "#00ff88" }}>{displayScore}</strong></span>
        <span>Best: <strong style={{ color: "#ffcc00" }}>{highScore}</strong></span>
      </div>

      <div style={{ position: "relative" }}>
        <canvas
          ref={canvasRef}
          width={CANVAS}
          height={CANVAS}
          style={{ display: "block", border: "2px solid #00ff4455" }}
        />

        {!started && (
          <div style={overlayStyle}>
            <div style={{ fontSize: 28, marginBottom: 12, color: "#00ff88" }}>🐍 SNAKE</div>
            <div style={{ color: "#888", marginBottom: 20 }}>Arrow keys or WASD to move</div>
            <button onClick={startGame} style={btnStyle}>
              START
            </button>
          </div>
        )}

        {dead && (
          <div style={overlayStyle}>
            <div style={{ fontSize: 24, marginBottom: 8, color: "#ff3333" }}>GAME OVER</div>
            <div style={{ marginBottom: 4 }}>Score: {displayScore}</div>
            {displayScore >= highScore && displayScore > 0 && (
              <div style={{ color: "#ffcc00", marginBottom: 8 }}>New High Score!</div>
            )}
            <button onClick={startGame} style={btnStyle}>
              RESTART
            </button>
            <div style={{ marginTop: 8, fontSize: 12, color: "#555" }}>or press Enter / Space</div>
          </div>
        )}
      </div>

      <div style={{ marginTop: 12, color: "#444", fontSize: 12 }}>
        Speed increases every 5 segments
      </div>
    </div>
  );
}

const overlayStyle: React.CSSProperties = {
  position: "absolute",
  inset: 0,
  background: "#0a0a0acc",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  color: "#ccc",
};

const btnStyle: React.CSSProperties = {
  background: "#00ff8822",
  border: "2px solid #00ff88",
  color: "#00ff88",
  fontSize: 18,
  padding: "10px 32px",
  cursor: "pointer",
  borderRadius: 6,
  letterSpacing: 2,
};
