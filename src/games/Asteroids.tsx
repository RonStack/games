import { useEffect, useRef, useState, useCallback } from "react";

const CW = 700;
const CH = 500;
const HS_KEY = "asteroids_hs";

type Phase = "start" | "playing" | "dead" | "gameover";

interface Vec2 { x: number; y: number }

interface Ship {
  pos: Vec2;
  vel: Vec2;
  angle: number; // radians
  invincible: number; // seconds remaining
  thrustOn: boolean;
}

interface Bullet {
  pos: Vec2;
  vel: Vec2;
  life: number; // seconds remaining
}

type AsteroidSize = "large" | "medium" | "small";

interface Asteroid {
  pos: Vec2;
  vel: Vec2;
  size: AsteroidSize;
  radius: number;
  angle: number;
  spin: number; // radians/sec
  shape: number[]; // vertex offsets (multipliers)
  id: number;
}

const ASTEROID_RADIUS: Record<AsteroidSize, number> = { large: 45, medium: 25, small: 12 };
const ASTEROID_SPEED: Record<AsteroidSize, number> = { large: 55, medium: 90, small: 130 };
const ASTEROID_POINTS: Record<AsteroidSize, number> = { large: 20, medium: 50, small: 100 };
const SHIP_ACCEL = 300;
const SHIP_DRAG = 0.98;
const SHIP_ROT_SPEED = 3.5; // rad/sec
const BULLET_SPEED = 480;
const BULLET_LIFE = 1.1;
const FIRE_COOLDOWN = 0.18;
const INVINCIBLE_TIME = 3.0;
const BLINK_FREQ = 8; // blinks/sec during invincibility

let nextId = 1;

function makeShape(): number[] {
  const pts = 9 + Math.floor(Math.random() * 4);
  return Array.from({ length: pts }, (_, i) => {
    const t = (i / pts) * Math.PI * 2;
    void t;
    return 0.7 + Math.random() * 0.6;
  });
}

function makeAsteroid(
  size: AsteroidSize,
  pos?: Vec2,
  vel?: Vec2
): Asteroid {
  const r = ASTEROID_RADIUS[size];
  const speed = ASTEROID_SPEED[size] * (0.7 + Math.random() * 0.6);
  const angle = Math.random() * Math.PI * 2;
  const p = pos ?? randomEdgePos(r);
  const v = vel ?? { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed };
  return {
    pos: { ...p },
    vel: { ...v },
    size,
    radius: r,
    angle: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * 2.0,
    shape: makeShape(),
    id: nextId++,
  };
}

function randomEdgePos(r: number): Vec2 {
  const side = Math.floor(Math.random() * 4);
  if (side === 0) return { x: Math.random() * CW, y: -r };
  if (side === 1) return { x: CW + r, y: Math.random() * CH };
  if (side === 2) return { x: Math.random() * CW, y: CH + r };
  return { x: -r, y: Math.random() * CH };
}

function wrap(v: Vec2) {
  if (v.x < 0) v.x += CW;
  if (v.x > CW) v.x -= CW;
  if (v.y < 0) v.y += CH;
  if (v.y > CH) v.y -= CH;
}

function dist(a: Vec2, b: Vec2): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

function makeLevel(level: number): Asteroid[] {
  const count = 3 + level;
  return Array.from({ length: count }, () => makeAsteroid("large"));
}

function initShip(): Ship {
  return {
    pos: { x: CW / 2, y: CH / 2 },
    vel: { x: 0, y: 0 },
    angle: -Math.PI / 2,
    invincible: 0,
    thrustOn: false,
  };
}

// ── Drawing helpers ──────────────────────────────────────────────

function drawShip(ctx: CanvasRenderingContext2D, ship: Ship, time: number) {
  const { pos, angle, invincible, thrustOn } = ship;

  // Blinking during invincibility
  if (invincible > 0) {
    const visible = Math.floor(time * BLINK_FREQ) % 2 === 0;
    if (!visible) return;
  }

  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.rotate(angle);

  // Thrust flame
  if (thrustOn) {
    ctx.beginPath();
    ctx.moveTo(-10, 8);
    ctx.lineTo(-22 - Math.random() * 10, 0);
    ctx.lineTo(-10, -8);
    ctx.closePath();
    ctx.fillStyle = `rgba(255, 140, 0, ${0.6 + Math.random() * 0.4})`;
    ctx.shadowBlur = 12;
    ctx.shadowColor = "#ff8c00";
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // Ship body
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-12, -11);
  ctx.lineTo(-7, 0);
  ctx.lineTo(-12, 11);
  ctx.closePath();
  ctx.strokeStyle = "#00ffee";
  ctx.lineWidth = 2;
  ctx.shadowBlur = 14;
  ctx.shadowColor = "#00ffee";
  ctx.stroke();
  ctx.fillStyle = "rgba(0, 255, 238, 0.08)";
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.restore();
}

function drawAsteroid(ctx: CanvasRenderingContext2D, ast: Asteroid) {
  const { pos, radius, angle, shape } = ast;
  const pts = shape.length;

  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.rotate(angle);

  ctx.beginPath();
  for (let i = 0; i < pts; i++) {
    const a = (i / pts) * Math.PI * 2;
    const r = radius * shape[i];
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();

  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 1.5;
  ctx.shadowBlur = 10;
  ctx.shadowColor = "#aaddff";
  ctx.stroke();
  ctx.fillStyle = "rgba(30,40,60,0.5)";
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.restore();
}

function drawBullet(ctx: CanvasRenderingContext2D, b: Bullet) {
  ctx.beginPath();
  ctx.arc(b.pos.x, b.pos.y, 3, 0, Math.PI * 2);
  ctx.fillStyle = "#ff5500";
  ctx.shadowBlur = 12;
  ctx.shadowColor = "#ff8800";
  ctx.fill();
  ctx.shadowBlur = 0;
}

function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]) {
  for (const p of particles) {
    const alpha = p.life / p.maxLife;
    ctx.beginPath();
    ctx.arc(p.pos.x, p.pos.y, p.radius, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${p.r},${p.g},${p.b},${alpha})`;
    ctx.fill();
  }
}

interface Particle {
  pos: Vec2;
  vel: Vec2;
  life: number;
  maxLife: number;
  radius: number;
  r: number; g: number; b: number;
}

function explode(pos: Vec2, count: number, speed: number, r: number, g: number, b: number): Particle[] {
  return Array.from({ length: count }, () => {
    const a = Math.random() * Math.PI * 2;
    const s = speed * (0.3 + Math.random() * 0.7);
    const life = 0.4 + Math.random() * 0.5;
    return {
      pos: { x: pos.x, y: pos.y },
      vel: { x: Math.cos(a) * s, y: Math.sin(a) * s },
      life,
      maxLife: life,
      radius: 1 + Math.random() * 2,
      r, g, b,
    };
  });
}

// ── Component ────────────────────────────────────────────────────

export default function Asteroids({ onBack }: { onBack: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef(0);

  const stateRef = useRef({
    phase: "start" as Phase,
    ship: initShip(),
    bullets: [] as Bullet[],
    asteroids: [] as Asteroid[],
    particles: [] as Particle[],
    score: 0,
    lives: 3,
    level: 1,
    fireCooldown: 0,
    deathTimer: 0,
    keys: { left: false, right: false, up: false, space: false },
    time: 0,
  });

  const [_displayScore, setDisplayScore] = useState(0);
  const [_displayLives, setDisplayLives] = useState(3);
  const [_displayLevel, setDisplayLevel] = useState(1);
  const [highScore, setHighScore] = useState(() => Number(localStorage.getItem(HS_KEY) ?? 0));
  const [_phase, setPhase] = useState<Phase>("start");

  const syncUI = useCallback(() => {
    const s = stateRef.current;
    setDisplayScore(s.score);
    setDisplayLives(s.lives);
    setDisplayLevel(s.level);
    setPhase(s.phase);
  }, []);

  const startGame = useCallback(() => {
    const s = stateRef.current;
    s.phase = "playing";
    s.ship = initShip();
    s.ship.invincible = INVINCIBLE_TIME;
    s.bullets = [];
    s.particles = [];
    s.score = 0;
    s.lives = 3;
    s.level = 1;
    s.fireCooldown = 0;
    s.deathTimer = 0;
    s.asteroids = makeLevel(1);
    syncUI();
  }, [syncUI]);

  const draw = useCallback((time: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const s = stateRef.current;

    // Background
    ctx.fillStyle = "#05050f";
    ctx.fillRect(0, 0, CW, CH);

    // Stars (static seed pattern)
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    for (let i = 0; i < 80; i++) {
      const sx = ((i * 137 + 31) * 9301 + 49297) % CW;
      const sy = ((i * 97 + 17) * 6673 + 11) % CH;
      ctx.fillRect(sx, sy, 1, 1);
    }

    // Game objects
    for (const ast of s.asteroids) drawAsteroid(ctx, ast);
    for (const b of s.bullets) drawBullet(ctx, b);
    drawParticles(ctx, s.particles);
    if (s.phase === "playing" || s.phase === "dead") {
      drawShip(ctx, s.ship, time);
    }

    // HUD
    ctx.font = "bold 16px monospace";
    ctx.fillStyle = "#00ffee";
    ctx.shadowBlur = 8;
    ctx.shadowColor = "#00ffee";
    ctx.fillText(`SCORE  ${s.score}`, 14, 24);
    ctx.fillStyle = "#888";
    ctx.shadowBlur = 0;
    ctx.fillText(`HI  ${Math.max(s.score, Number(localStorage.getItem(HS_KEY) ?? 0))}`, 14, 44);

    ctx.fillStyle = "#00ffee";
    ctx.shadowBlur = 8;
    ctx.shadowColor = "#00ffee";
    ctx.textAlign = "right";
    ctx.fillText(`LEVEL  ${s.level}`, CW - 14, 24);
    ctx.fillText(`LIVES  ${"♥ ".repeat(s.lives).trim()}`, CW - 14, 44);
    ctx.textAlign = "left";
    ctx.shadowBlur = 0;

    // Overlay messages
    if (s.phase === "start") {
      drawOverlay(ctx, "ASTEROIDS", "SPACE to start  ·  ↑/W thrust  ·  ←/→/A/D rotate  ·  SPACE shoot");
    } else if (s.phase === "gameover") {
      drawOverlay(ctx, "GAME OVER", `Score: ${s.score}    SPACE to play again`);
    }
  }, []);

  function drawOverlay(ctx: CanvasRenderingContext2D, title: string, sub: string) {
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.fillRect(0, 0, CW, CH);
    ctx.textAlign = "center";
    ctx.font = "bold 52px monospace";
    ctx.fillStyle = "#00ffee";
    ctx.shadowBlur = 24;
    ctx.shadowColor = "#00ffee";
    ctx.fillText(title, CW / 2, CH / 2 - 24);
    ctx.font = "16px monospace";
    ctx.fillStyle = "#aaa";
    ctx.shadowBlur = 0;
    ctx.fillText(sub, CW / 2, CH / 2 + 24);
    ctx.textAlign = "left";
  }

  const update = useCallback((dt: number) => {
    const s = stateRef.current;
    s.time += dt;

    if (s.phase === "dead") {
      s.deathTimer -= dt;
      // Update particles & asteroids while dead
      updateParticles(s.particles, dt);
      for (const ast of s.asteroids) {
        ast.pos.x += ast.vel.x * dt;
        ast.pos.y += ast.vel.y * dt;
        ast.angle += ast.spin * dt;
        wrap(ast.pos);
      }
      if (s.deathTimer <= 0) {
        // Respawn
        s.ship = initShip();
        s.ship.invincible = INVINCIBLE_TIME;
        s.phase = "playing";
        syncUI();
      }
      return;
    }

    if (s.phase !== "playing") return;

    const { keys, ship } = s;

    // Rotation
    if (keys.left) ship.angle -= SHIP_ROT_SPEED * dt;
    if (keys.right) ship.angle += SHIP_ROT_SPEED * dt;

    // Thrust
    ship.thrustOn = keys.up;
    if (keys.up) {
      ship.vel.x += Math.cos(ship.angle) * SHIP_ACCEL * dt;
      ship.vel.y += Math.sin(ship.angle) * SHIP_ACCEL * dt;
    }

    // Drag
    ship.vel.x *= Math.pow(SHIP_DRAG, dt * 60);
    ship.vel.y *= Math.pow(SHIP_DRAG, dt * 60);

    // Move ship
    ship.pos.x += ship.vel.x * dt;
    ship.pos.y += ship.vel.y * dt;
    wrap(ship.pos);

    // Invincibility countdown
    if (ship.invincible > 0) ship.invincible -= dt;

    // Fire cooldown
    if (s.fireCooldown > 0) s.fireCooldown -= dt;

    // Shooting
    if (keys.space && s.fireCooldown <= 0) {
      s.fireCooldown = FIRE_COOLDOWN;
      s.bullets.push({
        pos: {
          x: ship.pos.x + Math.cos(ship.angle) * 20,
          y: ship.pos.y + Math.sin(ship.angle) * 20,
        },
        vel: {
          x: ship.vel.x + Math.cos(ship.angle) * BULLET_SPEED,
          y: ship.vel.y + Math.sin(ship.angle) * BULLET_SPEED,
        },
        life: BULLET_LIFE,
      });
    }

    // Move bullets
    for (const b of s.bullets) {
      b.pos.x += b.vel.x * dt;
      b.pos.y += b.vel.y * dt;
      b.life -= dt;
      wrap(b.pos);
    }
    s.bullets = s.bullets.filter((b) => b.life > 0);

    // Move asteroids
    for (const ast of s.asteroids) {
      ast.pos.x += ast.vel.x * dt;
      ast.pos.y += ast.vel.y * dt;
      ast.angle += ast.spin * dt;
      wrap(ast.pos);
    }

    // Bullet-asteroid collisions
    const toRemoveBullets = new Set<Bullet>();
    const toRemoveAsteroids = new Set<number>();
    const toAdd: Asteroid[] = [];

    for (const b of s.bullets) {
      for (const ast of s.asteroids) {
        if (toRemoveAsteroids.has(ast.id)) continue;
        if (dist(b.pos, ast.pos) < ast.radius) {
          toRemoveBullets.add(b);
          toRemoveAsteroids.add(ast.id);
          s.score += ASTEROID_POINTS[ast.size];

          // Particles
          s.particles.push(...explode(ast.pos, 10, 80, 200, 220, 255));

          // Split
          if (ast.size === "large") {
            toAdd.push(...splitAsteroid(ast, "medium"));
          } else if (ast.size === "medium") {
            toAdd.push(...splitAsteroid(ast, "small"));
          }
          break;
        }
      }
    }

    s.bullets = s.bullets.filter((b) => !toRemoveBullets.has(b));
    s.asteroids = s.asteroids.filter((a) => !toRemoveAsteroids.has(a.id));
    s.asteroids.push(...toAdd);

    // Ship-asteroid collision
    if (ship.invincible <= 0) {
      for (const ast of s.asteroids) {
        if (dist(ship.pos, ast.pos) < ast.radius * 0.75) {
          // Death
          s.particles.push(...explode(ship.pos, 20, 120, 0, 255, 238));
          s.lives -= 1;
          if (s.lives <= 0) {
            s.phase = "gameover";
            const hs = Number(localStorage.getItem(HS_KEY) ?? 0);
            if (s.score > hs) {
              localStorage.setItem(HS_KEY, String(s.score));
              setHighScore(s.score);
            }
          } else {
            s.phase = "dead";
            s.deathTimer = 1.5;
          }
          syncUI();
          break;
        }
      }
    }

    // Level complete
    if (s.asteroids.length === 0 && s.phase === "playing") {
      s.level += 1;
      s.asteroids = makeLevel(s.level);
      ship.invincible = INVINCIBLE_TIME;
      syncUI();
    }

    updateParticles(s.particles, dt);
  }, [syncUI]);

  function splitAsteroid(ast: Asteroid, childSize: AsteroidSize): Asteroid[] {
    const speed = ASTEROID_SPEED[childSize] * (0.8 + Math.random() * 0.4);
    const a1 = ast.angle + Math.PI / 4 + Math.random() * 0.5;
    const a2 = ast.angle - Math.PI / 4 - Math.random() * 0.5;
    return [
      makeAsteroid(childSize, { ...ast.pos }, { x: Math.cos(a1) * speed, y: Math.sin(a1) * speed }),
      makeAsteroid(childSize, { ...ast.pos }, { x: Math.cos(a2) * speed, y: Math.sin(a2) * speed }),
    ];
  }

  function updateParticles(particles: Particle[], dt: number) {
    for (const p of particles) {
      p.pos.x += p.vel.x * dt;
      p.pos.y += p.vel.y * dt;
      p.vel.x *= 0.97;
      p.vel.y *= 0.97;
      p.life -= dt;
    }
    // Mutate in place
    const alive = particles.filter((p) => p.life > 0);
    particles.length = 0;
    particles.push(...alive);
  }

  // Game loop
  useEffect(() => {
    let animId: number;
    lastTimeRef.current = performance.now();

    function loop(ts: number) {
      const dt = Math.min((ts - lastTimeRef.current) / 1000, 0.05);
      lastTimeRef.current = ts;
      update(dt);
      draw(ts / 1000);
      animId = requestAnimationFrame(loop);
    }

    animId = requestAnimationFrame(loop);
    rafRef.current = animId;
    return () => cancelAnimationFrame(animId);
  }, [update, draw]);

  // Keyboard
  useEffect(() => {
    function onKey(e: KeyboardEvent, down: boolean) {
      const s = stateRef.current;
      const k = e.key;

      if (down && (k === " " || k === "Spacebar")) {
        if (s.phase === "start" || s.phase === "gameover") {
          startGame();
          return;
        }
      }

      const keys = s.keys;
      if (k === "ArrowLeft" || k === "a" || k === "A") keys.left = down;
      if (k === "ArrowRight" || k === "d" || k === "D") keys.right = down;
      if (k === "ArrowUp" || k === "w" || k === "W") keys.up = down;
      if (k === " " || k === "Spacebar") keys.space = down;

      if (["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"," "].includes(k)) {
        e.preventDefault();
      }
    }

    const down = (e: KeyboardEvent) => onKey(e, true);
    const up = (e: KeyboardEvent) => onKey(e, false);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [startGame]);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        background: "#05050f",
        minHeight: "100vh",
        paddingTop: 20,
        gap: 12,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 20, width: CW }}>
        <button
          onClick={onBack}
          style={{
            background: "none",
            border: "1px solid #333",
            color: "#888",
            cursor: "pointer",
            padding: "6px 14px",
            borderRadius: 6,
            fontSize: 14,
          }}
        >
          ← Back
        </button>
        <span style={{ color: "#00ffee", fontFamily: "monospace", fontSize: 18, letterSpacing: 3, flex: 1, textAlign: "center" }}>
          ASTEROIDS
        </span>
        <span style={{ color: "#555", fontFamily: "monospace", fontSize: 13, minWidth: 80, textAlign: "right" }}>
          HI {highScore}
        </span>
      </div>

      <canvas
        ref={canvasRef}
        width={CW}
        height={CH}
        style={{
          display: "block",
          border: "1px solid #1a1a2e",
          borderRadius: 4,
          boxShadow: "0 0 32px rgba(0,255,238,0.08)",
        }}
      />

      <div style={{ color: "#444", fontFamily: "monospace", fontSize: 12, textAlign: "center" }}>
        ←/→ or A/D rotate &nbsp;·&nbsp; ↑ or W thrust &nbsp;·&nbsp; SPACE shoot
      </div>
    </div>
  );
}
