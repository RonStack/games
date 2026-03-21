import { useEffect, useRef, useState, useCallback } from "react";

const CW = 600;
const CH = 500;

const BRICK_COLS = 10;
const BRICK_ROWS = 5;
const BRICK_W = 52;
const BRICK_H = 18;
const BRICK_GAP = 4;
const BRICK_OFFSET_X = (CW - (BRICK_COLS * BRICK_W + (BRICK_COLS - 1) * BRICK_GAP)) / 2;
const BRICK_OFFSET_Y = 45;

const PADDLE_W = 90;
const PADDLE_H = 12;
const PADDLE_Y = CH - 40;
const BALL_R = 7;
const INIT_SPEED = 280;
const MAX_SPEED = 560;
const SPEED_INC = 12;
const PADDLE_SPEED = 420;

const ROW_COLORS = ["#ff2255", "#ff7700", "#ffee00", "#00ff88", "#00aaff"];
const HS_KEY = "breakout_highscore";

type Phase = "start" | "playing" | "dead" | "win";

function makeBricks(): boolean[][] {
  return Array.from({ length: BRICK_ROWS }, () => new Array(BRICK_COLS).fill(true) as boolean[]);
}

function launchAngle(speed: number): { vx: number; vy: number } {
  const angle = -Math.PI / 2 + (Math.random() - 0.5) * (Math.PI / 3);
  return { vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed };
}

export default function Breakout({ onBack }: { onBack: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef(0);
  const loopRef = useRef<(ts: number) => void>(null!);

  const stateRef = useRef({
    ball: { x: CW / 2, y: CH / 2, vx: 0, vy: 0 },
    paddleX: CW / 2,
    bricks: makeBricks(),
    score: 0,
    lives: 3,
    phase: "start" as Phase,
    ballSpeed: INIT_SPEED,
    keysDown: { left: false, right: false },
  });

  const [displayScore, setDisplayScore] = useState(0);
  const [displayLives, setDisplayLives] = useState(3);
  const [highScore, setHighScore] = useState(() => Number(localStorage.getItem(HS_KEY) ?? 0));
  const [phase, setPhase] = useState<Phase>("start");

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const { ball, paddleX, bricks } = stateRef.current;

    ctx.fillStyle = "#0a0a0a";
    ctx.fillRect(0, 0, CW, CH);

    // Bricks
    for (let r = 0; r < BRICK_ROWS; r++) {
      for (let c = 0; c < BRICK_COLS; c++) {
        if (!bricks[r][c]) continue;
        const bx = BRICK_OFFSET_X + c * (BRICK_W + BRICK_GAP);
        const by = BRICK_OFFSET_Y + r * (BRICK_H + BRICK_GAP);
        ctx.fillStyle = ROW_COLORS[r];
        ctx.shadowBlur = 8;
        ctx.shadowColor = ROW_COLORS[r];
        ctx.fillRect(bx, by, BRICK_W, BRICK_H);
        ctx.shadowBlur = 0;
      }
    }

    // Paddle
    const px = paddleX - PADDLE_W / 2;
    ctx.fillStyle = "#ccddff";
    ctx.shadowBlur = 14;
    ctx.shadowColor = "#88aaff";
    ctx.fillRect(px, PADDLE_Y, PADDLE_W, PADDLE_H);
    ctx.shadowBlur = 0;

    // Ball
    ctx.fillStyle = "#ffffff";
    ctx.shadowBlur = 18;
    ctx.shadowColor = "#aaddff";
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }, []);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const saveHighScore = useCallback(
    (score: number) => {
      const hs = Number(localStorage.getItem(HS_KEY) ?? 0);
      if (score > hs) {
        localStorage.setItem(HS_KEY, String(score));
        setHighScore(score);
      }
    },
    []
  );

  const startGame = useCallback(() => {
    stopLoop();
    const s = stateRef.current;
    s.bricks = makeBricks();
    s.score = 0;
    s.lives = 3;
    s.ballSpeed = INIT_SPEED;
    s.paddleX = CW / 2;
    s.phase = "playing";
    const { vx, vy } = launchAngle(INIT_SPEED);
    s.ball = { x: CW / 2, y: PADDLE_Y - BALL_R - 2, vx, vy };
    setDisplayScore(0);
    setDisplayLives(3);
    setPhase("playing");
    lastTimeRef.current = performance.now();
    rafRef.current = requestAnimationFrame(loopRef.current);
  }, [stopLoop]);

  // Main game loop — defined once after mount
  useEffect(() => {
    function loop(timestamp: number) {
      const s = stateRef.current;
      if (s.phase !== "playing") return;

      const dt = Math.min((timestamp - lastTimeRef.current) / 1000, 0.05);
      lastTimeRef.current = timestamp;

      // Keyboard paddle movement
      if (s.keysDown.left) s.paddleX = Math.max(PADDLE_W / 2, s.paddleX - PADDLE_SPEED * dt);
      if (s.keysDown.right) s.paddleX = Math.min(CW - PADDLE_W / 2, s.paddleX + PADDLE_SPEED * dt);

      let { x, y, vx, vy } = s.ball;
      x += vx * dt;
      y += vy * dt;

      // Wall bounces
      if (x - BALL_R < 0) { x = BALL_R; vx = Math.abs(vx); }
      if (x + BALL_R > CW) { x = CW - BALL_R; vx = -Math.abs(vx); }
      if (y - BALL_R < 0) { y = BALL_R; vy = Math.abs(vy); }

      // Paddle collision
      const px = s.paddleX - PADDLE_W / 2;
      if (
        vy > 0 &&
        y + BALL_R >= PADDLE_Y &&
        y - BALL_R <= PADDLE_Y + PADDLE_H &&
        x + BALL_R >= px &&
        x - BALL_R <= px + PADDLE_W
      ) {
        y = PADDLE_Y - BALL_R;
        s.ballSpeed = Math.min(s.ballSpeed + SPEED_INC, MAX_SPEED);
        const hit = (x - s.paddleX) / (PADDLE_W / 2); // -1..1
        vx = hit * s.ballSpeed * 0.75;
        vy = -Math.sqrt(Math.max(0.01, s.ballSpeed * s.ballSpeed - vx * vx));
      }

      // Ball falls out
      if (y - BALL_R > CH) {
        s.lives--;
        setDisplayLives(s.lives);
        if (s.lives <= 0) {
          s.phase = "dead";
          setPhase("dead");
          saveHighScore(s.score);
          s.ball = { x: CW / 2, y: CH / 2, vx: 0, vy: 0 };
          draw();
          return;
        }
        // Relaunch on remaining life
        s.ballSpeed = INIT_SPEED;
        const launched = launchAngle(INIT_SPEED);
        x = s.paddleX;
        y = PADDLE_Y - BALL_R - 2;
        vx = launched.vx;
        vy = launched.vy;
      }

      // Brick collisions (AABB vs circle, first hit only)
      outer: for (let r = 0; r < BRICK_ROWS; r++) {
        for (let c = 0; c < BRICK_COLS; c++) {
          if (!s.bricks[r][c]) continue;
          const bx = BRICK_OFFSET_X + c * (BRICK_W + BRICK_GAP);
          const by = BRICK_OFFSET_Y + r * (BRICK_H + BRICK_GAP);
          const nearX = Math.max(bx, Math.min(x, bx + BRICK_W));
          const nearY = Math.max(by, Math.min(y, by + BRICK_H));
          const dx = x - nearX;
          const dy = y - nearY;
          if (dx * dx + dy * dy < BALL_R * BALL_R) {
            s.bricks[r][c] = false;
            s.score += 10;
            setDisplayScore(s.score);
            if (Math.abs(dx) >= Math.abs(dy)) {
              vx = -vx;
            } else {
              vy = -vy;
            }
            break outer;
          }
        }
      }

      s.ball = { x, y, vx, vy };

      // Win check
      if (s.bricks.every((row) => row.every((b) => !b))) {
        s.phase = "win";
        setPhase("win");
        saveHighScore(s.score);
        draw();
        return;
      }

      draw();
      rafRef.current = requestAnimationFrame(loop);
    }

    loopRef.current = loop;
  }, [draw, saveHighScore]);

  // Initial draw
  useEffect(() => {
    draw();
  }, [draw]);

  // Mouse paddle control
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const s = stateRef.current;
      const mx = e.clientX - rect.left;
      s.paddleX = Math.max(PADDLE_W / 2, Math.min(CW - PADDLE_W / 2, mx));
      if (s.phase === "start") draw();
    };
    canvas.addEventListener("mousemove", onMove);
    return () => canvas.removeEventListener("mousemove", onMove);
  }, [draw]);

  // Keyboard controls
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      const s = stateRef.current;
      if (e.key === "ArrowLeft") { s.keysDown.left = true; e.preventDefault(); }
      if (e.key === "ArrowRight") { s.keysDown.right = true; e.preventDefault(); }
    };
    const onUp = (e: KeyboardEvent) => {
      const s = stateRef.current;
      if (e.key === "ArrowLeft") s.keysDown.left = false;
      if (e.key === "ArrowRight") s.keysDown.right = false;
    };
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
    };
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => stopLoop();
  }, [stopLoop]);

  const livesDisplay = "❤".repeat(Math.max(0, displayLives));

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
        color: "#ccc",
      }}
    >
      <div
        style={{
          width: CW,
          marginBottom: 8,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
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
        <div style={{ display: "flex", gap: 24, fontSize: 16 }}>
          <span>Score: <strong style={{ color: "#ffee00" }}>{displayScore}</strong></span>
          <span>Best: <strong style={{ color: "#ffcc00" }}>{highScore}</strong></span>
          <span>Lives: <strong style={{ color: "#ff4466" }}>{livesDisplay}</strong></span>
        </div>
      </div>

      <div style={{ position: "relative" }}>
        <canvas
          ref={canvasRef}
          width={CW}
          height={CH}
          style={{ display: "block", border: "2px solid #ffffff22", cursor: "none" }}
        />

        {phase === "start" && (
          <div style={overlayStyle}>
            <div style={{ fontSize: 32, marginBottom: 8, color: "#ffee00", letterSpacing: 4 }}>
              BREAKOUT
            </div>
            <div style={{ color: "#888", marginBottom: 4 }}>
              Move mouse to control paddle · Arrow keys as fallback
            </div>
            <div style={{ color: "#666", marginBottom: 20, fontSize: 13 }}>
              5 rows × 10 bricks · 3 lives · Ball speeds up each rally
            </div>
            <button onClick={startGame} style={btnStyle}>
              START
            </button>
          </div>
        )}

        {phase === "dead" && (
          <div style={overlayStyle}>
            <div style={{ fontSize: 28, marginBottom: 8, color: "#ff2255" }}>GAME OVER</div>
            <div style={{ marginBottom: 4 }}>
              Score: <strong style={{ color: "#ffee00" }}>{displayScore}</strong>
            </div>
            {displayScore > 0 && displayScore >= highScore && (
              <div style={{ color: "#ffcc00", marginBottom: 8 }}>New High Score!</div>
            )}
            <button onClick={startGame} style={btnStyle}>
              PLAY AGAIN
            </button>
          </div>
        )}

        {phase === "win" && (
          <div style={overlayStyle}>
            <div style={{ fontSize: 28, marginBottom: 8, color: "#00ff88" }}>YOU WIN!</div>
            <div style={{ marginBottom: 4 }}>
              Score: <strong style={{ color: "#ffee00" }}>{displayScore}</strong>
            </div>
            {displayScore > 0 && displayScore >= highScore && (
              <div style={{ color: "#ffcc00", marginBottom: 8 }}>New High Score!</div>
            )}
            <button onClick={startGame} style={btnStyle}>
              PLAY AGAIN
            </button>
          </div>
        )}
      </div>

      <div style={{ marginTop: 12, color: "#444", fontSize: 12 }}>
        Ball speed increases with each paddle hit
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
  background: "#ffee0022",
  border: "2px solid #ffee00",
  color: "#ffee00",
  fontSize: 18,
  padding: "10px 32px",
  cursor: "pointer",
  borderRadius: 6,
  letterSpacing: 2,
};
