/**
 * 保缺口 LTTB (Largest-Triangle-Three-Buckets) 多序列降采样工具
 * - 保留 null/undefined 断点区间，避免长跨度采样把丢包/离线空洞抹平
 * - 按时间跨度自动推荐合理渲染点数，兼顾视觉保真与浏览器流畅度
 */

export function calculateAutoMaxPoints(hours: number, isMobile = false): number {
  const base = isMobile ? 320 : 640;
  if (hours <= 1) return base;
  if (hours <= 6) return Math.round(base * 1.15);
  if (hours <= 24) return Math.round(base * 1.35);
  if (hours <= 168) return Math.round(base * 1.5);
  return Math.round(base * 1.6);
}

interface IndexedRow {
  idx: number;
  time: number;
  score: number | null;
}

function lttbSegment(segment: IndexedRow[], targetCount: number): number[] {
  const n = segment.length;
  if (targetCount >= n || targetCount <= 2) {
    return segment.map((r) => r.idx);
  }

  const sampled: number[] = [segment[0].idx];
  const bucketSize = (n - 2) / (targetCount - 2);
  let a = 0;

  for (let i = 0; i < targetCount - 2; i++) {
    const rangeStart = Math.floor((i + 1) * bucketSize) + 1;
    const rangeEnd = Math.min(Math.floor((i + 2) * bucketSize) + 1, n);
    let avgX = 0;
    let avgY = 0;
    let avgCount = 0;
    for (let j = rangeStart; j < rangeEnd; j++) {
      if (segment[j].score !== null) {
        avgX += segment[j].time;
        avgY += segment[j].score!;
        avgCount++;
      }
    }
    if (avgCount > 0) {
      avgX /= avgCount;
      avgY /= avgCount;
    } else {
      avgX = segment[Math.min(rangeStart, n - 1)].time;
      avgY = 0;
    }

    const bucketStart = Math.floor(i * bucketSize) + 1;
    const bucketEnd = Math.min(Math.floor((i + 1) * bucketSize) + 1, n - 1);

    const pointAX = segment[a].time;
    const pointAY = segment[a].score ?? 0;

    let maxArea = -1;
    let maxIdx = bucketStart;
    for (let j = bucketStart; j < bucketEnd; j++) {
      const pointY = segment[j].score ?? pointAY;
      const area = Math.abs(
        (pointAX - avgX) * (pointY - pointAY) -
          (pointAX - segment[j].time) * (avgY - pointAY)
      );
      if (area > maxArea) {
        maxArea = area;
        maxIdx = j;
      }
    }

    sampled.push(segment[maxIdx].idx);
    a = maxIdx;
  }

  sampled.push(segment[n - 1].idx);
  return sampled;
}

export function lttbDownsamplePreservingGaps<T extends Record<string, any>>(
  rows: T[],
  seriesKeys: string[],
  maxPoints: number
): T[] {
  if (!rows || rows.length <= maxPoints || maxPoints < 4 || !seriesKeys.length) {
    return rows;
  }

  const getTime = (row: T, fallback: number): number => {
    const raw = row.time;
    if (typeof raw === "number") return raw;
    const parsed = new Date(raw).getTime();
    return Number.isFinite(parsed) ? parsed : fallback;
  };

  // 将数据按“是否全序列皆空”切分为连续有效段，同时保留断点边界行
  const segments: IndexedRow[][] = [];
  const forcedIndices = new Set<number>([0, rows.length - 1]);
  let current: IndexedRow[] = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    let sum = 0;
    let validCount = 0;
    let hasNull = false;

    for (const key of seriesKeys) {
      const v = row[key];
      if (typeof v === "number" && Number.isFinite(v)) {
        sum += v;
        validCount++;
      } else if (v === null) {
        hasNull = true;
      }
    }

    // 保留包含丢包断点边界的行，防止丢失 ReferenceLine 断点标记
    if (hasNull && validCount < seriesKeys.length) {
      if (i > 0) forcedIndices.add(i - 1);
      forcedIndices.add(i);
      if (i + 1 < rows.length) forcedIndices.add(i + 1);
    }

    if (validCount === 0) {
      if (current.length > 0) {
        segments.push(current);
        current = [];
      }
      forcedIndices.add(i);
    } else {
      current.push({
        idx: i,
        time: getTime(row, i),
        score: sum / validCount,
      });
    }
  }
  if (current.length > 0) {
    segments.push(current);
  }

  const totalValid = segments.reduce((acc, seg) => acc + seg.length, 0);
  const selected = new Set<number>(forcedIndices);

  if (totalValid > 0) {
    const budget = Math.max(4, maxPoints - Math.min(forcedIndices.size, Math.floor(maxPoints * 0.35)));
    for (const seg of segments) {
      const segTarget = Math.max(
        2,
        Math.round((seg.length / totalValid) * budget)
      );
      for (const idx of lttbSegment(seg, segTarget)) {
        selected.add(idx);
      }
    }
  }

  return Array.from(selected)
    .sort((a, b) => a - b)
    .map((idx) => rows[idx]);
}
