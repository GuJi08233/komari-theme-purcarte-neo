import type { NodeData } from "@/types/node";
import type { RpcNodeStatus } from "@/types/rpc";

export type AlertSeverity = 0 | 1 | 2; // 0 = 正常, 1 = 告警, 2 = 严重

export interface NodeAlertInfo {
  severity: AlertSeverity;
  reasons: string[];
  isOffline: boolean;
  isHighLoad: boolean;
  isExpiringSoon: boolean;
}

export function computeNodeTrafficPercentage(
  node: NodeData,
  stats?: RpcNodeStatus
): number {
  if (!node.traffic_limit || !stats || !stats.online) return 0;
  let used = 0;
  switch (node.traffic_limit_type) {
    case "up":
      used = stats.net_total_up;
      break;
    case "down":
      used = stats.net_total_down;
      break;
    case "sum":
      used = stats.net_total_up + stats.net_total_down;
      break;
    case "min":
      used = Math.min(stats.net_total_up, stats.net_total_down);
      break;
    default:
      used = Math.max(stats.net_total_up, stats.net_total_down);
      break;
  }
  return (used / node.traffic_limit) * 100;
}

export function computeDaysLeft(node: NodeData): number | null {
  if (!node.expired_at) return null;
  const ts = new Date(node.expired_at).getTime();
  if (!Number.isFinite(ts) || ts <= 0) return null;
  return Math.ceil((ts - Date.now()) / (1000 * 60 * 60 * 24));
}

export function evaluateNodeAlert(
  node: NodeData,
  stats: RpcNodeStatus | undefined,
  warnThreshold = 85,
  expiryDays = 10
): NodeAlertInfo {
  const threshold = Math.max(50, Math.min(99, Number(warnThreshold) || 85));
  const critThreshold = Math.max(threshold + 5, 95);
  const expWindow = Math.max(1, Number(expiryDays) || 10);

  const reasons: string[] = [];
  let severity: AlertSeverity = 0;
  const isOffline = !(stats?.online ?? false);
  let isHighLoad = false;
  let isExpiringSoon = false;

  if (isOffline) {
    reasons.push("离线");
    severity = Math.max(severity, 1) as AlertSeverity;
  } else if (stats) {
    const cpu = stats.cpu ?? 0;
    const mem = node.mem_total > 0 ? (stats.ram / node.mem_total) * 100 : 0;
    const disk = node.disk_total > 0 ? (stats.disk / node.disk_total) * 100 : 0;
    const traffic = computeNodeTrafficPercentage(node, stats);

    const checkMetric = (label: string, val: number) => {
      if (val >= critThreshold) {
        reasons.push(`${label} ${val.toFixed(0)}%`);
        severity = 2;
        isHighLoad = true;
      } else if (val >= threshold) {
        reasons.push(`${label} ${val.toFixed(0)}%`);
        severity = Math.max(severity, 1) as AlertSeverity;
        isHighLoad = true;
      }
    };

    checkMetric("CPU", cpu);
    checkMetric("内存", mem);
    checkMetric("硬盘", disk);
    if (node.traffic_limit && node.traffic_limit > 0) {
      checkMetric("流量", traffic);
    }
  }

  const daysLeft = computeDaysLeft(node);
  if (daysLeft !== null && daysLeft <= 36500) {
    if (daysLeft < 0) {
      reasons.push("已过期");
      severity = 2;
      isExpiringSoon = true;
    } else if (daysLeft <= 3) {
      reasons.push(`剩 ${daysLeft} 天到期`);
      severity = 2;
      isExpiringSoon = true;
    } else if (daysLeft <= expWindow) {
      reasons.push(`剩 ${daysLeft} 天到期`);
      severity = Math.max(severity, 1) as AlertSeverity;
      isExpiringSoon = true;
    }
  }

  return {
    severity,
    reasons,
    isOffline,
    isHighLoad,
    isExpiringSoon,
  };
}
