import { useMemo } from "react";
import type { OddsItem } from "../utils/csv";

interface WheelProps {
  odds: OddsItem[];
  rotation: number;
  spinning: boolean;
  winnerIndex: number | null;
  onSpin: () => void;
  onSpinEnd: () => void;
}

const PALETTE = ["#D9B45B", "#C64B3C", "#7A9E8E", "#E0C9A0", "#5C7A72", "#A63F34", "#B89355", "#466661"];

function polarToCartesian(cx: number, cy: number, r: number, angleInDegrees: number) {
  const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(angleInRadians),
    y: cy + r * Math.sin(angleInRadians),
  };
}

function describeSlice(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArcFlag} 0 ${end.x} ${end.y} Z`;
}

function readableAngle(angle: number) {
  return angle > 90 && angle < 270 ? angle - 180 : angle;
}

export default function Wheel({ odds, rotation, spinning, winnerIndex, onSpin, onSpinEnd }: WheelProps) {
  const slices = useMemo(() => {
    let cursor = 0;
    return odds.map((item, index) => {
      const start = cursor;
      const sweep = item.probability * 360;
      cursor += sweep;
      return { ...item, index, start, end: cursor, mid: start + sweep / 2 };
    });
  }, [odds]);

  const winner = winnerIndex !== null ? odds[winnerIndex] : null;

  return (
    <section className="wheel-stage">
      <div className="wheel-stage-top">
        <div>
          <p className="eyebrow">THE DECISION ENGINE</p>
          <h2>让概率替你拍板</h2>
        </div>
        <div className="stage-meta">
          <span className="stage-meta-label">候选</span>
          <span className="stage-meta-value">{String(odds.length).padStart(2, "0")}</span>
        </div>
      </div>

      <div className="wheel-area">
        <div className="wheel-decoration wheel-decoration-left" aria-hidden="true" />
        <div className="wheel-decoration wheel-decoration-right" aria-hidden="true" />

        <div className="wheel-wrap">
          <div className="wheel-pointer" aria-hidden="true" />
          <svg viewBox="0 0 400 400" className="wheel-svg" role="img" aria-label="加权概率轮盘">
            <g
              className="wheel-rotor"
              onTransitionEnd={onSpinEnd}
              style={{
                transform: `rotate(${rotation}deg)`,
                transformOrigin: "200px 200px",
                transition: spinning ? "transform 4.6s cubic-bezier(0.12, 0.72, 0.08, 1)" : "none",
              }}
            >
              {slices.map((slice) => (
                <g key={slice.label}>
                  <path
                    d={describeSlice(200, 200, 178, slice.start, slice.end)}
                    fill={PALETTE[slice.index % PALETTE.length]}
                    stroke="#14110F"
                    strokeWidth="2.5"
                    className={winnerIndex === slice.index ? "slice winner-slice" : "slice"}
                  />
                  <text
                    x={polarToCartesian(200, 200, 118, slice.mid).x}
                    y={polarToCartesian(200, 200, 118, slice.mid).y}
                    transform={`rotate(${readableAngle(slice.mid)} ${polarToCartesian(200, 200, 118, slice.mid).x} ${polarToCartesian(200, 200, 118, slice.mid).y})`}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    className="slice-label"
                  >
                    {slice.label.length > 7 ? `${slice.label.slice(0, 6)}…` : slice.label}
                  </text>
                  <text
                    x={polarToCartesian(200, 200, 148, slice.mid).x}
                    y={polarToCartesian(200, 200, 148, slice.mid).y}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    className="slice-percent"
                  >
                    {Math.round(slice.probability * 100)}%
                  </text>
                </g>
              ))}
            </g>
            <circle cx="200" cy="200" r="186" fill="none" stroke="#D9B45B" strokeWidth="3" />
            <circle cx="200" cy="200" r="192" fill="none" stroke="#D9B45B" strokeWidth="1" opacity="0.45" />
            <circle cx="200" cy="200" r="38" fill="#14110F" stroke="#D9B45B" strokeWidth="3" />
            <circle cx="200" cy="200" r="30" fill="none" stroke="#D9B45B" strokeWidth="1" opacity="0.5" />
            <text x="200" y="196" textAnchor="middle" className="hub-text-top">PICK</text>
            <text x="200" y="214" textAnchor="middle" className="hub-text-bottom">FOR ME</text>
          </svg>
        </div>
      </div>

      <div className="spin-panel">
        <button className="spin-button" onClick={onSpin} disabled={spinning || odds.length === 0}>
          <span className="spin-button-icon" aria-hidden="true">◆</span>
          {spinning ? "转动中…" : winner ? "再抽一次" : "开始抽取"}
        </button>
        <div className={`result-slot ${winner ? "result-slot-active" : ""}`}>
          <span className="result-label">本次结果</span>
          <strong className="result-value">{winner ? winner.label : "—"}</strong>
          {winner && (
            <span className="result-chance">
              概率 {Math.round(winner.probability * 100)}% · 累计 {winner.total} 分
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
