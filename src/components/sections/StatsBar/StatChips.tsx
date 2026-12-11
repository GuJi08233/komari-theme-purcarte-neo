import { memo, useEffect, useState } from "react";
import { cn } from "@/utils";
import { useLocale } from "@/config/hooks";

export const StatChip = memo(
  ({
    label,
    lines,
    isLabelVertical,
    isInHeader,
    isMobile,
    textLeft,
    onClick,
  }: {
    label: string;
    lines: string[];
    isLabelVertical?: boolean;
    isInHeader?: boolean;
    isMobile: boolean;
    textLeft?: boolean;
    onClick?: () => void;
  }) => {
    const clickableClass = onClick
      ? "cursor-pointer hover:bg-(--accent-a3) rounded-md transition-colors"
      : "";

    if (isMobile || isInHeader) {
      return (
        <div
          onClick={onClick}
          className={cn(
            "flex shrink-0 bg-transition px-1.5 py-0.5 text-center items-center",
            isLabelVertical ? "" : "flex-col",
            clickableClass
          )}>
          <div
            className={cn(
              "text-xs font-semibold",
              isMobile ? "" : "tracking-widest"
            )}
            style={
              !isMobile && isLabelVertical ? { writingMode: "vertical-rl" } : {}
            }>
            {label}
          </div>
          <div
            className={`text-xs font-semibold leading-tight tabular-nums ${
              textLeft ? "text-left" : ""
            }`}>
            {lines.map((line, index) => (
              <div key={index}>{line}</div>
            ))}
          </div>
        </div>
      );
    }

    return (
      <div
        onClick={onClick}
        className={cn("w-full py-1 px-1", clickableClass)}>
        <div className="flex flex-col gap-2 items-center">
          <label className={onClick ? "cursor-pointer" : undefined}>
            {label}
          </label>
          <div
            className={`font-medium -mt-2 tabular-nums ${
              textLeft ? "text-left" : ""
            }`}>
            {lines.map((line, index) => (
              <div key={index}>{line}</div>
            ))}
          </div>
        </div>
      </div>
    );
  }
);

export const CurrentTimeChip = memo(
  ({ isInHeader, isMobile }: { isInHeader?: boolean; isMobile: boolean }) => {
    const [time, setTime] = useState(() => new Date());
    const { t } = useLocale();

    useEffect(() => {
      const timer = setInterval(() => setTime(new Date()), 1000);
      return () => clearInterval(timer);
    }, []);

    return (
      <StatChip
        key="currentTime"
        label={t("statsBar.currentTime")}
        lines={[time.toLocaleTimeString()]}
        isInHeader={isInHeader}
        isMobile={isMobile}
      />
    );
  }
);
