export interface OddsItem {
  label: string;
  total: number;
  probability: number;
  voters: number;
}

export interface ParsedData {
  participants: string[];
  odds: OddsItem[];
  error: string;
  cleanedCSV: string;
  surveyMode: boolean;
}

export const SAMPLE_CSV = `火锅,烤肉,日料,披萨,沙拉
90,70,60,40,20
80,85,50,55,30
60,75,95,45,25
100,60,40,30,10
70,80,65,90,35`;

function splitCSV(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  const textWithoutBom = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;

  for (let i = 0; i < textWithoutBom.length; i++) {
    const char = textWithoutBom[i];
    if (char === '"') {
      if (quoted && textWithoutBom[i + 1] === '"') {
        field += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (char === "," && !quoted) {
      row.push(field.trim());
      field = "";
    } else if ((char === "\r" || char === "\n") && !quoted) {
      if (char === "\r" && textWithoutBom[i + 1] === "\n") i++;
      row.push(field.trim());
      if (row.some((value) => value !== "")) rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }
  row.push(field.trim());
  if (row.some((value) => value !== "")) rows.push(row);
  return rows;
}

function parseScore(value: string): number {
  const match = value.match(/-?\d+(?:\.\d+)?/);
  if (!match) return 0;
  const score = Number(match[0]);
  if (!Number.isFinite(score)) return 0;
  return Math.min(100, Math.max(0, Math.round(score)));
}

function extractColumns(header: string[]): { indices: number[]; labels: string[]; surveyMode: boolean } {
  const colonCols = header
    .map((cell, index) => {
      const match = cell.match(/[:：]\s*([^:：]+)$/);
      return match ? { index, label: match[1].trim() } : null;
    })
    .filter((item): item is { index: number; label: string } => item !== null);

  if (colonCols.length > 0) {
    return {
      indices: colonCols.map((item) => item.index),
      labels: colonCols.map((item) => item.label),
      surveyMode: true,
    };
  }

  const indices: number[] = [];
  const labels: string[] = [];
  header.forEach((cell, index) => {
    if (cell !== "") {
      indices.push(index);
      labels.push(cell);
    }
  });
  return { indices, labels, surveyMode: false };
}

export function parseScores(text: string): ParsedData {
  const empty: ParsedData = {
    participants: [],
    odds: [],
    error: "",
    cleanedCSV: "",
    surveyMode: false,
  };
  if (!text.trim()) return empty;

  const rows = splitCSV(text);
  if (rows.length < 2) {
    return { ...empty, error: "至少需要表头 + 一行打分数据。" };
  }

  const { indices, labels, surveyMode } = extractColumns(rows[0]);
  if (labels.length < 2) {
    return {
      ...empty,
      error: surveyMode
        ? "识别到问卷格式，但需要至少 2 个带冒号的打分列（如「题目:选项名」）。"
        : "至少需要 2 个选项列，每列一个选项。",
      surveyMode,
    };
  }

  const participants: string[] = [];
  const totals = new Array<number>(labels.length).fill(0);
  const voterCounts = new Array<number>(labels.length).fill(0);
  const cleanRows: string[][] = [labels];

  for (let r = 1; r < rows.length; r++) {
    const cells = rows[r];
    participants.push(`参与者 ${r}`);
    const cleanRow: string[] = [];
    for (let c = 0; c < indices.length; c++) {
      const value = cells[indices[c]] ?? "";
      const score = parseScore(value);
      totals[c] += score;
      if (value !== "") voterCounts[c] += 1;
      cleanRow.push(String(score));
    }
    cleanRows.push(cleanRow);
  }

  const cleanedCSV = cleanRows.map((row) => row.join(",")).join("\n");
  const sum = totals.reduce((acc, value) => acc + value, 0);
  const odds: OddsItem[] = labels.map((label, index) => ({
    label,
    total: totals[index],
    probability: sum > 0 ? totals[index] / sum : 1 / labels.length,
    voters: voterCounts[index],
  }));

  return { participants, odds, error: "", cleanedCSV, surveyMode };
}

export function pickWinnerIndex(odds: OddsItem[]): number {
  const random = Math.random();
  let cumulative = 0;
  for (let i = 0; i < odds.length; i++) {
    cumulative += odds[i].probability;
    if (random <= cumulative) return i;
  }
  return odds.length - 1;
}
