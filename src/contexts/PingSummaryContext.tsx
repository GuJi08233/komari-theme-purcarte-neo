import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { apiService } from "@/services/api";
import { useNodeData } from "@/contexts/NodeDataContext";
import { useAppConfig } from "@/config";
import type { PingHistoryResponse, PingTask } from "@/types/node";

export type BucketStatus = "ok" | "slow" | "bad" | "loss" | "empty";

export interface PingBucket {
  status: BucketStatus;
  avgMs: number | null;
  lossPct: number;
  count: number;
  startTs: number;
  endTs: number;
}

export interface PingLaneSummary {
  taskId: number;
  taskName: string;
  shortLabel: string;
  latestMs: number | null;
  avgMs: number | null;
  lossPct: number;
  buckets: PingBucket[];
}

export interface NodePingSummary {
  lanes: PingLaneSummary[];
  updatedAt: number;
}

interface PingSummaryContextType {
  summaries: Record<string, NodePingSummary>;
  loading: boolean;
  refreshSummaries: () => void;
}

const PingSummaryContext = createContext<PingSummaryContextType>({
  summaries: {},
  loading: false,
  refreshSummaries: () => {},
});

const BUCKET_COUNT = 24;
const MAX_LANES = 3;
const CONCURRENCY = 4;
const REFRESH_MS = 60_000;

function abbreviateCarrier(name: string): string {
  const n = name.trim();
  if (/电信|telecom|\bct\b/i.test(n)) return "电";
  if (/联通|unicom|\bcu\b/i.test(n)) return "联";
  if (/移动|mobile|\bcm\b/i.test(n)) return "移";
  if (/教育|cernet/i.test(n)) return "教";
  // 去掉常见城市前缀后取前 2 个字符
  const stripped = n.replace(/^(北京|上海|广州|深圳|成都|杭州|南京|武汉|重庆|香港|日本|新加坡|美国)/, "").trim();
  return (stripped || n).slice(0, 2);
}

function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

function buildNodePingSummary(
  resp: PingHistoryResponse | null,
  hours: number
): NodePingSummary | null {
  if (!resp || !Array.isArray(resp.tasks) || resp.tasks.length === 0) {
    return null;
  }

  const records = Array.isArray(resp.records) ? resp.records : [];
  const sortedTasks: PingTask[] = [...resp.tasks]
    .sort((a, b) => {
      const wa = typeof a.weight === "number" ? a.weight : a.id;
      const wb = typeof b.weight === "number" ? b.weight : b.id;
      return wa !== wb ? wa - wb : a.id - b.id;
    })
    .slice(0, MAX_LANES);

  if (sortedTasks.length === 0) return null;

  // 锚定到最新样本时间戳，避免服务端/本地时钟微小偏差导致尾部空白
  let endTs = Date.now();
  if (records.length > 0) {
    let maxRecTs = 0;
    for (const r of records) {
      const ts = new Date(r.time).getTime();
      if (Number.isFinite(ts) && ts > maxRecTs) maxRecTs = ts;
    }
    if (maxRecTs > 0) endTs = maxRecTs;
  }

  const spanMs = Math.max(1, hours) * 3600_000;
  const startTs = endTs - spanMs;
  const bucketMs = spanMs / BUCKET_COUNT;

  const lanes: PingLaneSummary[] = sortedTasks.map((task) => {
    const taskRecs = records.filter((r) => r.task_id === task.id);
    const validAll: number[] = [];
    let lostAll = 0;
    let latestMs: number | null = null;
    let latestTs = -1;

    const bucketVals: number[][] = Array.from({ length: BUCKET_COUNT }, () => []);
    const bucketLost: number[] = new Array(BUCKET_COUNT).fill(0);
    const bucketTotal: number[] = new Array(BUCKET_COUNT).fill(0);

    for (const r of taskRecs) {
      const ts = new Date(r.time).getTime();
      if (!Number.isFinite(ts) || ts < startTs || ts > endTs + bucketMs) continue;
      const idx = Math.min(
        BUCKET_COUNT - 1,
        Math.max(0, Math.floor((ts - startTs) / bucketMs))
      );
      bucketTotal[idx]++;
      if (r.value >= 0) {
        bucketVals[idx].push(r.value);
        validAll.push(r.value);
        if (ts >= latestTs) {
          latestTs = ts;
          latestMs = r.value;
        }
      } else {
        bucketLost[idx]++;
        lostAll++;
      }
    }

    const baseMedian = median(validAll);
    const avgAll =
      validAll.length > 0
        ? validAll.reduce((s, v) => s + v, 0) / validAll.length
        : null;
    const totalCount = validAll.length + lostAll;
    const lossPctAll = totalCount > 0 ? (lostAll / totalCount) * 100 : 0;

    const buckets: PingBucket[] = Array.from({ length: BUCKET_COUNT }, (_, i) => {
      const bStart = startTs + i * bucketMs;
      const bEnd = bStart + bucketMs;
      const count = bucketTotal[i];
      if (count === 0) {
        return {
          status: "empty",
          avgMs: null,
          lossPct: 0,
          count: 0,
          startTs: bStart,
          endTs: bEnd,
        };
      }
      const vals = bucketVals[i];
      const lossPct = (bucketLost[i] / count) * 100;
      const avgMs =
        vals.length > 0
          ? vals.reduce((s, v) => s + v, 0) / vals.length
          : null;

      let status: BucketStatus = "ok";
      if (lossPct >= 60 || avgMs === null) {
        status = "loss";
      } else if (
        lossPct >= 40 ||
        (baseMedian > 0 && avgMs >= baseMedian * 1.6)
      ) {
        status = "bad";
      } else if (
        lossPct >= 20 ||
        (baseMedian > 0 && avgMs >= baseMedian * 1.25)
      ) {
        status = "slow";
      }

      return {
        status,
        avgMs,
        lossPct,
        count,
        startTs: bStart,
        endTs: bEnd,
      };
    });

    return {
      taskId: task.id,
      taskName: task.name,
      shortLabel: abbreviateCarrier(task.name),
      latestMs,
      avgMs: avgAll,
      lossPct: lossPctAll,
      buckets,
    };
  });

  return {
    lanes,
    updatedAt: Date.now(),
  };
}

export function PingSummaryProvider({ children }: { children: ReactNode }) {
  const { nodes } = useNodeData();
  const { enableCardPingStrip, cardPingStripHours } = useAppConfig();
  const [summaries, setSummaries] = useState<Record<string, NodePingSummary>>(
    {}
  );
  const [loading, setLoading] = useState(false);
  const [tick, setTick] = useState(0);
  const inFlightRef = useRef(false);

  const clampedHours = Math.max(
    1,
    Math.min(12, Number(cardPingStripHours) || 2)
  );

  const nodeUuidsKey = useMemo(
    () => nodes.map((n) => n.uuid).join(","),
    [nodes]
  );

  useEffect(() => {
    if (!enableCardPingStrip || nodes.length === 0) {
      return;
    }

    let cancelled = false;

    const fetchAll = async () => {
      if (inFlightRef.current || document.hidden) return;
      inFlightRef.current = true;
      setLoading(true);

      try {
        const uuids = nodes.map((n) => n.uuid);
        const next: Record<string, NodePingSummary> = {};
        let cursor = 0;

        const worker = async () => {
          while (cursor < uuids.length && !cancelled) {
            const uuid = uuids[cursor++];
            try {
              const resp = await apiService.getPingHistory(uuid, clampedHours);
              const built = buildNodePingSummary(resp, clampedHours);
              if (built) {
                next[uuid] = built;
              }
            } catch {
              // 单节点拉取失败不影响其他节点
            }
          }
        };

        await Promise.all(
          Array.from({ length: Math.min(CONCURRENCY, uuids.length) }, () =>
            worker()
          )
        );

        if (!cancelled) {
          setSummaries((prev) => ({ ...prev, ...next }));
        }
      } finally {
        inFlightRef.current = false;
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchAll();
    const timer = setInterval(fetchAll, REFRESH_MS);
    const onVis = () => {
      if (!document.hidden) fetchAll();
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      cancelled = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVis);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enableCardPingStrip, clampedHours, nodeUuidsKey, tick]);

  const value = useMemo(
    () => ({
      summaries,
      loading,
      refreshSummaries: () => setTick((t) => t + 1),
    }),
    [summaries, loading]
  );

  return (
    <PingSummaryContext.Provider value={value}>
      {children}
    </PingSummaryContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function usePingSummary() {
  return useContext(PingSummaryContext);
}
