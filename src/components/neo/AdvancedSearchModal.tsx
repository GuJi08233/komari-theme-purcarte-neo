import { createPortal } from "react-dom";
import { X, RotateCcw, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLocale } from "@/config/hooks";
import { SUPPORTED_CURRENCIES } from "@/utils/financeUtils";
import { getPortalContainer } from "@/utils/portal";
import {
  DEFAULT_ADVANCED_FILTER,
  type AdvancedFilterState,
} from "@/types/searchFilter";

interface AdvancedSearchModalProps {
  open: boolean;
  onClose: () => void;
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  filter: AdvancedFilterState;
  setFilter: (next: AdvancedFilterState) => void;
  matchedCount: number;
  totalCount: number;
}

export function AdvancedSearchModal({
  open,
  onClose,
  searchTerm,
  setSearchTerm,
  filter,
  setFilter,
  matchedCount,
  totalCount,
}: AdvancedSearchModalProps) {
  const { t } = useLocale();
  if (!open) return null;

  const update = (patch: Partial<AdvancedFilterState>) => {
    setFilter({ ...filter, ...patch });
  };

  const handleReset = () => {
    setSearchTerm("");
    setFilter({ ...DEFAULT_ADVANCED_FILTER });
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center bg-black/45 p-3 sm:p-5 text-sm"
      onClick={onClose}>
      <div
        className="purcarte-blur theme-card-style w-full max-w-xl max-h-[88vh] overflow-y-auto p-4 sm:p-5 shadow-2xl fade-in text-foreground space-y-4"
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-(--accent-4)/50 pb-3">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="size-5 text-(--accent-11)" />
            <h3 className="text-base sm:text-lg font-bold">
              {t("search.advancedTitle")}
            </h3>
            <span className="text-xs px-2 py-0.5 rounded-full bg-(--accent-a4) text-(--accent-11) tabular-nums">
              命中 {matchedCount} / {totalCount}
            </span>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="size-5" />
          </Button>
        </div>

        {/* 关键词搜索 */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-secondary-foreground block">
            多字段关键词（名称 / 地区中英文 / 标签 / CPU / 系统 / 备注，支持 &amp; 与 | 逻辑）
          </label>
          <Input
            type="search"
            placeholder="例如：香港 & CN2 或 日本 | 新加坡"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        {/* 硬件区间 */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="space-y-1">
            <span className="font-semibold text-secondary-foreground">CPU 核心数</span>
            <div className="flex items-center gap-1.5">
              <Input
                type="number"
                min="0"
                placeholder="最小"
                className="h-8 text-xs"
                value={filter.minCpu}
                onChange={(e) => update({ minCpu: e.target.value })}
              />
              <span>–</span>
              <Input
                type="number"
                min="0"
                placeholder="最大"
                className="h-8 text-xs"
                value={filter.maxCpu}
                onChange={(e) => update({ maxCpu: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-1">
            <span className="font-semibold text-secondary-foreground">内存 (GB)</span>
            <div className="flex items-center gap-1.5">
              <Input
                type="number"
                min="0"
                step="0.5"
                placeholder="最小"
                className="h-8 text-xs"
                value={filter.minRamGb}
                onChange={(e) => update({ minRamGb: e.target.value })}
              />
              <span>–</span>
              <Input
                type="number"
                min="0"
                step="0.5"
                placeholder="最大"
                className="h-8 text-xs"
                value={filter.maxRamGb}
                onChange={(e) => update({ maxRamGb: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-1">
            <span className="font-semibold text-secondary-foreground">硬盘 (GB)</span>
            <div className="flex items-center gap-1.5">
              <Input
                type="number"
                min="0"
                placeholder="最小"
                className="h-8 text-xs"
                value={filter.minDiskGb}
                onChange={(e) => update({ minDiskGb: e.target.value })}
              />
              <span>–</span>
              <Input
                type="number"
                min="0"
                placeholder="最大"
                className="h-8 text-xs"
                value={filter.maxDiskGb}
                onChange={(e) => update({ maxDiskGb: e.target.value })}
              />
            </div>
          </div>
        </div>

        {/* 价格区间（全币种换算） */}
        <div className="space-y-1.5 text-xs">
          <span className="font-semibold text-secondary-foreground">
            账单价格区间（自动按汇率统一折算）
          </span>
          <div className="grid grid-cols-3 gap-2">
            <select
              value={filter.priceCurrency}
              onChange={(e) => update({ priceCurrency: e.target.value })}
              className="h-8 rounded-md border border-(--accent-4)/60 bg-background/70 px-2 text-xs">
              {SUPPORTED_CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} ({c.symbol})
                </option>
              ))}
            </select>
            <Input
              type="number"
              min="0"
              step="0.01"
              placeholder="最低价"
              className="h-8 text-xs"
              value={filter.minPrice}
              onChange={(e) => update({ minPrice: e.target.value })}
            />
            <Input
              type="number"
              min="0"
              step="0.01"
              placeholder="最高价"
              className="h-8 text-xs"
              value={filter.maxPrice}
              onChange={(e) => update({ maxPrice: e.target.value })}
            />
          </div>
        </div>

        {/* 续费与流量计费类型 */}
        <div className="grid grid-cols-2 gap-3 text-xs">
          <label className="space-y-1">
            <span className="font-semibold text-secondary-foreground block">
              自动续费
            </span>
            <select
              value={filter.autoRenewal}
              onChange={(e) =>
                update({
                  autoRenewal: e.target.value as AdvancedFilterState["autoRenewal"],
                })
              }
              className="w-full h-8 rounded-md border border-(--accent-4)/60 bg-background/70 px-2 text-xs">
              <option value="any">不限</option>
              <option value="yes">已开启</option>
              <option value="no">未开启</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-secondary-foreground block">
              流量统计方式
            </span>
            <select
              value={filter.trafficType}
              onChange={(e) =>
                update({
                  trafficType: e.target.value as AdvancedFilterState["trafficType"],
                })
              }
              className="w-full h-8 rounded-md border border-(--accent-4)/60 bg-background/70 px-2 text-xs">
              <option value="any">不限</option>
              <option value="sum">双向总和 (sum)</option>
              <option value="max">单向最大 (max)</option>
              <option value="min">单向最小 (min)</option>
              <option value="up">仅上传 (up)</option>
              <option value="down">仅下载 (down)</option>
            </select>
          </label>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-(--accent-4)/50">
          <Button
            size="sm"
            variant="ghost"
            className="gap-1.5"
            onClick={handleReset}>
            <RotateCcw className="size-3.5" />
            重置全部
          </Button>
          <Button size="sm" onClick={onClose}>
            完成
          </Button>
        </div>
      </div>
    </div>,
    getPortalContainer()
  );
}
