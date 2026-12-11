import { memo, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  usePingSummary,
  type BucketStatus,
} from "@/contexts/PingSummaryContext";
import { useAppConfig } from "@/config";
import { getPortalContainer } from "@/utils/portal";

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

export const MiniPingStrip = memo(({ uuid }: MiniPingStripProps) => {
  const { enableCardPingStrip } = useAppConfig();
  const { summaries } = usePingSummary();
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const [tipPos, setTipPos] = useState<{ top: number; left: number; placeAbove: boolean } | null>(
    null
  );
  const stripRef = useRef<HTMLDivElement | null>(null);
  const touchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (activeIdx === null) return;
    const hide = () => setActiveIdx(null);
    window.addEventListener("scroll", hide, true);
    return () => {
      window.removeEventListener("scroll", hide, true);
    };
  }, [activeIdx]);

  useEffect(() => {
    return () => {
      if (touchTimerRef.current) clearTimeout(touchTimerRef.current);
    };
  }, []);

  if (!enableCardPingStrip) return null;

  const summary = summaries[uuid];
  if (!summary || summary.lanes.length === 0) return null;

  const updateTooltipPos = (clientX?: number) => {
    const rect = stripRef.current?.getBoundingClientRect();
    if (!rect) return;
    const tipHalfW = 125;
    const rawCenterX =
      typeof clientX === "number" ? clientX : rect.left + rect.width / 2;
    const left = Math.max(
      tipHalfW + 8,
      Math.min(window.innerWidth - tipHalfW - 8, rawCenterX)
    );
    const placeAbove = rect.top > 96;
    const top = placeAbove ? rect.top - 8 : rect.bottom + 8;
    setTipPos({ top, left, placeAbove });
  };

  const handleSegmentEnter = (
    idx: number,
    e: React.MouseEvent<HTMLSpanElement>
  ) => {
    setActiveIdx(idx);
    updateTooltipPos(e.clientX);
  };

  const handleSegmentTouch = (
    idx: number,
    e: React.TouchEvent<HTMLSpanElement>
  ) => {
    if (touchTimerRef.current) clearTimeout(touchTimerRef.current);
    setActiveIdx(idx);
    updateTooltipPos(e.touches[0]?.clientX);
    touchTimerRef.current = setTimeout(() => setActiveIdx(null), 1600);
  };

  const activeBucketTime =
    activeIdx !== null && summary.lanes[0]?.buckets[activeIdx]
      ? `${formatBucketTime(summary.lanes[0].buckets[activeIdx].startTs)}–${formatBucketTime(
          summary.lanes[0].buckets[activeIdx].endTs
        )}`
      : null;

  return (
    <div
      ref={stripRef}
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
                      onMouseEnter={(e) => handleSegmentEnter(idx, e)}
                      onMouseMove={(e) => updateTooltipPos(e.clientX)}
                      onTouchStart={(e) => handleSegmentTouch(idx, e)}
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

      {/* 浮动 Portal 十字准星对比浮层：完全脱离文档流，绝不撑高卡片或留下空白 */}
      {activeIdx !== null &&
        activeBucketTime &&
        tipPos &&
        createPortal(
          <div
            style={{
              top: tipPos.top,
              left: tipPos.left,
              transform: tipPos.placeAbove
                ? "translate(-50%, -100%)"
                : "translate(-50%, 0)",
            }}
            className="fixed z-[88] pointer-events-none purcarte-blur theme-card-style px-2.5 py-1.5 shadow-lg text-xs text-foreground whitespace-nowrap tabular-nums">
            <div className="text-[11px] font-semibold text-secondary-foreground mb-1">
              {activeBucketTime}
            </div>
            <div className="flex items-center gap-2.5">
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
                  <span key={lane.taskId} className="inline-flex items-center gap-0.5">
                    <span className="text-secondary-foreground font-medium">
                      {lane.shortLabel}
                    </span>
                    <span className="font-semibold">
                      {b.avgMs !== null ? `${Math.round(b.avgMs)}ms` : "丢"}
                    </span>
                    {b.lossPct > 0 && (
                      <span className="text-rose-500 font-medium">
                        ({b.lossPct.toFixed(0)}%)
                      </span>
                    )}
                  </span>
                );
              })}
            </div>
          </div>,
          getPortalContainer()
        )}
    </div>
  );
});
