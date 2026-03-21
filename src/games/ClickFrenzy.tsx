import { useState, useEffect, useCallback } from "react";

interface Upgrade {
  name: string;
  cost: number;
  cps: number;
  count: number;
}

const INITIAL_UPGRADES: Upgrade[] = [
  { name: "Auto Clicker", cost: 10, cps: 1, count: 0 },
  { name: "Robot Arm", cost: 50, cps: 5, count: 0 },
  { name: "Click Factory", cost: 200, cps: 20, count: 0 },
];

export default function ClickFrenzy({ onBack }: { onBack: () => void }) {
  const [score, setScore] = useState(0);
  const [upgrades, setUpgrades] = useState<Upgrade[]>(INITIAL_UPGRADES);
  const [clickPower, setClickPower] = useState(1);

  const totalCps = upgrades.reduce((sum, u) => sum + u.cps * u.count, 0);

  useEffect(() => {
    if (totalCps === 0) return;
    const id = setInterval(() => setScore((s) => s + totalCps), 1000);
    return () => clearInterval(id);
  }, [totalCps]);

  const handleClick = useCallback(() => {
    setScore((s) => s + clickPower);
  }, [clickPower]);

  const buyUpgrade = (index: number) => {
    const u = upgrades[index];
    if (score < u.cost) return;
    setScore((s) => s - u.cost);
    setUpgrades((prev) =>
      prev.map((item, i) =>
        i === index
          ? { ...item, count: item.count + 1, cost: Math.ceil(item.cost * 1.4) }
          : item
      )
    );
  };

  const buyClickPower = () => {
    const cost = clickPower * 15;
    if (score < cost) return;
    setScore((s) => s - cost);
    setClickPower((p) => p + 1);
  };

  return (
    <div style={{ fontFamily: "system-ui", maxWidth: 480, margin: "0 auto", padding: 24, textAlign: "center" }}>
      <button onClick={onBack} style={{ float: "left", cursor: "pointer", padding: "4px 12px" }}>
        ← Back
      </button>
      <h1>🖱️ Click Frenzy</h1>
      <p style={{ fontSize: 32, fontWeight: "bold" }}>{Math.floor(score).toLocaleString()} clicks</p>
      <p style={{ color: "#888" }}>{totalCps} clicks/sec • {clickPower} per click</p>

      <button
        onClick={handleClick}
        style={{
          fontSize: 24, padding: "20px 48px", cursor: "pointer",
          borderRadius: 12, border: "2px solid #333", background: "#ffd700",
          marginBottom: 32,
        }}
      >
        CLICK!
      </button>

      <h2>Upgrades</h2>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <button
          onClick={buyClickPower}
          disabled={score < clickPower * 15}
          style={{ padding: 12, cursor: "pointer", borderRadius: 8, border: "1px solid #ccc" }}
        >
          ⚡ Click Power +1 (cost: {clickPower * 15}) — current: {clickPower}
        </button>
        {upgrades.map((u, i) => (
          <button
            key={u.name}
            onClick={() => buyUpgrade(i)}
            disabled={score < u.cost}
            style={{ padding: 12, cursor: "pointer", borderRadius: 8, border: "1px solid #ccc" }}
          >
            {u.name} — cost: {u.cost} | +{u.cps}/sec | owned: {u.count}
          </button>
        ))}
      </div>
    </div>
  );
}
