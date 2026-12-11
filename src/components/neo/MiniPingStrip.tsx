import { memo, useState } from "react";
import {
  usePingSummary,
  type BucketStatus,
} from "@/contexts/PingSummaryContext";
import { useAppConfig } from "@/config";

interface MiniPingStripProps {
  uuid: string;
  compact?: boolean;
}

const STATUS_COLOR: Record<BucketStatus, string> = {
  ok: "bg-emerald-500/85 dark:bg-emerald-400/85",
  slow: "bg-amber-400/90 dark:bg-amber-400/85",
  bad: "bg-orange-500/90 dark:bg-orange-400/90",
  loss: "bg-rose-500/90 dark:bg-rose-400/90",
  empty: "bg-neutral-400/25 dark:bg-neutral-500/25",
};

function formatBucketTime(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export const MiniPingStrip = memo(({ uuid, compact = false }: MiniPingStripProps) => {
  const { enableCardPingStrip } = useAppConfig();
  const { summaries } = usePingSummary();
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  if (!enableCardPingStrip) return null;

  const summary = summaries[uuid];
  if (!summary || summary.lanes.length === 0) return null;

  const activeBucketTime =
    activeIdx !== null && summary.lanes[0]?.buckets[activeIdx]
      ? `${formatBucketTime(summary.lanes[0].buckets[activeIdx].startTs)}–${formatBucketTime(
          summary.lanes[0].buckets[activeIdx].endTs
        )}`
      : null;

  return (
    <div
      className="relative select-none pt-1"
      onMouseLeave={() => setActiveIdx(null)}
      onClick={(e) => e.stopPropagation()}>
      <div className="space-y-1">
        {summary.lanes.map((lane) => {
          const hoveredBucket =
            activeIdx !== null ? lane.buckets[activeIdx] : null;
          const displayMs =
            hoveredBucket !== null
              ? hoveredBucket.avgMs
              : lane.latestMs ?? lane.avgMs;

          return (
            <div
              key={lane.taskId}
              className="flex items-center gap-1.5 text-[11px] leading-none">
              <span
                title={lane.taskName}
                className="w-5 shrink-0 font-semibold text-secondary-foreground truncate">
                {lane.shortLabel}
              </span>
              <div className="flex-1 flex items-center gap-[2px] h-2.5">
                {lane.buckets.map((bucket, idx) => {
                  const isFocused = activeIdx === idx;
                  const isDimmed = activeIdx !== null && activeIdx !== idx;
                  return (
                    <span
                      key={idx}
                      onMouseEnter={() => setActiveIdx(idx)}
                      onTouchStart={() => setActiveIdx(idx)}
                      className={`flex-1 h-full rounded-[2px] transition-all duration-100 cursor-crosshair ${
                        STATUS_COLOR[bucket.status]
                      } ${isFocused ? "scale-y-125 ring-1 ring-foreground/60 z-10" : ""} ${
                        isDimmed ? "opacity-35" : "opacity-100"
                      }`}
                    />
                  );
                })}
              </div>
              <span className="w-11 shrink-0 text-right tabular-nums text-secondary-foreground">
                {displayMs !== null ? `${Math.round(displayMs)}ms` : "--"}
              </span>
            </div>
          );
        })}
      </div>

      {/* 悬停同步十字准星悬浮详情条 */}
      {activeIdx !== null && activeBucketTime && !compact && (
        <div className="mt-1.5 px-2 py-1 rounded-md bg-background/80 dark:bg-background/70 border border-(--accent-4)/50 text-[11px] flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 tabular-nums">
          <span className="text-secondary-foreground font-medium">
            {activeBucketTime}
          </span>
          <div className="flex items-center gap-2 flex-wrap">
            {summary.lanes.map((lane) => {
              const b = lane.buckets[activeIdx];
              if (!b || b.status === "empty") {
                return (
                  <span key={lane.taskId} className="text-secondary-foreground">
                    {lane.shortLabel} --
                  </span>
                );
              }
              return (
                <span key={lane.taskId} className="text-foreground">
                  <span className="text-secondary-foreground mr-0.5">
                    {lane.shortLabel}
                  </span>
                  {b.avgMs !== null ? `${Math.round(b.avgMs)}ms` : "丢"}
                  {b.lossPct > 0 && (
                    <span className="text-rose-500 ml-0.5">
                      ({b.lossPct.toFixed(0)}%)
                    </span>
                  )}
                </span>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
});
