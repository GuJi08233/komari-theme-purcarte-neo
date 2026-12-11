import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, RefreshCw, Activity } from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Brush,
} from "recharts";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@radix-ui/react-label";
import Loading from "@/components/loading";
import Flag from "@/components/sections/Flag";
import { CustomTooltip } from "@/components/ui/tooltip";
import { useNodeData } from "@/contexts/NodeDataContext";
import { useLiveData } from "@/contexts/LiveDataContext";
import { useAppConfig } from "@/config";
import { useLocale } from "@/config/hooks";
import { useTheme } from "@/hooks/useTheme";
import { useIsMobile } from "@/hooks/useMobile";
import type { PingHistoryResponse } from "@/types/node";
import { getMaxPingRetentionHours } from "@/utils/metricRetention";
import { cutPeakValues, interpolateNullsLinear } from "@/utils/RecordHelper";
import {
  calculateAutoMaxPoints,
  lttbDownsamplePreservingGaps,
} from "@/utils/downsample";
import { lableFormatter } from "@/utils/chartHelper";
import { getDisplayNodeName } from "@/utils/privacyHelper";

interface SeriesMeta {
  key: string;
  nodeUuid: string;
  nodeName: string;
  taskId: number;
  taskName: string;
  color: string;
  latestMs: number | null;
  avgMs: number | null;
  lossPct: number;
}

function seriesColor(index: number, total: number): string {
  const hue = (index * 360) / Math.max(total, 1) + 210;
  return `hsl(${Math.round(hue % 360)} 78% 55%)`;
}

const PingOverviewPage = () => {
  const navigate = useNavigate();
  const { nodes, loading: nodesLoading, getPingHistory, getGroups } =
    useNodeData();
  const { liveData } = useLiveData();
  const { publicSettings, enableConnectBreaks, enableCutPeak, pingChartMaxPoints } =
    useAppConfig();
  const { t } = useLocale();
  const { privacyMode } = useTheme();
  const isMobile = useIsMobile();

  const maxPingHours = getMaxPingRetentionHours(publicSettings);
  const timeOptions = useMemo(() => {
    const base = [
      { label: "1小时", hours: 1 },
      { label: "4小时", hours: 4 },
      { label: "1天", hours: 24 },
      { label: "7天", hours: 168 },
      { label: "30天", hours: 720 },
    ];
    return base.filter((o) => o.hours <= maxPingHours);
  }, [maxPingHours]);

  const [hours, setHours] = useState(1);
  const [selectedGroup, setSelectedGroup] = useState("ALL");
  const [nodeFilter, setNodeFilter] = useState("");
  const [selectedNodeIds, setSelectedNodeIds] = useState<string[]>([]);
  const [selectedTaskNames, setSelectedTaskNames] = useState<string[]>([]);
  const [cutPeak, setCutPeak] = useState(enableCutPeak);
  const [connectBreaks, setConnectBreaks] = useState(enableConnectBreaks);
  const [histories, setHistories] = useState<
    Record<string, PingHistoryResponse | null>
  >({});
  const [fetching, setFetching] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

  const groups = useMemo(() => getGroups(), [getGroups]);

  // 默认勾选前 4 台在线节点
  useEffect(() => {
    if (nodes.length === 0 || selectedNodeIds.length > 0) return;
    const online = nodes.filter((n) => liveData?.[n.uuid]?.online);
    const initial = (online.length > 0 ? online : nodes)
      .slice(0, 4)
      .map((n) => n.uuid);
    setSelectedNodeIds(initial);
  }, [nodes, liveData, selectedNodeIds.length]);

  const visibleNodes = useMemo(() => {
    const q = nodeFilter.trim().toLowerCase();
    return nodes.filter((n) => {
      if (selectedGroup !== "ALL") {
        const gs = (n.group || "")
          .split(";")
          .map((g) => g.trim())
          .filter(Boolean);
        if (!gs.includes(selectedGroup)) return false;
      }
      if (q && !n.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [nodes, selectedGroup, nodeFilter]);

  const fetchSelected = useCallback(async () => {
    if (selectedNodeIds.length === 0) {
      setHistories({});
      return;
    }
    setFetching(true);
    try {
      const next: Record<string, PingHistoryResponse | null> = {};
      let cursor = 0;
      const concurrency = 4;

      const worker = async () => {
        while (cursor < selectedNodeIds.length) {
          const uuid = selectedNodeIds[cursor++];
          next[uuid] = await getPingHistory(uuid, hours);
        }
      };

      await Promise.all(
        Array.from(
          { length: Math.min(concurrency, selectedNodeIds.length) },
          () => worker()
        )
      );
      setHistories(next);
    } finally {
      setFetching(false);
    }
  }, [selectedNodeIds, hours, getPingHistory]);

  useEffect(() => {
    fetchSelected();
  }, [fetchSelected, refreshTick]);

  // 收集已选节点的所有监测任务名
  const availableTaskNames = useMemo(() => {
    const set = new Set<string>();
    for (const uuid of selectedNodeIds) {
      const resp = histories[uuid];
      resp?.tasks?.forEach((task) => set.add(task.name));
    }
    return Array.from(set);
  }, [histories, selectedNodeIds]);

  // 默认选中第一个监测任务（避免一次叠加 40 条线太拥挤）
  useEffect(() => {
    if (availableTaskNames.length === 0) return;
    setSelectedTaskNames((prev) => {
      const stillValid = prev.filter((name) =>
        availableTaskNames.includes(name)
      );
      if (stillValid.length > 0) return stillValid;
      return [availableTaskNames[0]];
    });
  }, [availableTaskNames]);

  const { chartData, seriesList } = useMemo(() => {
    const metas: Omit<SeriesMeta, "color">[] = [];
    const grouped: Record<number, Record<string, any>> = {};
    const anchors: number[] = [];
    const toleranceMs = Math.max(5000, Math.min(60_000, hours * 3000));

    for (let nIdx = 0; nIdx < selectedNodeIds.length; nIdx++) {
      const uuid = selectedNodeIds[nIdx];
      const node = nodes.find((n) => n.uuid === uuid);
      const resp = histories[uuid];
      if (!node || !resp || !resp.tasks?.length || !resp.records?.length) {
        continue;
      }
      const displayName = getDisplayNodeName(node.name, privacyMode, nIdx);

      for (const task of resp.tasks) {
        if (!selectedTaskNames.includes(task.name)) continue;
        const key = `${uuid}::${task.id}`;
        const taskRecs = resp.records.filter((r) => r.task_id === task.id);
        let validSum = 0;
        let validCount = 0;
        let lostCount = 0;
        let latestMs: number | null = null;
        let latestTs = -1;

        for (const rec of taskRecs) {
          const ts = new Date(rec.time).getTime();
          if (!Number.isFinite(ts)) continue;
          let anchor: number | null = null;
          for (const a of anchors) {
            if (Math.abs(a - ts) <= toleranceMs) {
              anchor = a;
              break;
            }
          }
          const use = anchor ?? ts;
          if (!grouped[use]) {
            grouped[use] = { time: new Date(use).toISOString() };
            if (anchor === null) anchors.push(use);
          }

          if (rec.value >= 0) {
            grouped[use][key] = rec.value;
            validSum += rec.value;
            validCount++;
            if (ts >= latestTs) {
              latestTs = ts;
              latestMs = rec.value;
            }
          } else {
            grouped[use][key] = null;
            lostCount++;
          }
        }

        const total = validCount + lostCount;
        metas.push({
          key,
          nodeUuid: uuid,
          nodeName: displayName,
          taskId: task.id,
          taskName: task.name,
          latestMs,
          avgMs: validCount > 0 ? validSum / validCount : null,
          lossPct: total > 0 ? (lostCount / total) * 100 : 0,
        });
      }
    }

    const withColor: SeriesMeta[] = metas.map((m, i) => ({
      ...m,
      color: seriesColor(i, metas.length),
    }));

    if (withColor.length === 0) {
      return { chartData: [], seriesList: [] as SeriesMeta[] };
    }

    let rows = Object.values(grouped).sort(
      (a, b) => new Date(a.time).getTime() - new Date(b.time).getTime()
    );
    const keys = withColor.map((s) => s.key);

    if (cutPeak) {
      rows = cutPeakValues(rows, keys);
    }

    const preservedNulls = new Set<string>();
    rows.forEach((d, i) => {
      keys.forEach((k) => {
        if (d[k] === null) preservedNulls.add(`${i}-${k}`);
      });
    });

    rows = interpolateNullsLinear(rows, keys, {
      maxGapMultiplier: 6,
      minCapMs: 2 * 60_000,
      maxCapMs: 30 * 60_000,
    });

    rows.forEach((d, i) => {
      keys.forEach((k) => {
        if (preservedNulls.has(`${i}-${k}`)) d[k] = null;
      });
    });

    const maxPoints =
      pingChartMaxPoints > 0
        ? pingChartMaxPoints
        : calculateAutoMaxPoints(hours, isMobile);
    if (rows.length > maxPoints) {
      rows = lttbDownsamplePreservingGaps(rows, keys, maxPoints);
    }

    const finalRows = rows.map((d) => ({
      ...d,
      time: new Date(d.time).getTime(),
    }));

    return { chartData: finalRows, seriesList: withColor };
  }, [
    selectedNodeIds,
    nodes,
    histories,
    selectedTaskNames,
    privacyMode,
    hours,
    cutPeak,
    pingChartMaxPoints,
    isMobile,
  ]);

  const toggleNode = (uuid: string) => {
    setSelectedNodeIds((prev) =>
      prev.includes(uuid) ? prev.filter((id) => id !== uuid) : [...prev, uuid]
    );
  };

  const toggleTask = (name: string) => {
    setSelectedTaskNames((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]
    );
  };

  if (nodesLoading) {
    return <Loading text={t("homePage.loadingData")} />;
  }

  return (
    <div className="my-4 space-y-4 fade-in text-foreground">
      {/* 顶栏 */}
      <Card className="p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            onClick={() => navigate("/")}>
            <ArrowLeft className="size-4" />
          </Button>
          <Activity className="size-5 text-(--accent-11)" />
          <h1 className="text-lg sm:text-xl font-bold">
            {t("pingOverview.title")}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 flex-wrap">
            {timeOptions.map((opt) => (
              <Button
                key={opt.hours}
                size="sm"
                variant={hours === opt.hours ? "default" : "ghost"}
                onClick={() => setHours(opt.hours)}>
                {opt.label}
              </Button>
            ))}
          </div>
          <Button
            size="sm"
            variant="secondary"
            className="gap-1.5"
            disabled={fetching}
            onClick={() => setRefreshTick((v) => v + 1)}>
            <RefreshCw className={`size-3.5 ${fetching ? "animate-spin" : ""}`} />
            刷新
          </Button>
        </div>
      </Card>

      {/* 选择面板：节点 + 监测点 */}
      <Card className="p-3 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold text-secondary-foreground">
              {t("pingOverview.selectNodes")} ({selectedNodeIds.length})
            </span>
            <Button
              size="sm"
              variant={selectedGroup === "ALL" ? "secondary" : "ghost"}
              className="h-6 px-2 text-xs"
              onClick={() => setSelectedGroup("ALL")}>
              全部
            </Button>
            {groups.map((g) => (
              <Button
                key={g}
                size="sm"
                variant={selectedGroup === g ? "secondary" : "ghost"}
                className="h-6 px-2 text-xs"
                onClick={() => setSelectedGroup(g)}>
                {g}
              </Button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <Input
              type="search"
              placeholder="筛选节点..."
              className="h-7 w-40 text-xs"
              value={nodeFilter}
              onChange={(e) => setNodeFilter(e.target.value)}
            />
            <Button
              size="sm"
              variant="ghost"
              className="h-7 px-2 text-xs"
              onClick={() =>
                setSelectedNodeIds(visibleNodes.slice(0, 12).map((n) => n.uuid))
              }>
              选前12
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="h-7 px-2 text-xs"
              onClick={() => setSelectedNodeIds([])}>
              清空
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto pr-1">
          {visibleNodes.map((node, idx) => {
            const active = selectedNodeIds.includes(node.uuid);
            const online = liveData?.[node.uuid]?.online ?? false;
            return (
              <button
                key={node.uuid}
                type="button"
                onClick={() => toggleNode(node.uuid)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs border transition-all ${
                  active
                    ? "bg-(--accent-a5) border-(--accent-9) font-semibold text-foreground"
                    : "bg-background/35 border-(--accent-4)/40 text-secondary-foreground hover:bg-(--accent-a3)"
                }`}>
                <span
                  className={`size-1.5 rounded-full ${
                    online ? "bg-emerald-500" : "bg-rose-500"
                  }`}
                />
                <Flag flag={node.region} size="4" />
                <span>{getDisplayNodeName(node.name, privacyMode, idx)}</span>
              </button>
            );
          })}
        </div>

        {availableTaskNames.length > 0 && (
          <div className="pt-2 border-t border-(--accent-4)/40 flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-secondary-foreground">
              {t("pingOverview.selectTasks")} ({selectedTaskNames.length})
            </span>
            {availableTaskNames.map((name) => {
              const active = selectedTaskNames.includes(name);
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => toggleTask(name)}
                  className={`px-2.5 py-1 rounded-md text-xs border transition-all ${
                    active
                      ? "bg-(--accent-a5) border-(--accent-9) font-semibold text-foreground"
                      : "bg-background/35 border-(--accent-4)/40 text-secondary-foreground hover:bg-(--accent-a3)"
                  }`}>
                  {name}
                </button>
              );
            })}
            <Button
              size="sm"
              variant="ghost"
              className="h-6 px-2 text-xs ml-auto"
              onClick={() =>
                setSelectedTaskNames(
                  selectedTaskNames.length === availableTaskNames.length
                    ? []
                    : availableTaskNames
                )
              }>
              {selectedTaskNames.length === availableTaskNames.length
                ? "取消全选"
                : "全选监测点"}
            </Button>
          </div>
        )}
      </Card>

      {/* 曲线统计汇总条 */}
      {seriesList.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {seriesList.map((s) => (
            <div
              key={s.key}
              className="purcarte-blur theme-card-style px-3 py-1.5 text-xs flex items-center gap-2 tabular-nums">
              <span
                className="size-2.5 rounded-full shrink-0"
                style={{ backgroundColor: s.color }}
              />
              <span className="font-semibold">
                {s.nodeName} · {s.taskName}
              </span>
              <span className="text-secondary-foreground">
                {s.latestMs !== null ? `${s.latestMs.toFixed(1)}ms` : "--"}
                {s.avgMs !== null ? ` / 均 ${s.avgMs.toFixed(1)}ms` : ""}
                {" | "}
                丢包 {s.lossPct.toFixed(1)}%
              </span>
            </div>
          ))}
        </div>
      )}

      {/* 主图表 */}
      <Card className="relative">
        {fetching && (
          <div className="absolute inset-0 z-10 flex items-center justify-center purcarte-blur rounded-lg">
            <Loading text={t("chart.loadingData")} />
          </div>
        )}
        <CardHeader className="pb-2 flex flex-row flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Switch
                id="overview-smooth"
                checked={cutPeak}
                onCheckedChange={setCutPeak}
              />
              <Label htmlFor="overview-smooth" className="text-xs">
                {t("chart.smooth")}
              </Label>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                id="overview-breaks"
                checked={connectBreaks}
                onCheckedChange={setConnectBreaks}
              />
              <Label htmlFor="overview-breaks" className="text-xs">
                {t("chart.connectBreaks")}
              </Label>
            </div>
          </div>
          <span className="text-xs text-secondary-foreground tabular-nums">
            共 {seriesList.length} 条曲线 · {chartData.length} 个采样点
          </span>
        </CardHeader>
        <CardContent>
          {seriesList.length > 0 && chartData.length > 0 ? (
            <div className="h-[440px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={chartData}
                  margin={{ top: 8, right: 16, bottom: 8, left: 16 }}>
                  <CartesianGrid
                    strokeDasharray="2 4"
                    stroke="var(--theme-line-muted-color)"
                    vertical={false}
                  />
                  <XAxis
                    type="number"
                    dataKey="time"
                    domain={["dataMin", "dataMax"]}
                    scale="time"
                    tick={{ fill: "var(--theme-text-muted-color)", fontSize: 11 }}
                    axisLine={{ stroke: "var(--theme-line-muted-color)" }}
                    tickFormatter={(time) =>
                      new Date(time).toLocaleString([], {
                        month: "2-digit",
                        day: "2-digit",
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    }
                  />
                  <YAxis
                    mirror={true}
                    width={36}
                    tick={{ fill: "var(--theme-text-muted-color)", fontSize: 11 }}
                    axisLine={{ stroke: "var(--theme-line-muted-color)" }}
                    tickFormatter={(v) => `${v}ms`}
                  />
                  <Tooltip
                    cursor={false}
                    content={
                      <CustomTooltip
                        labelFormatter={(v) => lableFormatter(v, hours)}
                      />
                    }
                  />
                  {seriesList.map((s) => (
                    <Line
                      key={s.key}
                      type="monotone"
                      dataKey={s.key}
                      name={`${s.nodeName} · ${s.taskName}`}
                      stroke={s.color}
                      strokeWidth={2}
                      dot={false}
                      isAnimationActive={false}
                      connectNulls={connectBreaks}
                    />
                  ))}
                  <Brush
                    dataKey="time"
                    height={28}
                    stroke="var(--theme-text-muted-color)"
                    fill="var(--accent-a4)"
                    tickFormatter={(time) =>
                      new Date(time).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    }
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-72 flex items-center justify-center text-sm text-secondary-foreground">
              {t("pingOverview.noSelection")}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default PingOverviewPage;
