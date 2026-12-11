import type { PublicInfo } from "@/types/node";

/**
 * 计算负载 / Ping 历史数据的最大保留小时数，兼容 Komari 旧版与 1.2.6+ 指标保留策略
 */
export function getMaxLoadRetentionHours(
  publicSettings: PublicInfo | null | undefined
): number {
  if (!publicSettings) return 24;
  const legacyHours = publicSettings.record_preserve_time || 0;
  const metricHours =
    typeof publicSettings.load_metric_retention_days === "number" &&
    publicSettings.load_metric_retention_days > 0
      ? publicSettings.load_metric_retention_days * 24
      : 0;
  return Math.max(legacyHours, metricHours);
}

export function getMaxPingRetentionHours(
  publicSettings: PublicInfo | null | undefined
): number {
  if (!publicSettings) return 24;
  const legacyHours = publicSettings.ping_record_preserve_time || 0;
  const metricHours =
    typeof publicSettings.ping_metric_retention_days === "number" &&
    publicSettings.ping_metric_retention_days > 0
      ? publicSettings.ping_metric_retention_days * 24
      : 0;
  return Math.max(legacyHours, metricHours, 24);
}
