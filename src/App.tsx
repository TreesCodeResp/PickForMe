import { useMemo, useRef, useState } from "react";
import DataPanel from "./components/DataPanel";
import Wheel from "./components/Wheel";
import { parseScores, pickWinnerIndex, SAMPLE_CSV } from "./utils/csv";

export default function App() {
  const [csvText, setCsvText] = useState(SAMPLE_CSV);
  const [todayOnly, setTodayOnly] = useState(true);
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [winnerIndex, setWinnerIndex] = useState<number | null>(null);
  const pendingWinner = useRef<number | null>(null);
  const lockedRotation = useRef(0);

  const parsed = useMemo(() => parseScores(csvText, todayOnly), [csvText, todayOnly]);

  const handleSpin = () => {
    if (spinning || parsed.odds.length === 0) return;
    const index = pickWinnerIndex(parsed.odds);
    const cumulative = parsed.odds
      .slice(0, index)
      .reduce((sum, item) => sum + item.probability, 0);
    const midAngle = (cumulative + parsed.odds[index].probability / 2) * 360;
    const current = lockedRotation.current % 360;
    const target = ((360 - (midAngle % 360)) % 360 + 360 - current) % 360;
    const nextRotation = lockedRotation.current + 360 * 6 + target;

    pendingWinner.current = index;
    lockedRotation.current = nextRotation;
    setWinnerIndex(null);
    setSpinning(true);
    setRotation(nextRotation);
  };

  const handleSpinEnd = () => {
    if (!spinning) return;
    setSpinning(false);
    setWinnerIndex(pendingWinner.current);
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-brand">
          <span className="brand-mark">◆</span>
          <span className="brand-name">PICK FOR ME</span>
        </div>
        <div className="topbar-note">
          <span className="topbar-line" />
          <span>群体决策 · 加权抽取</span>
        </div>
      </header>

      <div className="hero-strip">
        <div className="hero-title-wrap">
          <h1 className="hero-title">
            选择困难？
            <span>交给概率。</span>
          </h1>
          <p className="hero-desc">
            每个人给选项打 0–100 分，分数汇总成概率，
            <br />
            轮盘一转，答案自然浮现。
          </p>
        </div>
        <div className="hero-index" aria-hidden="true">
          <span>NO.</span>
          <strong>01</strong>
        </div>
      </div>

      <main className="layout-grid">
        <DataPanel
          csvText={csvText}
          onCsvChange={setCsvText}
          parsed={parsed}
          todayOnly={todayOnly}
          onTodayOnlyChange={setTodayOnly}
        />
        <Wheel
          odds={parsed.odds}
          rotation={rotation}
          spinning={spinning}
          winnerIndex={winnerIndex}
          onSpin={handleSpin}
          onSpinEnd={handleSpinEnd}
        />
      </main>

      <footer className="footer-strip">
        <span>HOW IT WORKS</span>
        <span className="footer-dot">◆</span>
        <span>总分 ÷ 所有选项总分 = 抽中概率</span>
        <span className="footer-dot">◆</span>
        <span>数据仅在本地浏览器处理</span>
      </footer>
    </div>
  );
}
