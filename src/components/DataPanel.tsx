import { useRef, useState } from "react";
import { SAMPLE_CSV, type ParsedData } from "../utils/csv";

interface DataPanelProps {
  csvText: string;
  onCsvChange: (value: string) => void;
  parsed: ParsedData;
  todayOnly: boolean;
  onTodayOnlyChange: (value: boolean) => void;
}

const BAR_COLORS = ["#D9B45B", "#C64B3C", "#7A9E8E", "#E0C9A0", "#5C7A72", "#A63F34", "#B89355", "#466661"];

export default function DataPanel({
  csvText,
  onCsvChange,
  parsed,
  todayOnly,
  onTodayOnlyChange,
}: DataPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [fileError, setFileError] = useState("");

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    setFileError("");
    const name = file.name.toLowerCase();
    if (!name.endsWith(".csv") && file.type !== "text/csv" && file.type !== "text/plain") {
      setFileError(`「${file.name}」不是 CSV 文件，请选择 .csv 或直接用粘贴。`);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => onCsvChange(String(reader.result ?? ""));
    reader.onerror = () => setFileError("读取文件失败，请改用粘贴方式。");
    reader.readAsText(file, "UTF-8");
  };

  return (
    <aside className="data-panel">
      <div className="panel-head">
        <p className="eyebrow">STEP 01 / INPUT</p>
        <h2>导入打分数据</h2>
        <p className="panel-desc">
          把问卷导出的表格内容复制到下方输入框即可，自动识别打分列、只算今天的答卷。
        </p>
      </div>

      <div className="import-actions">
        <button className="outline-button" onClick={() => fileInputRef.current?.click()}>
          选择文件
        </button>
        <button className="outline-button" onClick={() => onCsvChange(SAMPLE_CSV)}>
          载入示例
        </button>
        <input
          ref={fileInputRef}
          type="file"
          className="hidden-input"
          onChange={(event) => {
            handleFile(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </div>
      <p className="mobile-hint">
        手机上若选不到 .csv：直接在问卷结果页长按表格 → 全选复制 → 粘贴到下方输入框，效果一样。
      </p>

      <textarea
        className="csv-input"
        value={csvText}
        onChange={(event) => onCsvChange(event.target.value)}
        placeholder="火锅,烤肉,日料&#10;90,70,60&#10;80,85,50"
        spellCheck={false}
      />

      {parsed.hasDateColumn && (
        <div className="date-filter">
          <label className="date-toggle">
            <input
              type="checkbox"
              checked={todayOnly}
              onChange={(event) => onTodayOnlyChange(event.target.checked)}
            />
            <span>只统计今天的答卷</span>
          </label>
          <span className="date-stat">
            {todayOnly
              ? `已纳入 ${parsed.participants.length}/${parsed.totalRows} 份（跳过 ${parsed.skippedByDate} 份旧答卷）`
              : `全部 ${parsed.totalRows} 份答卷`}
          </span>
        </div>
      )}

      {fileError && <p className="error-note">{fileError}</p>}
      {parsed.error && <p className="error-note">{parsed.error}</p>}

      {parsed.surveyMode && parsed.cleanedCSV && (
        <div className="clean-preview">
          <div className="clean-preview-head">
            <span>已清洗 · 自动提取打分列</span>
            <button
              className="clean-copy"
              onClick={() => navigator.clipboard?.writeText(parsed.cleanedCSV)}
            >
              复制
            </button>
          </div>
          <pre>{parsed.cleanedCSV}</pre>
        </div>
      )}

      <div className="rank-head">
        <span>权重榜</span>
        <span className="rank-sub">
          {parsed.participants.length} 人 · {parsed.odds.length} 项
        </span>
      </div>

      <div className="rank-list">
        {parsed.odds.map((item, index) => (
          <div className="rank-row" key={item.label}>
            <div className="rank-row-top">
              <span className="rank-index">{String(index + 1).padStart(2, "0")}</span>
              <span className="rank-name">{item.label}</span>
              <span className="rank-percent">{(item.probability * 100).toFixed(1)}%</span>
            </div>
            <div className="rank-track">
              <div
                className="rank-fill"
                style={{
                  width: `${item.probability * 100}%`,
                  background: BAR_COLORS[index % BAR_COLORS.length],
                }}
              />
            </div>
            <div className="rank-row-foot">
              累计 {item.total} 分 · {item.voters} 人打分
            </div>
          </div>
        ))}
        {parsed.odds.length === 0 && todayOnly && parsed.skippedByDate > 0 && (
          <p className="rank-empty">
            今天还没有答卷（已跳过 {parsed.skippedByDate} 份旧答卷）。关闭「只统计今天的答卷」可查看全部数据。
          </p>
        )}
        {parsed.odds.length === 0 && !(todayOnly && parsed.skippedByDate > 0) && (
          <p className="rank-empty">导入数据后，这里会显示每个选项的抽中概率。</p>
        )}
      </div>
    </aside>
  );
}
