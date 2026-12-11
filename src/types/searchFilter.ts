import type { NodeData } from "@/types/node";
import type { RpcNodeStatus } from "@/types/rpc";
import { emojiToRegionMap } from "@/utils/regionHelper";
import { evaluateNodeAlert } from "@/utils/alertHelper";
import { convertCurrency, isNodeFree } from "@/utils/financeUtils";

export type QuickFilterType =
  | "all"
  | "pinned"
  | "alerts"
  | "offline"
  | "highLoad"
  | "expiring"
  | "free";

export interface AdvancedFilterState {
  quickFilter: QuickFilterType;
  minCpu: string;
  maxCpu: string;
  minRamGb: string;
  maxRamGb: string;
  minDiskGb: string;
  maxDiskGb: string;
  minPrice: string;
  maxPrice: string;
  priceCurrency: string;
  autoRenewal: "any" | "yes" | "no";
  trafficType: "any" | "sum" | "max" | "min" | "up" | "down";
}

export const DEFAULT_ADVANCED_FILTER: AdvancedFilterState = {
  quickFilter: "all",
  minCpu: "",
  maxCpu: "",
  minRamGb: "",
  maxRamGb: "",
  minDiskGb: "",
  maxDiskGb: "",
  minPrice: "",
  maxPrice: "",
  priceCurrency: "CNY",
  autoRenewal: "any",
  trafficType: "any",
};

export function countActiveAdvancedFilters(f: AdvancedFilterState): number {
  let count = 0;
  if (f.minCpu.trim() || f.maxCpu.trim()) count++;
  if (f.minRamGb.trim() || f.maxRamGb.trim()) count++;
  if (f.minDiskGb.trim() || f.maxDiskGb.trim()) count++;
  if (f.minPrice.trim() || f.maxPrice.trim()) count++;
  if (f.autoRenewal !== "any") count++;
  if (f.trafficType !== "any") count++;
  return count;
}

function buildSearchHaystack(node: NodeData): string {
  const regionMeta = emojiToRegionMap[node.region];
  const regionTokens = regionMeta
    ? `${regionMeta.zh} ${regionMeta.en} ${regionMeta.aliases.join(" ")}`
    : "";
  return [
    node.name,
    node.region,
    regionTokens,
    node.group,
    node.tags,
    node.os,
    node.cpu_name,
    node.virtualization,
    node.arch,
    node.gpu_name,
    node.public_remark,
    node.uuid,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

export function matchesTextQuery(node: NodeData, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const haystack = buildSearchHaystack(node);

  // 支持 &（全满足）或 |（任一满足）
  if (q.includes("|") && !q.includes("&")) {
    const terms = q
      .split("|")
      .map((s) => s.trim())
      .filter(Boolean);
    return terms.length === 0 || terms.some((t) => haystack.includes(t));
  }
  if (q.includes("&")) {
    const terms = q
      .split("&")
      .map((s) => s.trim())
      .filter(Boolean);
    return terms.every((t) => haystack.includes(t));
  }

  // 空格分隔默认按 AND 匹配
  const parts = q.split(/\s+/).filter(Boolean);
  return parts.every((p) => haystack.includes(p));
}

export interface FilterMatchContext {
  pinnedUuids: string[];
  warnThreshold: number;
  expiryDays: number;
  freeTag: string;
  ratesToCny: Record<string, number>;
}

export function matchesAdvancedFilter(
  node: NodeData,
  stats: RpcNodeStatus | undefined,
  filter: AdvancedFilterState,
  ctx: FilterMatchContext
): boolean {
  // 1. Quick filter
  if (filter.quickFilter !== "all") {
    const alert = evaluateNodeAlert(
      node,
      stats,
      ctx.warnThreshold,
      ctx.expiryDays
    );
    switch (filter.quickFilter) {
      case "pinned":
        if (!ctx.pinnedUuids.includes(node.uuid)) return false;
        break;
      case "alerts":
        if (alert.severity === 0) return false;
        break;
      case "offline":
        if (!alert.isOffline) return false;
        break;
      case "highLoad":
        if (!alert.isHighLoad) return false;
        break;
      case "expiring":
        if (!alert.isExpiringSoon) return false;
        break;
      case "free":
        if (!isNodeFree(node, ctx.freeTag)) return false;
        break;
    }
  }

  // 2. Hardware ranges
  const checkRange = (val: number, minStr: string, maxStr: string) => {
    if (minStr.trim() !== "") {
      const min = Number(minStr);
      if (Number.isFinite(min) && val < min) return false;
    }
    if (maxStr.trim() !== "") {
      const max = Number(maxStr);
      if (Number.isFinite(max) && val > max) return false;
    }
    return true;
  };

  if (!checkRange(node.cpu_cores || 0, filter.minCpu, filter.maxCpu)) {
    return false;
  }

  const ramGb = (node.mem_total || 0) / (1024 * 1024 * 1024);
  if (!checkRange(ramGb, filter.minRamGb, filter.maxRamGb)) {
    return false;
  }

  const diskGb = (node.disk_total || 0) / (1024 * 1024 * 1024);
  if (!checkRange(diskGb, filter.minDiskGb, filter.maxDiskGb)) {
    return false;
  }

  // 3. Price range (支持全部 15 种货币准确折算)
  if (filter.minPrice.trim() !== "" || filter.maxPrice.trim() !== "") {
    if (node.price <= 0) return false;
    const converted = convertCurrency(
      node.price,
      node.currency,
      filter.priceCurrency,
      ctx.ratesToCny
    );
    if (!checkRange(converted, filter.minPrice, filter.maxPrice)) {
      return false;
    }
  }

  // 4. Auto renewal & traffic limit type
  if (filter.autoRenewal === "yes" && !node.auto_renewal) return false;
  if (filter.autoRenewal === "no" && node.auto_renewal) return false;
  if (
    filter.trafficType !== "any" &&
    (node.traffic_limit_type || "max") !== filter.trafficType
  ) {
    return false;
  }

  return true;
}
