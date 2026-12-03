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
  hasDateColumn: boolean;
  skippedByDate: number;
  totalRows: number;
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

const MONTHS: Record<string, number> = {
  Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5,
  Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11,
};

function parseDate(value: string): Date | null {
  const named = value.match(/(\d{1,2})[-/ ]([A-Za-z]{3})[-/ ](\d{4})/);
  if (named) {
    const month = MONTHS[named[2]];
    if (month !== undefined) {
      return new Date(Number(named[3]), month, Number(named[1]));
    }
  }
  const numeric = value.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (numeric) {
    return new Date(Number(numeric[1]), Number(numeric[2]) - 1, Number(numeric[3]));
  }
  return null;
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function findDateColumn(header: string[]): number {
  const end = header.findIndex((cell) => cell.includes("结束答题时间"));
  if (end >= 0) return end;
  const start = header.findIndex((cell) => cell.includes("开始答题时间"));
  if (start >= 0) return start;
  return header.findIndex((cell) => cell.includes("时间") || cell.includes("日期"));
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

export function parseScores(text: string, todayOnly = true): ParsedData {
  const empty: ParsedData = {
    participants: [],
    odds: [],
    error: "",
    cleanedCSV: "",
    surveyMode: false,
    hasDateColumn: false,
    skippedByDate: 0,
    totalRows: 0,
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

  const dateCol = surveyMode ? findDateColumn(rows[0]) : -1;
  const hasDateColumn = dateCol >= 0;
  const today = new Date();
  let skippedByDate = 0;

  const participants: string[] = [];
  const totals = new Array<number>(labels.length).fill(0);
  const voterCounts = new Array<number>(labels.length).fill(0);
  const cleanRows: string[][] = [labels];

  for (let r = 1; r < rows.length; r++) {
    const cells = rows[r];
    if (todayOnly && hasDateColumn) {
      const date = parseDate(cells[dateCol] ?? "");
      if (date && !isSameDay(date, today)) {
        skippedByDate += 1;
        continue;
      }
    }
    participants.push(`参与者 ${participants.length + 1}`);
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

  return {
    participants,
    odds,
    error: "",
    cleanedCSV,
    surveyMode,
    hasDateColumn,
    skippedByDate,
    totalRows: rows.length - 1,
  };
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
