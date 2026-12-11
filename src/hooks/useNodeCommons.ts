import { useMemo, useState } from "react";
import { formatPrice } from "@/utils";
import type { NodeData } from "@/types/node";
import type { RpcNodeStatus } from "@/types/rpc";
import { useNodeData } from "@/contexts/NodeDataContext";
import { useLiveData } from "@/contexts/LiveDataContext";
import type { NodeDataContextType } from "@/contexts/NodeDataContext";
import type { LiveDataContextType } from "@/contexts/LiveDataContext";
import { useLocale, useAppConfig } from "@/config/hooks";
import { useTheme } from "@/hooks/useTheme";
import { useFinance } from "@/contexts/FinanceContext";
import {
  DEFAULT_ADVANCED_FILTER,
  matchesAdvancedFilter,
  matchesTextQuery,
  type AdvancedFilterState,
} from "@/types/searchFilter";
import {
  computeDaysLeft,
  computeNodeTrafficPercentage,
  evaluateNodeAlert,
} from "@/utils/alertHelper";
import { calcFleetFinance, calcNodeFinance } from "@/utils/financeUtils";
import type { SortKey } from "@/components/sections/StatsBar/types";

type SortOrder = "asc" | "desc";

export const useNodeListCommons = (
  searchTerm: string,
  advancedFilter: AdvancedFilterState = DEFAULT_ADVANCED_FILTER
) => {
  const {
    nodes: staticNodes,
    loading,
    getGroups,
  } = useNodeData() as NodeDataContextType;
  const { liveData } = useLiveData() as LiveDataContextType;
  const { t } = useLocale();
  const {
    isOfflineNodesBehind,
    defaultSelectedGroup,
    enablePinNodes,
    alertWarnThreshold,
    alertExpiryDays,
    freeTag,
  } = useAppConfig();
  const { pinnedUuids } = useTheme();
  const { currency, excludeFree, ratesToCny } = useFinance();

  const [selectedGroup, setSelectedGroup] = useState(
    defaultSelectedGroup || t("group.all")
  );
  const [sortKey, setSortKey] = useState<SortKey>(null);
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");

  const handleSort = (key: SortKey, explicitDirection?: SortOrder) => {
    if (key === null) {
      setSortKey(null);
      setSortOrder("desc");
      return;
    }
    if (explicitDirection && sortKey !== key) {
      setSortKey(key);
      setSortOrder(explicitDirection);
    } else if (sortKey === key) {
      setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortOrder("desc");
    }
  };

  const combinedNodes = useMemo(() => {
    if (!staticNodes) return [];
    return staticNodes.map((node: NodeData) => {
      const stats = liveData ? liveData[node.uuid] : undefined;
      return {
        ...node,
        stats,
      };
    });
  }, [staticNodes, liveData]);

  const groups = useMemo(
    () => [t("group.all"), ...getGroups()],
    [getGroups, t]
  );

  // 全局告警列表（用于顶栏 "N 台需关注" 胶囊）
  const globalAlertUuids = useMemo(() => {
    return combinedNodes
      .filter(
        (node) =>
          evaluateNodeAlert(
            node,
            node.stats,
            alertWarnThreshold,
            alertExpiryDays
          ).severity > 0
      )
      .map((n) => n.uuid);
  }, [combinedNodes, alertWarnThreshold, alertExpiryDays]);

  const filteredNodes = useMemo(() => {
    const filterCtx = {
      pinnedUuids,
      warnThreshold: alertWarnThreshold,
      expiryDays: alertExpiryDays,
      freeTag,
      ratesToCny,
    };

    const nodes = combinedNodes
      .filter((node) => {
        if (selectedGroup === t("group.all")) return true;
        const nodeGroups = (node.group || "")
          .split(";")
          .map((g) => g.trim())
          .filter(Boolean);
        return nodeGroups.includes(selectedGroup);
      })
      .filter((node) => matchesTextQuery(node, searchTerm))
      .filter((node) =>
        matchesAdvancedFilter(node, node.stats, advancedFilter, filterCtx)
      );

    const hasPins = enablePinNodes && pinnedUuids.length > 0;
    if (hasPins || isOfflineNodesBehind || sortKey) {
      nodes.sort((a, b) => {
        // 1. 置顶节点始终最优先
        if (hasPins) {
          const aPinIdx = pinnedUuids.indexOf(a.uuid);
          const bPinIdx = pinnedUuids.indexOf(b.uuid);
          const aPinned = aPinIdx !== -1;
          const bPinned = bPinIdx !== -1;
          if (aPinned !== bPinned) return aPinned ? -1 : 1;
          if (aPinned && bPinned && aPinIdx !== bPinIdx) {
            return aPinIdx - bPinIdx;
          }
        }

        // 2. 离线节点置后
        if (isOfflineNodesBehind) {
          const aOnline = a.stats?.online || false;
          const bOnline = b.stats?.online || false;
          if (aOnline !== bOnline) {
            return aOnline ? -1 : 1;
          }
        }

        // 3. 指标排序
        if (sortKey) {
          const getSortValue = (n: NodeData & { stats?: RpcNodeStatus }) => {
            switch (sortKey) {
              case "trafficUp":
                return Number(n.stats?.net_total_up || 0);
              case "trafficDown":
                return Number(n.stats?.net_total_down || 0);
              case "speedUp":
                return Number(n.stats?.net_out || 0);
              case "speedDown":
                return Number(n.stats?.net_in || 0);
              case "cpu":
                return n.stats?.online ? Number(n.stats.cpu || 0) : -1;
              case "mem":
                return n.stats?.online && n.mem_total > 0
                  ? (n.stats.ram / n.mem_total) * 100
                  : -1;
              case "price":
                return calcNodeFinance(n, currency, ratesToCny, freeTag)
                  .cyclePriceConverted;
              default:
                return 0;
            }
          };

          const aValue = getSortValue(a);
          const bValue = getSortValue(b);
          if (aValue !== bValue) {
            return sortOrder === "asc" ? aValue - bValue : bValue - aValue;
          }
        }

        return a.weight - b.weight;
      });
    }

    return nodes;
  }, [
    combinedNodes,
    selectedGroup,
    searchTerm,
    advancedFilter,
    sortKey,
    sortOrder,
    t,
    isOfflineNodesBehind,
    enablePinNodes,
    pinnedUuids,
    alertWarnThreshold,
    alertExpiryDays,
    freeTag,
    currency,
    ratesToCny,
  ]);

  const stats = useMemo(() => {
    const fleetFin = calcFleetFinance(
      filteredNodes,
      currency,
      ratesToCny,
      excludeFree,
      freeTag
    );
    const alertUuids = filteredNodes
      .filter(
        (n) =>
          evaluateNodeAlert(n, n.stats, alertWarnThreshold, alertExpiryDays)
            .severity > 0
      )
      .map((n) => n.uuid);

    return {
      onlineCount: filteredNodes.filter((n) => n.stats?.online).length,
      totalCount: filteredNodes.length,
      uniqueRegions: new Set(filteredNodes.map((n) => n.region)).size,
      totalTrafficUp: filteredNodes.reduce(
        (acc, node) => acc + (node.stats?.net_total_up || 0),
        0
      ),
      totalTrafficDown: filteredNodes.reduce(
        (acc, node) => acc + (node.stats?.net_total_down || 0),
        0
      ),
      currentSpeedUp: filteredNodes.reduce(
        (acc, node) => acc + (node.stats?.net_out || 0),
        0
      ),
      currentSpeedDown: filteredNodes.reduce(
        (acc, node) => acc + (node.stats?.net_in || 0),
        0
      ),
      totalValue: fleetFin.totalValue,
      remainingValue: fleetFin.remainingValue,
      monthlyExpense: fleetFin.monthlyExpense,
      financeCurrency: currency,
      alertCount: alertUuids.length,
      alertUuids,
    };
  }, [
    filteredNodes,
    currency,
    ratesToCny,
    excludeFree,
    freeTag,
    alertWarnThreshold,
    alertExpiryDays,
  ]);

  return {
    loading,
    groups,
    combinedNodes,
    filteredNodes,
    stats,
    globalAlertUuids,
    selectedGroup,
    setSelectedGroup,
    handleSort,
    sortKey,
    sortOrder,
  };
};

export const useNodeCommons = (node: NodeData & { stats?: RpcNodeStatus }) => {
  const { stats } = node;
  const { t } = useLocale();
  const { alertWarnThreshold, alertExpiryDays } = useAppConfig();
  const isOnline = stats ? stats.online : false;
  const price = formatPrice(node.price, node.currency, node.billing_cycle);

  const cpuUsage = stats && isOnline ? stats.cpu : 0;
  const memUsage =
    stats && isOnline && node.mem_total > 0
      ? (stats.ram / node.mem_total) * 100
      : 0;
  const swapUsage =
    stats && isOnline && node.swap_total > 0
      ? (stats.swap / node.swap_total) * 100
      : 0;
  const diskUsage =
    stats && isOnline && node.disk_total > 0
      ? (stats.disk / node.disk_total) * 100
      : 0;

  const load =
    stats && isOnline
      ? `${stats.load.toFixed(2)} | ${stats.load5.toFixed(
          2
        )} | ${stats.load15.toFixed(2)}`
      : t("node.notAvailable");

  const daysLeft = computeDaysLeft(node);

  type DaysLeftStatus = "none" | "expired" | "longTerm" | "normal";
  let daysLeftStatus: DaysLeftStatus = "none";
  let daysLeftPercentage = 0;
  let daysLeftText: string | null = null;

  if (daysLeft !== null) {
    if (daysLeft < 0) {
      daysLeftStatus = "expired";
      daysLeftPercentage = 0;
      daysLeftText = t("node.expired");
    } else if (daysLeft > 36500) {
      daysLeftStatus = "longTerm";
      daysLeftPercentage = 100;
      daysLeftText = t("node.longTerm");
    } else {
      daysLeftStatus = "normal";
      daysLeftText = t("node.daysLeft", { daysLeft: daysLeft });
      const cycle =
        node.billing_cycle && node.billing_cycle > 0 ? node.billing_cycle : 30;
      daysLeftPercentage = Math.max(0, Math.min(100, (daysLeft / cycle) * 100));
    }
  }

  const expired_at =
    daysLeft !== null && daysLeft > 36500
      ? t("node.longTerm")
      : node.expired_at && new Date(node.expired_at).getTime() > 0
      ? new Date(node.expired_at).toLocaleDateString(undefined, {
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        })
      : t("node.notSet");

  const hasPriceTag = Boolean(price);
  const tagList = [
    ...(price ? [price] : []),
    ...(typeof node.tags === "string"
      ? node.tags
          .split(";")
          .map((tag) => tag.trim())
          .filter(Boolean)
      : []),
  ];

  const trafficPercentage = useMemo(
    () => computeNodeTrafficPercentage(node, stats),
    [node, stats]
  );

  const alertInfo = useMemo(
    () =>
      evaluateNodeAlert(node, stats, alertWarnThreshold, alertExpiryDays),
    [node, stats, alertWarnThreshold, alertExpiryDays]
  );

  return {
    stats,
    isOnline,
    hasPriceTag,
    tagList,
    cpuUsage,
    memUsage,
    swapUsage,
    diskUsage,
    load,
    expired_at,
    trafficPercentage,
    daysLeftStatus,
    daysLeftPercentage,
    daysLeftText,
    alertInfo,
  };
};
