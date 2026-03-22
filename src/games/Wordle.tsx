import { useCallback, useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { WORDS } from "./wordleWords";
import { VALID_GUESSES } from "./wordleValidGuesses";

type GuessStatus = "correct" | "present" | "absent";
type CellState = GuessStatus | "typing" | "empty";
type GamePhase = "playing" | "won" | "lost";

const WORD_LENGTH = 5;
const MAX_GUESSES = 6;
const STORAGE_KEY = "daily-wordle-progress-v1";
const BASE_DATE_UTC = Date.UTC(2024, 0, 1);
const DAY_MS = 24 * 60 * 60 * 1000;

const KEYBOARD_ROWS: string[][] = [
  ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
  ["A", "S", "D", "F", "G", "H", "J", "K", "L"],
  ["ENTER", "Z", "X", "C", "V", "B", "N", "M", "DEL"],
];

function formatCountdown(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = String(Math.floor(total / 3600)).padStart(2, "0");
  const minutes = String(Math.floor((total % 3600) / 60)).padStart(2, "0");
  const seconds = String(total % 60).padStart(2, "0");
  return `${hours}:${minutes}:${seconds}`;
}

function dayIndexFromKey(key: string) {
  const [year, month, day] = key.split("-").map((chunk) => Number(chunk));
  const todayUtc = Date.UTC(year, month - 1, day);
  return Math.floor((todayUtc - BASE_DATE_UTC) / DAY_MS);
}

function evaluateGuess(guess: string, solution: string): GuessStatus[] {
  const result: GuessStatus[] = Array(WORD_LENGTH).fill("absent");
  const solutionChars = solution.split("");
  const taken = Array(WORD_LENGTH).fill(false);

  // exact matches first
  for (let i = 0; i < WORD_LENGTH; i += 1) {
    if (guess[i] === solution[i]) {
      result[i] = "correct";
      taken[i] = true;
    }
  }

  // partial matches
  for (let i = 0; i < WORD_LENGTH; i += 1) {
    if (result[i] === "correct") continue;
    const letter = guess[i];
    const matchIndex = solutionChars.findIndex((char, idx) => char === letter && !taken[idx]);
    if (matchIndex !== -1) {
      result[i] = "present";
      taken[matchIndex] = true;
    }
  }

  return result;
}

function loadProgress(key: string) {
  if (typeof window === "undefined") return [] as string[];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed?.[key]) ? parsed[key] : [];
  } catch (err) {
    console.error("Failed to read saved progress", err);
    return [];
  }
}

function saveProgress(key: string, guesses: string[]) {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    parsed[key] = guesses;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
  } catch (err) {
    console.error("Failed to save progress", err);
  }
}

export default function Wordle({ onBack }: { onBack: () => void }) {
  const detectedZone = useMemo(
    () => Intl.DateTimeFormat().resolvedOptions().timeZone ?? "UTC",
    []
  );
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const dayKey = useMemo(
    () => now.toLocaleDateString("en-CA"),
    [now]
  );
  const dayIndex = useMemo(() => dayIndexFromKey(dayKey), [dayKey]);
  const answer = useMemo(
    () => WORDS[((dayIndex % WORDS.length) + WORDS.length) % WORDS.length],
    [dayIndex]
  );

  const [gameKey, setGameKey] = useState(dayKey);
  const [guesses, setGuesses] = useState<string[]>(() => loadProgress(dayKey));
  const [phase, setPhase] = useState<GamePhase>(() => {
    if (loadProgress(dayKey).includes(answer)) return "won";
    if (loadProgress(dayKey).length >= MAX_GUESSES) return "lost";
    return "playing";
  });
  const [currentGuess, setCurrentGuess] = useState("");
  const [message, setMessage] = useState("");

  // reset when the calendar day flips while the game is open
  useEffect(() => {
    if (gameKey !== dayKey) {
      const saved = loadProgress(dayKey);
      setGameKey(dayKey);
      setGuesses(saved);
      const nextPhase = saved.includes(answer)
        ? "won"
        : saved.length >= MAX_GUESSES
        ? "lost"
        : "playing";
      setPhase(nextPhase);
      setCurrentGuess("");
      setMessage("");
    }
  }, [gameKey, dayKey, answer]);

  // persist progress
  useEffect(() => {
    saveProgress(gameKey, guesses);
  }, [gameKey, guesses]);

  useEffect(() => {
    if (phase === "playing" && guesses.includes(answer)) {
      setPhase("won");
    }
  }, [phase, guesses, answer]);

  const msToMidnight = useMemo(() => {
    const midnight = new Date(now);
    midnight.setHours(24, 0, 0, 0);
    return midnight.getTime() - now.getTime();
  }, [now]);

  const evaluatedGuesses = useMemo(
    () => guesses.map((guess) => evaluateGuess(guess, answer)),
    [guesses, answer]
  );

  const keyboardStatuses = useMemo(() => {
    const statusMap: Record<string, GuessStatus> = {};
    guesses.forEach((guess, guessIdx) => {
      const evals = evaluatedGuesses[guessIdx];
      guess.split("").forEach((letter, idx) => {
        const nextStatus = evals[idx];
        const prev = statusMap[letter];
        if (nextStatus === "correct" || (nextStatus === "present" && prev !== "correct") || !prev) {
          statusMap[letter] = nextStatus;
        }
      });
    });
    return statusMap;
  }, [guesses, evaluatedGuesses]);

  const handleType = useCallback(
    (letter: string) => {
      if (phase !== "playing") return;
      setCurrentGuess((prev) => {
        if (prev.length >= WORD_LENGTH) return prev;
        return (prev + letter).slice(0, WORD_LENGTH);
      });
      setMessage("");
    },
    [phase]
  );

  const handleDelete = useCallback(() => {
    setCurrentGuess((prev) => (prev.length ? prev.slice(0, -1) : prev));
    setMessage("");
  }, []);

  const handleSubmit = useCallback(() => {
    if (phase !== "playing") return;
    if (currentGuess.length < WORD_LENGTH) {
      setMessage("Need 5 letters");
      return;
    }
    if (!WORDS.includes(currentGuess) && !VALID_GUESSES.includes(currentGuess)) {
      setMessage("Not in word list");
      return;
    }
    const nextGuesses = [...guesses, currentGuess];
    const nextPhase = currentGuess === answer ? "won" : nextGuesses.length === MAX_GUESSES ? "lost" : "playing";
    setGuesses(nextGuesses);
    setPhase(nextPhase);
    setCurrentGuess("");
    if (currentGuess === answer) {
      setMessage(randomCongrats());
    } else if (nextPhase === "lost") {
      setMessage(`The word was ${answer}`);
    } else {
      setMessage("");
    }
  }, [phase, currentGuess, guesses, answer]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const key = event.key.toUpperCase();
      if (key === "ENTER") {
        event.preventDefault();
        handleSubmit();
        return;
      }
      if (key === "BACKSPACE" || key === "DELETE") {
        event.preventDefault();
        handleDelete();
        return;
      }
      if (/^[A-Z]$/.test(key)) {
        event.preventDefault();
        handleType(key);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleType, handleDelete, handleSubmit]);

  const boardRows = Array.from({ length: MAX_GUESSES }, (_, rowIdx) => {
    const submitted = guesses[rowIdx];
    if (submitted) {
      return {
        letters: submitted.split(""),
        states: evaluatedGuesses[rowIdx] as CellState[],
      };
    }
    if (rowIdx === guesses.length) {
      const letters = currentGuess.split("");
      const paddedLetters = Array.from({ length: WORD_LENGTH }, (_, cellIdx) => letters[cellIdx] ?? "");
      const states: CellState[] = Array.from({ length: WORD_LENGTH }, (_, cellIdx) =>
        cellIdx < letters.length ? "typing" : "empty"
      );
      return { letters: paddedLetters, states };
    }
    return {
      letters: Array(WORD_LENGTH).fill(""),
      states: Array(WORD_LENGTH).fill("empty") as CellState[],
    };
  });

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "radial-gradient(circle at top, #1f1b2e, #08070c)",
        color: "#f2f2f5",
        fontFamily: "'Space Grotesk', 'Inter', system-ui, sans-serif",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        padding: "32px 16px 48px",
        gap: 24,
      }}
    >
      <div style={{ width: "100%", maxWidth: 520, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <button
          onClick={onBack}
          style={{
            background: "transparent",
            border: "1px solid #3b334d",
            color: "#b7a7d6",
            padding: "6px 14px",
            borderRadius: 8,
            cursor: "pointer",
          }}
        >
          ← Back
        </button>
        <div style={{ textAlign: "right", fontSize: 12, color: "#8c819f" }}>
          <div>Word #{dayIndex + 1}</div>
          <div>{detectedZone}</div>
        </div>
      </div>

      <div style={{ textAlign: "center" }}>
        <div style={{ fontSize: 32, letterSpacing: 4, fontWeight: 600 }}>WORDLE+</div>
        <div style={{ color: "#9d94ad", marginTop: 6 }}>
          New word in {formatCountdown(msToMidnight)}
        </div>
      </div>

      <div style={{ display: "grid", gap: 8 }}>
        {boardRows.map((row, rowIdx) => (
          <div key={rowIdx} style={{ display: "grid", gridTemplateColumns: `repeat(${WORD_LENGTH}, 1fr)`, gap: 8 }}>
            {row.letters.map((letter, colIdx) => (
              <div key={colIdx} style={cellStyle(row.states[colIdx])}>
                <span>{letter}</span>
              </div>
            ))}
          </div>
        ))}
      </div>

      <div style={{ minHeight: 24, color: phase === "lost" ? "#ff657a" : "#b8f2ff" }}>{message}</div>

      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {KEYBOARD_ROWS.map((row, rowIdx) => (
          <div key={rowIdx} style={{ display: "flex", justifyContent: "center", gap: 6 }}>
            {row.map((key) => (
              <button
                key={key}
                onClick={() => {
                  if (key === "ENTER") handleSubmit();
                  else if (key === "DEL") handleDelete();
                  else handleType(key);
                }}
                style={keyStyle(keyboardStatuses[key])}
              >
                {key}
              </button>
            ))}
          </div>
        ))}
      </div>

      {phase !== "playing" && (
        <div style={{ textAlign: "center", color: phase === "won" ? "#8df7b5" : "#ff9fb3" }}>
          {phase === "won" ? "You solved it!" : `Better luck tomorrow – ${answer}`}
        </div>
      )}
    </div>
  );
}

function cellStyle(state: CellState): CSSProperties {
  const palette: Record<CellState, { bg: string; border: string; color: string }> = {
    correct: { bg: "#569f5d", border: "#6bcb75", color: "#fff" },
    present: { bg: "#b49b27", border: "#d7b63e", color: "#fff" },
    absent: { bg: "#2e2c38", border: "#3f3c4c", color: "#777287" },
    typing: { bg: "#221f2c", border: "#675b87", color: "#d8c7ff" },
    empty: { bg: "#15131c", border: "#2a2538", color: "#2a2538" },
  };
  const { bg, border, color } = palette[state];
  return {
    aspectRatio: "1 / 1",
    borderRadius: 8,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 24,
    fontWeight: 600,
    textTransform: "uppercase",
    background: bg,
    border: `2px solid ${border}`,
    color,
    transition: "background 0.2s, transform 0.2s",
  };
}

function keyStyle(status?: GuessStatus): CSSProperties {
  const colors: Record<GuessStatus, { bg: string; color: string }> = {
    correct: { bg: "#4f9861", color: "#fff" },
    present: { bg: "#b8962a", color: "#fff" },
    absent: { bg: "#3c364a", color: "#a09ab7" },
  };
  const palette = status ? colors[status] : { bg: "#262236", color: "#ddd6f0" };
  return {
    flex: status ? "1" : undefined,
    minWidth: status ? 40 : 32,
    padding: "12px 10px",
    borderRadius: 6,
    border: "none",
    background: palette.bg,
    color: palette.color,
    fontWeight: 600,
    cursor: "pointer",
    fontSize: 14,
    letterSpacing: 1,
  };
}

function randomCongrats() {
  const options = [
    "Genius!",
    "On fire!",
    "Nice work!",
    "Clean sweep!",
    "Locked in!",
    "Chef's kiss!",
  ];
  return options[Math.floor(Math.random() * options.length)];
}
