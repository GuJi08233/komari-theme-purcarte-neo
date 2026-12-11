import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatBytes, formatUptime, getOSImage } from "@/utils";
import type { NodeData } from "@/types/node";
import { Link } from "react-router-dom";
import {
  CpuIcon,
  MemoryStickIcon,
  HardDriveIcon,
  ZapIcon,
  ArrowUpDownIcon,
  GaugeIcon,
  Info,
  Star,
} from "lucide-react";
import Flag from "./Flag";
import { Tag } from "../ui/tag";
import { DaysLeftBar } from "../ui/days-left-bar";
import { useNodeCommons } from "@/hooks/useNodeCommons";
import { useAppConfig, useLocale } from "@/config/hooks";
import { useTheme } from "@/hooks/useTheme";
import { NodeDisplayContainer } from "./NodeDisplay";
import { MiniPingStrip } from "@/components/neo/MiniPingStrip";
import { getDisplayNodeName } from "@/utils/privacyHelper";

interface NodeCompactContainerProps {
  nodes: NodeData[];
}

export const NodeCompactContainer = ({ nodes }: NodeCompactContainerProps) => {
  return (
    <NodeDisplayContainer nodes={nodes}>
      {(node, onShowDetails, index) => (
        <NodeCompact
          key={node.uuid}
          node={node}
          index={index}
          onShowDetails={onShowDetails}
        />
      )}
    </NodeDisplayContainer>
  );
};

interface NodeCompactProps {
  node: NodeData;
  index: number;
  onShowDetails: () => void;
}

export const NodeCompact = ({
  node,
  index,
  onShowDetails,
}: NodeCompactProps) => {
  const {
    stats,
    isOnline,
    hasPriceTag,
    tagList,
    cpuUsage,
    memUsage,
    diskUsage,
    load,
    expired_at,
    daysLeftStatus,
    daysLeftPercentage,
    daysLeftText,
    alertInfo,
  } = useNodeCommons(node);
  const { enablePinNodes } = useAppConfig();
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
      {alertInfo.severity > 0 && (
        <div
          className={`absolute top-0 left-0 right-0 h-0.5 ${
            alertInfo.severity === 2 || !isOnline
              ? "bg-rose-500"
              : "bg-amber-400"
          }`}
        />
      )}

      <CardHeader className="flex flex-row items-center justify-between gap-1 space-y-0 pb-1">
        <Link
          to={`/instance/${node.uuid}`}
          className="hover:underline hover:text-(--accent-11) min-w-0 flex-1">
          <div className="flex items-center gap-2 min-w-0">
            <Flag flag={node.region} size={"4"} />
            <img
              src={getOSImage(node.os)}
              alt={node.os}
              className="size-4 object-contain shrink-0"
              loading="lazy"
            />
            <CardTitle className="text-sm font-bold truncate">
              {displayName}
            </CardTitle>
          </div>
        </Link>
        <div className="flex items-center gap-1 shrink-0">
          {enablePinNodes && (
            <button
              type="button"
              title={pinned ? t("node.unpin") : t("node.pin")}
              onClick={(e) => {
                e.stopPropagation();
                togglePinNode(node.uuid);
              }}
              className="p-0.5 rounded hover:bg-(--accent-a4)">
              <Star
                className={`size-3.5 ${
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
            className="p-0.5 rounded hover:bg-(--accent-a4)">
            <Info className="size-4" />
          </button>
        </div>
      </CardHeader>

      <CardContent className="flex-grow flex flex-col space-y-1.5 text-xs flex-shrink-0">
        {!privacyMode && (
          <div data-section="tags" className="flex flex-wrap gap-1">
            <Tag tags={tagList} priceNode={hasPriceTag ? node : undefined} />
          </div>
        )}
        <div className="border-t border-(--accent-4)/50 my-1"></div>
        <div className="flex items-center justify-between tabular-nums">
          <div className="flex items-center gap-1">
            <CpuIcon className="size-4 text-blue-600" />
            <span>{cpuUsage.toFixed(0)}%</span>
          </div>
          <div className="flex items-center gap-1">
            <MemoryStickIcon className="size-4 text-green-600" />
            <span>{memUsage.toFixed(0)}%</span>
          </div>
          <div className="flex items-center gap-1">
            <HardDriveIcon className="size-4 text-red-600" />
            <span>{diskUsage.toFixed(0)}%</span>
          </div>
          <div className="flex items-center gap-1">
            <ZapIcon className="size-4 text-yellow-600" />
            <span>{load.split("|")[0].trim()}</span>
          </div>
        </div>

        <div className="grid grid-cols-2 tabular-nums">
          <div className="flex items-center col-span-1">
            <GaugeIcon className="size-4 text-(--accent-11) mr-1.5 shrink-0" />
            <div>
              <div>
                {t("node.uploadPrefix")}{" "}
                {stats
                  ? formatBytes(stats.net_out, true)
                  : t("node.notAvailable")}
              </div>
              <div>
                {t("node.downloadPrefix")}{" "}
                {stats
                  ? formatBytes(stats.net_in, true)
                  : t("node.notAvailable")}
              </div>
            </div>
          </div>
          <div className="flex items-center col-span-1">
            <ArrowUpDownIcon className="size-4 text-(--accent-11) mr-1.5 shrink-0" />
            <div>
              <div>
                {t("node.uploadPrefix")}{" "}
                {stats
                  ? formatBytes(stats.net_total_up)
                  : t("node.notAvailable")}
              </div>
              <div>
                {t("node.downloadPrefix")}{" "}
                {stats
                  ? formatBytes(stats.net_total_down)
                  : t("node.notAvailable")}
              </div>
            </div>
          </div>
        </div>

        <div data-section="ping">
          <MiniPingStrip uuid={node.uuid} compact />
        </div>

        <div className="mt-auto pt-0.5 grid grid-cols-2 items-center">
          <span className="col-span-1 pr-2">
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
              <>
                <span className="mr-1">{t("node.expiredAt")}</span>
                <span>{expired_at}</span>
              </>
            )}
          </span>
          <span className="col-span-1 text-right">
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
      </CardContent>
    </Card>
  );
};
