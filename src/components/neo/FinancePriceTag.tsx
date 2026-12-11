import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Calculator } from "lucide-react";
import type { NodeData } from "@/types/node";
import { useAppConfig } from "@/config";
import { useFinance } from "@/contexts/FinanceContext";
import { calcNodeFinance, formatMoney } from "@/utils/financeUtils";
import { getPortalContainer } from "@/utils/portal";
import { Button } from "@/components/ui/button";

interface FinancePriceTagProps {
  node: NodeData;
  children: ReactNode;
}

export function FinancePriceTag({ node, children }: FinancePriceTagProps) {
  const { enableFinanceTools, freeTag } = useAppConfig();
  const { currency, ratesToCny, openTradeModal } = useFinance();
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const triggerRef = useRef<HTMLSpanElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const info = calcNodeFinance(node, currency, ratesToCny, freeTag);

  useEffect(() => {
    if (!pinned) return;
    const onDocClick = (e: MouseEvent) => {
      if (
        popoverRef.current?.contains(e.target as Node) ||
        triggerRef.current?.contains(e.target as Node)
      ) {
        return;
      }
      setPinned(false);
      setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [pinned]);

  if (!enableFinanceTools || info.isUnset) {
    return <>{children}</>;
  }

  const updatePos = () => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const width = 236;
    const left = Math.max(
      12,
      Math.min(window.innerWidth - width - 12, rect.left)
    );
    const spaceBelow = window.innerHeight - rect.bottom;
    const top = spaceBelow > 195 ? rect.bottom + 6 : Math.max(12, rect.top - 188);
    setPos({ top, left });
  };

  const handleEnter = () => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    updatePos();
    setOpen(true);
  };

  const handleLeave = () => {
    if (pinned) return;
    hideTimer.current = setTimeout(() => setOpen(false), 140);
  };

  return (
    <>
      <span
        ref={triggerRef}
        className="inline-flex cursor-pointer"
        onMouseEnter={handleEnter}
        onMouseLeave={handleLeave}
        onClick={(e) => {
          e.stopPropagation();
          updatePos();
          setPinned((p) => {
            const next = !p;
            setOpen(next);
            return next;
          });
        }}>
        {children}
      </span>

      {open &&
        createPortal(
          <div
            ref={popoverRef}
            onMouseEnter={handleEnter}
            onMouseLeave={handleLeave}
            onClick={(e) => e.stopPropagation()}
            style={{ top: pos.top, left: pos.left, width: 236 }}
            className="fixed z-[90] purcarte-blur theme-card-style p-3 shadow-xl text-xs text-foreground space-y-2 fade-in">
            <div className="flex items-center justify-between border-b border-(--accent-4)/50 pb-1.5">
              <span className="font-bold truncate pr-2">{node.name}</span>
              <span className="text-secondary-foreground shrink-0">
                {info.isFree
                  ? "免费"
                  : info.isOneTime
                  ? "一次性"
                  : `${info.billingCycle}天周期`}
              </span>
            </div>

            {info.isFree ? (
              <div className="text-emerald-600 dark:text-emerald-400 font-medium">
                当前标记为免费节点
              </div>
            ) : (
              <div className="space-y-1 tabular-nums">
                <div className="flex justify-between">
                  <span className="text-secondary-foreground">折合账单</span>
                  <span className="font-semibold">
                    {formatMoney(info.cyclePriceConverted, currency)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-secondary-foreground">折合月均</span>
                  <span className="font-semibold">
                    {formatMoney(info.monthlyCostConverted, currency)}/月
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-secondary-foreground">当前剩余价值</span>
                  <span className="font-bold text-(--accent-11)">
                    {formatMoney(info.remainingValueConverted, currency)}
                  </span>
                </div>
                {info.daysLeft !== null && (
                  <div className="flex justify-between">
                    <span className="text-secondary-foreground">剩余天数</span>
                    <span>
                      {info.isLongTerm
                        ? "长期"
                        : info.isExpired
                        ? "已过期"
                        : `${info.daysLeft} 天`}
                    </span>
                  </div>
                )}
              </div>
            )}

            <Button
              size="sm"
              variant="secondary"
              className="w-full h-7 text-xs gap-1.5"
              onClick={() => {
                setOpen(false);
                setPinned(false);
                openTradeModal(node);
              }}>
              <Calculator className="size-3.5" />
              打开交易计算器
            </Button>
          </div>,
          getPortalContainer()
        )}
    </>
  );
}
