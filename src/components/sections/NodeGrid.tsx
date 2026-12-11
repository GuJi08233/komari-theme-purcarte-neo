import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  formatBytes,
  formatUptime,
  getOSImage,
  formatTrafficLimit,
} from "@/utils";
import type { NodeData } from "@/types/node";
import { Link } from "react-router-dom";
import {
  CpuIcon,
  MemoryStickIcon,
  HardDriveIcon,
  Info,
  Star,
} from "lucide-react";
import Flag from "./Flag";
import { Tag } from "../ui/tag";
import { useNodeCommons } from "@/hooks/useNodeCommons";
import { ProgressBar } from "../ui/progress-bar";
import { DaysLeftBar } from "../ui/days-left-bar";
import { CircleProgress } from "../ui/progress-circle";
import { useAppConfig } from "@/config";
import { useLocale } from "@/config/hooks";
import { useTheme } from "@/hooks/useTheme";
import { NodeDisplayContainer } from "./NodeDisplay";
import { MiniPingStrip } from "@/components/neo/MiniPingStrip";
import { getDisplayNodeName } from "@/utils/privacyHelper";

interface NodeGridContainerProps {
  nodes: NodeData[];
  enableSwap: boolean;
  selectTrafficProgressStyle: "circular" | "linear";
}

export const NodeGridContainer = ({
  nodes,
  enableSwap,
  selectTrafficProgressStyle,
}: NodeGridContainerProps) => {
  return (
    <NodeDisplayContainer nodes={nodes}>
      {(node, onShowDetails, index) => (
        <NodeGrid
          key={node.uuid}
          node={node}
          index={index}
          enableSwap={enableSwap}
          selectTrafficProgressStyle={selectTrafficProgressStyle}
          onShowDetails={onShowDetails}
        />
      )}
    </NodeDisplayContainer>
  );
};

interface NodeGridProps {
  node: NodeData;
  index: number;
  enableSwap: boolean;
  selectTrafficProgressStyle: "circular" | "linear";
  onShowDetails: () => void;
}

export const NodeGrid = ({
  node,
  index,
  enableSwap,
  selectTrafficProgressStyle,
  onShowDetails,
}: NodeGridProps) => {
  const {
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
  } = useNodeCommons(node);
  const { isShowHWBarInCard, isShowValueUnderProgressBar, enablePinNodes } =
    useAppConfig();
  const { privacyMode, isNodePinned, togglePinNode } = useTheme();
  const { t } = useLocale();

  const pinned = isNodePinned(node.uuid);
  const displayName = getDisplayNodeName(node.name, privacyMode, index);

  const alertBorderClass = !isOnline
    ? "striped-bg-red-translucent-diagonal ring-2 ring-red-500/50"
    : alertInfo.severity === 2
    ? "ring-2 ring-rose-500/55"
    : alertInfo.severity === 1
    ? "ring-1 ring-amber-500/55"
    : "";

  return (
    <Card
      data-node-uuid={node.uuid}
      className={`relative overflow-hidden flex flex-col mx-auto w-full max-w-sm node-live-surface ${alertBorderClass}`}>
      {/* 顶部告警细条 */}
      {alertInfo.severity > 0 && (
        <div
          className={`absolute top-0 left-0 right-0 h-0.5 ${
            alertInfo.severity === 2 || !isOnline
              ? "bg-rose-500"
              : "bg-amber-400"
          }`}
        />
      )}

      <CardHeader className="flex flex-row items-center justify-between gap-1 space-y-0 pb-2">
        <Link
          to={`/instance/${node.uuid}`}
          className="hover:underline hover:text-(--accent-11) min-w-0 flex-1">
          <div className="flex items-center gap-2 min-w-0">
            <Flag flag={node.region} />
            <img
              src={getOSImage(node.os)}
              alt={node.os}
              className="w-6 h-6 object-contain shrink-0"
              loading="lazy"
            />
            <CardTitle className="text-base font-bold truncate md:whitespace-normal md:break-words">
              {displayName}
            </CardTitle>
          </div>
        </Link>
        <div className="flex items-center gap-1 shrink-0">
          {alertInfo.severity > 0 && isOnline && (
            <span
              title={alertInfo.reasons.join(" · ")}
              className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${
                alertInfo.severity === 2
                  ? "bg-rose-500/20 text-rose-600 dark:text-rose-400"
                  : "bg-amber-500/20 text-amber-700 dark:text-amber-300"
              }`}>
              {alertInfo.severity === 2
                ? t("node.alertBadgeCrit")
                : t("node.alertBadgeWarn")}
            </span>
          )}
          {enablePinNodes && (
            <button
              type="button"
              title={pinned ? t("node.unpin") : t("node.pin")}
              onClick={(e) => {
                e.stopPropagation();
                togglePinNode(node.uuid);
              }}
              className="p-0.5 rounded hover:bg-(--accent-a4) transition-colors">
              <Star
                className={`h-4 w-4 ${
                  pinned
                    ? "fill-amber-400 text-amber-400"
                    : "text-secondary-foreground/60 hover:text-foreground"
                }`}
              />
            </button>
          )}
          <button
            type="button"
            onClick={onShowDetails}
            className="p-0.5 rounded hover:bg-(--accent-a4) transition-colors">
            <Info className="h-5 w-5" />
          </button>
        </div>
      </CardHeader>

      <CardContent className="flex-grow flex flex-col space-y-2.5 text-sm text-nowrap">
        {!privacyMode && (
          <div data-section="tags" className="flex flex-wrap gap-1 mb-1">
            <Tag
              tags={tagList}
              priceNode={hasPriceTag ? node : undefined}
            />
          </div>
        )}
        <div className="border-t border-(--accent-4)/50 my-1"></div>

        {isShowHWBarInCard && (
          <div className="flex items-center justify-around whitespace-nowrap">
            <div className="flex items-center gap-1">
              <CpuIcon className="size-4 text-blue-600 flex-shrink-0" />
              <span>
                {node.cpu_cores} {t("node.cores")}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <MemoryStickIcon className="size-4 text-green-600 flex-shrink-0" />
              <span>{formatBytes(node.mem_total)}</span>
            </div>
            <div className="flex items-center gap-1">
              <HardDriveIcon className="size-4 text-red-600 flex-shrink-0" />
              <span>{formatBytes(node.disk_total)}</span>
            </div>
          </div>
        )}

        <div className={`${isShowValueUnderProgressBar ? "mb-0.5" : ""}`}>
          <div className="flex items-center justify-between">
            <span>{t("node.cpu")}</span>
            <div className="w-3/4 flex items-center gap-2">
              <ProgressBar value={cpuUsage} />
              <span className="w-12 text-right tabular-nums">
                {cpuUsage.toFixed(0)}%
              </span>
            </div>
          </div>
          {isShowValueUnderProgressBar && (
            <div className="flex text-xs items-center justify-between text-secondary-foreground">
              <span>
                {node.cpu_cores} {t("node.cores")}
              </span>
            </div>
          )}
        </div>

        <div className={`${isShowValueUnderProgressBar ? "mb-0.5" : ""}`}>
          <div className="flex items-center justify-between">
            <span>{t("node.mem")}</span>
            <div className="w-3/4 flex items-center gap-2">
              <ProgressBar value={memUsage} />
              <span className="w-12 text-right tabular-nums">
                {memUsage.toFixed(0)}%
              </span>
            </div>
          </div>
          {isShowValueUnderProgressBar && (
            <div className="flex text-xs items-center justify-between text-secondary-foreground tabular-nums">
              <span>
                {node.mem_total > 0
                  ? formatBytes(node.mem_total)
                  : t("node.notAvailable")}
              </span>
              <span>
                {stats ? formatBytes(stats.ram) : t("node.notAvailable")}
              </span>
            </div>
          )}
        </div>

        {enableSwap && (
          <div className={`${isShowValueUnderProgressBar ? "mb-0.5" : ""}`}>
            <div className="flex items-center justify-between">
              <span>{t("node.swap")}</span>
              <div className="w-3/4 flex items-center gap-2">
                <ProgressBar value={swapUsage} />
                {node.swap_total > 0 ? (
                  <span className="w-12 text-right tabular-nums">
                    {swapUsage.toFixed(0)}%
                  </span>
                ) : (
                  <span className="w-12 text-right">{t("node.off")}</span>
                )}
              </div>
            </div>
            {isShowValueUnderProgressBar && (
              <div className="flex text-xs items-center justify-between text-secondary-foreground tabular-nums">
                <span>
                  {node.swap_total > 0
                    ? formatBytes(node.swap_total)
                    : t("node.notEnabled")}
                </span>
                <span>
                  {stats ? formatBytes(stats.swap) : t("node.notAvailable")}
                </span>
              </div>
            )}
          </div>
        )}

        <div className={`${isShowValueUnderProgressBar ? "mb-0.5" : ""}`}>
          <div className="flex items-center justify-between">
            <span>{t("node.disk")}</span>
            <div className="w-3/4 flex items-center gap-2">
              <ProgressBar value={diskUsage} />
              <span className="w-12 text-right tabular-nums">
                {diskUsage.toFixed(0)}%
              </span>
            </div>
          </div>
          {isShowValueUnderProgressBar && (
            <div className="flex text-xs items-center justify-between text-secondary-foreground tabular-nums">
              <span>
                {node.disk_total > 0
                  ? formatBytes(node.disk_total)
                  : t("node.notAvailable")}
              </span>
              <span>
                {stats ? formatBytes(stats.disk) : t("node.notAvailable")}
              </span>
            </div>
          )}
        </div>

        {selectTrafficProgressStyle === "linear" && (
          <div className="mb-0.5">
            <div className="flex items-center justify-between">
              <span>{t("node.traffic")}</span>
              <div className="w-3/4 flex items-center gap-2">
                <ProgressBar value={trafficPercentage} />
                <span className="w-12 text-right tabular-nums">
                  {node.traffic_limit !== 0
                    ? `${trafficPercentage.toFixed(0)}%`
                    : t("node.off")}
                </span>
              </div>
            </div>
            <div className="flex text-xs items-center justify-between text-secondary-foreground tabular-nums">
              <span>
                {formatTrafficLimit(
                  node.traffic_limit,
                  node.traffic_limit_type
                )}
              </span>
              <span>
                {stats
                  ? `${t("node.uploadPrefix")} ${formatBytes(
                      stats.net_total_up
                    )} ${t("node.downloadPrefix")} ${formatBytes(
                      stats.net_total_down
                    )}`
                  : t("node.notAvailable")}
              </span>
            </div>
          </div>
        )}

        <div className="border-t border-(--accent-4)/50 my-1"></div>

        <div className="flex justify-between text-xs tabular-nums">
          <span>{t("node.network")}</span>
          <div>
            <span>
              {t("node.uploadPrefix")}{" "}
              {stats
                ? formatBytes(stats.net_out, true)
                : t("node.notAvailable")}
            </span>
            <span className="ml-2">
              {t("node.downloadPrefix")}{" "}
              {stats ? formatBytes(stats.net_in, true) : t("node.notAvailable")}
            </span>
          </div>
        </div>

        {selectTrafficProgressStyle === "circular" && (
          <div className="flex items-center justify-between text-xs tabular-nums">
            <span className="w-1/5">{t("node.traffic")}</span>
            <div className="flex items-center justify-between w-4/5">
              <div className="flex items-center w-1/4">
                {node.traffic_limit !== 0 && (
                  <CircleProgress
                    value={trafficPercentage}
                    maxValue={100}
                    size={32}
                    strokeWidth={4}
                    showPercentage={true}
                  />
                )}
              </div>
              <div className="w-3/4 text-right">
                <div>
                  <span>
                    {t("node.uploadPrefix")}{" "}
                    {stats
                      ? formatBytes(stats.net_total_up)
                      : t("node.notAvailable")}
                  </span>
                  <span className="ml-2">
                    {t("node.downloadPrefix")}{" "}
                    {stats
                      ? formatBytes(stats.net_total_down)
                      : t("node.notAvailable")}
                  </span>
                </div>
                {node.traffic_limit !== 0 && isOnline && stats && (
                  <div className="text-right">
                    {formatTrafficLimit(
                      node.traffic_limit,
                      node.traffic_limit_type
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="flex justify-between text-xs tabular-nums">
          <span>{t("node.load")}</span>
          <span>{load}</span>
        </div>

        {/* 卡片内嵌三网 Ping 24段迷你条 */}
        <div data-section="ping">
          <MiniPingStrip uuid={node.uuid} />
        </div>

        <div className="mt-auto pt-1 flex justify-between text-xs items-center">
          <div className="flex flex-col justify-start w-full">
            {daysLeftStatus !== "none" ? (
              <DaysLeftBar
                label={
                  daysLeftStatus === "normal"
                    ? `${t("node.expiredAt")} ${expired_at}`
                    : t("node.expiredAt")
                }
                status={daysLeftStatus}
                percentage={daysLeftPercentage}
                text={daysLeftText}
              />
            ) : (
              <div className="flex justify-start">
                <span className="mr-1">{t("node.expiredAt")}</span>
                <span>{expired_at}</span>
              </div>
            )}
          </div>
          <div className="border-l border-(--accent-4)/50 mx-2 self-stretch"></div>
          <div className="flex justify-end w-full">
            <span>
              {isOnline && stats ? (
                <>
                  <span className="mr-1">{t("node.uptime")}</span>
                  <span>{formatUptime(stats.uptime)}</span>
                </>
              ) : (
                t("node.offline")
              )}
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
