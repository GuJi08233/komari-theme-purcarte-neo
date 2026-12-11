import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X, Share2, Download, Calculator } from "lucide-react";
import { toast } from "sonner";
import { useAppConfig } from "@/config";
import { useLocale } from "@/config/hooks";
import { useFinance } from "@/contexts/FinanceContext";
import { useTheme } from "@/hooks/useTheme";
import {
  calcNodeFinance,
  convertCurrency,
  formatMoney,
  SUPPORTED_CURRENCIES,
} from "@/utils/financeUtils";
import { formatBytes, formatPrice, formatTrafficLimit } from "@/utils";
import { getDisplayNodeName } from "@/utils/privacyHelper";
import { getPortalContainer } from "@/utils/portal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Flag from "@/components/sections/Flag";

function todayInputDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function ServerTradeModal() {
  const { freeTag } = useAppConfig();
  const { t } = useLocale();
  const { appearance, privacyMode } = useTheme();
  const {
    currency: globalCurrency,
    ratesToCny,
    tradeNode,
    tradePreset,
    closeTradeModal,
  } = useFinance();

  const [tradeDate, setTradeDate] = useState(todayInputDate);
  const [tradeCurrency, setTradeCurrency] = useState(globalCurrency);
  const [tradeAmount, setTradeAmount] = useState("");
  const [exporting, setExporting] = useState(false);
  const cardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!tradeNode) return;
    setTradeDate(tradePreset?.date || todayInputDate());
    setTradeCurrency(tradePreset?.currency || globalCurrency);
    setTradeAmount(tradePreset?.amount || "");
  }, [tradeNode, tradePreset, globalCurrency]);

  const refDateMs = useMemo(() => {
    const parsed = new Date(`${tradeDate}T00:00:00+08:00`).getTime();
    return Number.isFinite(parsed) ? parsed : Date.now();
  }, [tradeDate]);

  const finance = useMemo(() => {
    if (!tradeNode) return null;
    return calcNodeFinance(
      tradeNode,
      tradeCurrency,
      ratesToCny,
      freeTag,
      refDateMs
    );
  }, [tradeNode, tradeCurrency, ratesToCny, freeTag, refDateMs]);

  if (!tradeNode || !finance) return null;

  const parsedTradeAmount = Number(tradeAmount);
  const hasTradeAmount =
    tradeAmount.trim() !== "" &&
    Number.isFinite(parsedTradeAmount) &&
    parsedTradeAmount >= 0;

  const remainingValue = finance.remainingValueConverted;
  const premiumAmount = hasTradeAmount ? parsedTradeAmount - remainingValue : null;
  const premiumRate =
    hasTradeAmount && remainingValue > 0
      ? ((parsedTradeAmount - remainingValue) / remainingValue) * 100
      : null;

  const handleCopyShareLink = async () => {
    const url = new URL(window.location.origin + "/");
    url.searchParams.set("tm_node", tradeNode.uuid);
    url.searchParams.set("tm_date", tradeDate);
    url.searchParams.set("tm_cur", tradeCurrency);
    if (tradeAmount.trim()) {
      url.searchParams.set("tm_amount", tradeAmount.trim());
    }
    try {
      await navigator.clipboard.writeText(url.toString());
      toast.success(t("finance.linkCopied"));
    } catch {
      toast.error("复制失败，请手动复制地址栏链接");
    }
  };

  const handleExportPng = async () => {
    if (!cardRef.current || exporting) return;
    setExporting(true);
    try {
      // 动态按需加载 html2canvas-pro，不打入首页主包
      const { default: html2canvas } = await import("html2canvas-pro");
      const bgColor = appearance === "dark" ? "#141821" : "#ffffff";
      const canvas = await html2canvas(cardRef.current, {
        scale: 2,
        backgroundColor: bgColor,
        useCORS: true,
        logging: false,
      });

      const link = document.createElement("a");
      const safeName = tradeNode.name.replace(/[^\w\u4e00-\u9fa5-]+/g, "_");
      link.download = `${safeName}-trade-${tradeDate}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
      toast.success(t("finance.exportSuccess"));
    } catch (err) {
      console.error("Export PNG failed:", err);
      toast.error(t("finance.exportFailed"));
    } finally {
      setExporting(false);
    }
  };

  const displayName = getDisplayNodeName(tradeNode.name, privacyMode);
  const origPriceStr =
    formatPrice(tradeNode.price, tradeNode.currency, tradeNode.billing_cycle) ||
    "未设置";
  const cnyRemaining = convertCurrency(
    remainingValue,
    tradeCurrency,
    "CNY",
    ratesToCny
  );

  return createPortal(
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/50 p-3 sm:p-5 text-sm"
      onClick={closeTradeModal}>
      <div
        className="purcarte-blur theme-card-style w-full max-w-lg max-h-[90vh] overflow-y-auto p-4 sm:p-5 shadow-2xl fade-in text-foreground"
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between pb-3 border-b border-(--accent-4)/50">
          <div className="flex items-center gap-2">
            <Calculator className="size-5 text-(--accent-11)" />
            <h3 className="text-base sm:text-lg font-bold">
              {t("finance.tradeCalc")}
            </h3>
          </div>
          <Button variant="ghost" size="icon" onClick={closeTradeModal}>
            <X className="size-5" />
          </Button>
        </div>

        {/* 导出区域 */}
        <div
          ref={cardRef}
          className="mt-3 rounded-xl border border-(--accent-4)/50 bg-background/60 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Flag flag={tradeNode.region} size="6" />
              <div className="min-w-0">
                <div className="font-bold text-base truncate">{displayName}</div>
                <div className="text-xs text-secondary-foreground truncate">
                  {tradeNode.cpu_cores}C / {formatBytes(tradeNode.mem_total)} /{" "}
                  {formatBytes(tradeNode.disk_total)}
                  {tradeNode.virtualization ? ` · ${tradeNode.virtualization}` : ""}
                </div>
              </div>
            </div>
            <span className="text-xs font-semibold px-2 py-1 rounded-md bg-(--accent-a4) text-(--accent-11) shrink-0">
              {origPriceStr}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs border-y border-(--accent-4)/40 py-2.5">
            <div>
              <span className="text-secondary-foreground">到期日期：</span>
              <span className="font-medium">
                {finance.isLongTerm
                  ? "长期"
                  : tradeNode.expired_at &&
                    new Date(tradeNode.expired_at).getTime() > 0
                  ? new Date(tradeNode.expired_at).toLocaleDateString("zh-CN")
                  : "未设置"}
              </span>
            </div>
            <div>
              <span className="text-secondary-foreground">剩余天数：</span>
              <span className="font-medium tabular-nums">
                {finance.isLongTerm
                  ? "长期"
                  : finance.daysLeft !== null
                  ? finance.daysLeft < 0
                    ? "已过期"
                    : `${finance.daysLeft} 天`
                  : "N/A"}
              </span>
            </div>
            <div className="col-span-2">
              <span className="text-secondary-foreground">流量配额：</span>
              <span className="font-medium">
                {formatTrafficLimit(
                  tradeNode.traffic_limit,
                  tradeNode.traffic_limit_type
                )}
              </span>
            </div>
          </div>

          {/* 估值结果卡片 */}
          <div className="grid grid-cols-2 gap-2.5 tabular-nums">
            <div className="rounded-lg bg-(--accent-a3) p-2.5">
              <div className="text-[11px] text-secondary-foreground">
                {tradeDate} 剩余价值
              </div>
              <div className="text-lg font-bold text-(--accent-11)">
                {formatMoney(remainingValue, tradeCurrency)}
              </div>
              {tradeCurrency !== "CNY" && (
                <div className="text-[11px] text-secondary-foreground">
                  ≈ {formatMoney(cnyRemaining, "CNY")}
                </div>
              )}
            </div>
            <div className="rounded-lg bg-background/60 border border-(--accent-4)/40 p-2.5">
              <div className="text-[11px] text-secondary-foreground">
                {t("finance.premiumAmount")} / {t("finance.premiumRate")}
              </div>
              {premiumAmount !== null ? (
                <>
                  <div
                    className={`text-lg font-bold ${
                      premiumAmount > 0
                        ? "text-rose-500"
                        : premiumAmount < 0
                        ? "text-emerald-500"
                        : "text-foreground"
                    }`}>
                    {premiumAmount > 0 ? "+" : ""}
                    {formatMoney(premiumAmount, tradeCurrency)}
                  </div>
                  <div className="text-[11px] text-secondary-foreground">
                    {premiumRate !== null
                      ? `${premiumRate > 0 ? "+" : ""}${premiumRate.toFixed(1)}%`
                      : "--"}
                  </div>
                </>
              ) : (
                <div className="text-sm text-secondary-foreground mt-1">
                  输入成交金额后自动计算
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 交互输入区 */}
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <label className="space-y-1">
            <span className="text-secondary-foreground block">
              {t("finance.tradeDate")}
            </span>
            <Input
              type="date"
              value={tradeDate}
              onChange={(e) => setTradeDate(e.target.value)}
              className="h-8 text-xs"
            />
          </label>
          <label className="space-y-1">
            <span className="text-secondary-foreground block">
              {t("finance.currency")}
            </span>
            <select
              value={tradeCurrency}
              onChange={(e) => setTradeCurrency(e.target.value)}
              className="w-full h-8 rounded-md border border-(--accent-4)/60 bg-background/70 px-2 text-xs focus:outline-none">
              {SUPPORTED_CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} ({c.symbol})
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-secondary-foreground block">
              {t("finance.tradeAmount")}
            </span>
            <Input
              type="number"
              min="0"
              step="0.01"
              placeholder="例如 120"
              value={tradeAmount}
              onChange={(e) => setTradeAmount(e.target.value)}
              className="h-8 text-xs"
            />
          </label>
        </div>

        {/* 操作按钮 */}
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <Button
            size="sm"
            variant="secondary"
            className="gap-1.5"
            onClick={handleCopyShareLink}>
            <Share2 className="size-3.5" />
            {t("finance.shareLink")}
          </Button>
          <Button
            size="sm"
            variant="default"
            disabled={exporting}
            className="gap-1.5"
            onClick={handleExportPng}>
            <Download className="size-3.5" />
            {exporting ? "导出中..." : t("finance.exportPng")}
          </Button>
        </div>
      </div>
    </div>,
    getPortalContainer()
  );
}
