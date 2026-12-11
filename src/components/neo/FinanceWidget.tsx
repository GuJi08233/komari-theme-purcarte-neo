import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { X, Calculator, ArrowUpDown, Wallet } from "lucide-react";
import { useNodeData } from "@/contexts/NodeDataContext";
import { useAppConfig } from "@/config";
import { useLocale } from "@/config/hooks";
import { useFinance } from "@/contexts/FinanceContext";
import { useTheme } from "@/hooks/useTheme";
import {
  calcFleetFinance,
  calcNodeFinance,
  formatMoney,
  SUPPORTED_CURRENCIES,
} from "@/utils/financeUtils";
import { getDisplayNodeName } from "@/utils/privacyHelper";
import { getPortalContainer } from "@/utils/portal";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import Flag from "@/components/sections/Flag";

type SortBy = "weight" | "remaining" | "monthly" | "price";

export function FinanceWidget() {
  const { nodes } = useNodeData();
  const { enableFinanceTools, freeTag } = useAppConfig();
  const { t } = useLocale();
  const { privacyMode } = useTheme();
  const {
    currency,
    setCurrency,
    excludeFree,
    setExcludeFree,
    ratesToCny,
    rateSource,
    isFinanceOpen,
    setIsFinanceOpen,
    openTradeModal,
  } = useFinance();

  const [sortBy, setSortBy] = useState<SortBy>("remaining");

  const summary = useMemo(
    () => calcFleetFinance(nodes, currency, ratesToCny, excludeFree, freeTag),
    [nodes, currency, ratesToCny, excludeFree, freeTag]
  );

  const rows = useMemo(() => {
    const mapped = nodes
      .map((node, idx) => ({
        node,
        idx,
        finance: calcNodeFinance(node, currency, ratesToCny, freeTag),
      }))
      .filter((row) => !row.finance.isUnset && !(excludeFree && row.finance.isFree));

    mapped.sort((a, b) => {
      switch (sortBy) {
        case "remaining":
          return b.finance.remainingValueConverted - a.finance.remainingValueConverted;
        case "monthly":
          return b.finance.monthlyCostConverted - a.finance.monthlyCostConverted;
        case "price":
          return b.finance.cyclePriceConverted - a.finance.cyclePriceConverted;
        default:
          return a.node.weight - b.node.weight;
      }
    });
    return mapped;
  }, [nodes, currency, ratesToCny, freeTag, excludeFree, sortBy]);

  if (!enableFinanceTools || !isFinanceOpen) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/45 p-3 sm:p-6 text-sm"
      onClick={() => setIsFinanceOpen(false)}>
      <div
        className="purcarte-blur theme-card-style w-full max-w-3xl max-h-[85vh] flex flex-col p-4 sm:p-5 shadow-2xl fade-in text-foreground"
        onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-(--accent-4)/50">
          <div className="flex items-center gap-2">
            <Wallet className="size-5 text-(--accent-11)" />
            <h2 className="text-lg font-bold">{t("finance.title")}</h2>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-(--accent-a4) text-(--accent-11)">
              {rateSource === "live"
                ? t("finance.ratesSourceLive")
                : t("finance.ratesSourceFallback")}
            </span>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsFinanceOpen(false)}>
            <X className="size-5" />
          </Button>
        </div>

        {/* Summary KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 my-3 tabular-nums">
          <div className="rounded-lg border border-(--accent-4)/50 bg-background/40 p-2.5">
            <div className="text-xs text-secondary-foreground">
              {t("finance.totalValue")}
            </div>
            <div className="text-base sm:text-lg font-bold mt-0.5">
              {formatMoney(summary.totalValue, currency)}
            </div>
          </div>
          <div className="rounded-lg border border-(--accent-4)/50 bg-background/40 p-2.5">
            <div className="text-xs text-secondary-foreground">
              {t("finance.remainingValue")}
            </div>
            <div className="text-base sm:text-lg font-bold mt-0.5 text-(--accent-11)">
              {formatMoney(summary.remainingValue, currency)}
            </div>
          </div>
          <div className="rounded-lg border border-(--accent-4)/50 bg-background/40 p-2.5">
            <div className="text-xs text-secondary-foreground">
              {t("finance.monthlyExpense")}
            </div>
            <div className="text-base sm:text-lg font-bold mt-0.5">
              {formatMoney(summary.monthlyExpense, currency)}
            </div>
          </div>
          <div className="rounded-lg border border-(--accent-4)/50 bg-background/40 p-2.5">
            <div className="text-xs text-secondary-foreground">
              {t("finance.nodeCount")}
            </div>
            <div className="text-base sm:text-lg font-bold mt-0.5">
              {summary.billedNodeCount}
              <span className="text-xs font-normal text-secondary-foreground ml-1">
                / {nodes.length}
              </span>
            </div>
          </div>
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-(--accent-4)/50 text-xs">
          <div className="flex items-center gap-3 flex-wrap">
            <label className="flex items-center gap-1.5">
              <span className="text-secondary-foreground">
                {t("finance.currency")}:
              </span>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="rounded-md border border-(--accent-4)/60 bg-background/70 px-2 py-1 text-xs focus:outline-none">
                {SUPPORTED_CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <Switch checked={excludeFree} onCheckedChange={setExcludeFree} />
              <span>{t("finance.excludeFree")}</span>
            </label>
          </div>
          <div className="flex items-center gap-1.5">
            <ArrowUpDown className="size-3.5 text-secondary-foreground" />
            {(
              [
                ["remaining", "剩余价值"],
                ["monthly", "月均"],
                ["price", "账单"],
                ["weight", "默认"],
              ] as [SortBy, string][]
            ).map(([k, label]) => (
              <Button
                key={k}
                size="sm"
                variant={sortBy === k ? "secondary" : "ghost"}
                className="h-6 px-2 text-xs"
                onClick={() => setSortBy(k)}>
                {label}
              </Button>
            ))}
          </div>
        </div>

        {/* Node List */}
        <div className="flex-1 overflow-y-auto mt-3 space-y-1.5 pr-1">
          {rows.length === 0 ? (
            <div className="text-center py-8 text-sm text-secondary-foreground">
              暂无已设置价格的计费节点
            </div>
          ) : (
            rows.map(({ node, idx, finance }) => (
              <div
                key={node.uuid}
                onClick={() => openTradeModal(node)}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-(--accent-4)/40 bg-background/35 hover:bg-(--accent-a3) transition-colors cursor-pointer text-xs sm:text-sm">
                <div className="flex items-center gap-2 min-w-0">
                  <Flag flag={node.region} size="4" />
                  <span className="font-semibold truncate">
                    {getDisplayNodeName(node.name, privacyMode, idx)}
                  </span>
                  <span className="text-[11px] text-secondary-foreground shrink-0 hidden sm:inline">
                    {finance.isFree
                      ? t("finance.free")
                      : finance.isOneTime
                      ? t("finance.oneTime")
                      : finance.daysLeft !== null
                      ? finance.isLongTerm
                        ? "长期"
                        : finance.isExpired
                        ? "已过期"
                        : `余 ${finance.daysLeft} 天`
                      : ""}
                  </span>
                </div>
                <div className="flex items-center gap-3 shrink-0 tabular-nums">
                  <div className="text-right">
                    <div className="font-bold text-(--accent-11)">
                      {formatMoney(finance.remainingValueConverted, currency)}
                    </div>
                    <div className="text-[11px] text-secondary-foreground">
                      {formatMoney(finance.monthlyCostConverted, currency)}/月
                    </div>
                  </div>
                  <Calculator className="size-4 text-secondary-foreground" />
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>,
    getPortalContainer()
  );
}
