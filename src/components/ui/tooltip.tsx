import { useCallback } from "react";

interface CustomTooltipProps {
  active?: boolean;
  payload?: any[];
  label?: any;
  chartConfig?: any;
  labelFormatter?: (label: any) => string;
  maxHeightClass?: string;
}

export const CustomTooltip = ({
  active,
  payload,
  label,
  chartConfig,
  labelFormatter,
  maxHeightClass = "max-h-72",
}: CustomTooltipProps) => {
  const defaultLabelFormatter = useCallback((value: any) => {
    const date = new Date(value);
    return date.toLocaleString([], {
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  }, []);

  if (active && payload && payload.length) {
    return (
      <div
        className="purcarte-blur p-3 theme-card-style max-w-xs pointer-events-auto shadow-md"
        onWheel={(e) => e.stopPropagation()}>
        <p className="text-xs font-medium text-secondary-foreground mb-2">
          {labelFormatter
            ? labelFormatter(label)
            : defaultLabelFormatter(label)}
        </p>
        <div className={`space-y-1 overflow-y-auto pr-1 ${maxHeightClass}`}>
          {payload.map((item: any, index: number) => {
            const series = chartConfig?.series
              ? chartConfig.series.find((s: any) => s.dataKey === item.dataKey)
              : {
                  dataKey: chartConfig?.dataKey || item.dataKey,
                  tooltipLabel: chartConfig?.tooltipLabel || item.name,
                  tooltipFormatter: chartConfig?.tooltipFormatter,
                };

            let value = item.value;
            if (series?.tooltipFormatter) {
              value = series.tooltipFormatter(value, item.payload);
            } else if (typeof value === "number") {
              value = `${value.toFixed(1)}`;
            } else {
              value = value?.toString() || "-";
            }

            return (
              <div
                key={`${item.dataKey}-${index}`}
                className="flex justify-between items-center gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <div
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-xs sm:text-sm font-medium text-foreground truncate">
                    {series?.tooltipLabel || item.name || item.dataKey}:
                  </span>
                </div>
                <span className="text-xs sm:text-sm font-bold tabular-nums shrink-0">
                  {value}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return null;
};
