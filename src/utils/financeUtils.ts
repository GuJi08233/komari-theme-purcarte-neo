import type { NodeData } from "@/types/node";

export interface CurrencyMeta {
  code: string;
  symbol: string;
  label: string;
  fallbackToCny: number; // 1 unit -> CNY
}

export const SUPPORTED_CURRENCIES: CurrencyMeta[] = [
  { code: "CNY", symbol: "¥", label: "人民币 (CNY)", fallbackToCny: 1 },
  { code: "USD", symbol: "$", label: "美元 (USD)", fallbackToCny: 7.2 },
  { code: "EUR", symbol: "€", label: "欧元 (EUR)", fallbackToCny: 7.8 },
  { code: "GBP", symbol: "£", label: "英镑 (GBP)", fallbackToCny: 9.1 },
  { code: "HKD", symbol: "HK$", label: "港币 (HKD)", fallbackToCny: 0.92 },
  { code: "JPY", symbol: "JP¥", label: "日元 (JPY)", fallbackToCny: 0.048 },
  { code: "CAD", symbol: "CA$", label: "加元 (CAD)", fallbackToCny: 5.2 },
  { code: "AUD", symbol: "A$", label: "澳元 (AUD)", fallbackToCny: 4.7 },
  { code: "SGD", symbol: "S$", label: "新元 (SGD)", fallbackToCny: 5.4 },
  { code: "TWD", symbol: "NT$", label: "新台币 (TWD)", fallbackToCny: 0.22 },
  { code: "KRW", symbol: "₩", label: "韩元 (KRW)", fallbackToCny: 0.0052 },
  { code: "RUB", symbol: "₽", label: "卢布 (RUB)", fallbackToCny: 0.075 },
  { code: "TRY", symbol: "₺", label: "里拉 (TRY)", fallbackToCny: 0.21 },
  { code: "CHF", symbol: "CHF", label: "瑞郎 (CHF)", fallbackToCny: 8.1 },
  { code: "INR", symbol: "₹", label: "卢比 (INR)", fallbackToCny: 0.086 },
];

export const CURRENCY_META_MAP: Record<string, CurrencyMeta> = Object.fromEntries(
  SUPPORTED_CURRENCIES.map((c) => [c.code, c])
);

export function buildFallbackRates(usdCny = 7.2, eurCny = 7.8): Record<string, number> {
  const rates: Record<string, number> = {};
  for (const c of SUPPORTED_CURRENCIES) {
    rates[c.code] = c.fallbackToCny;
  }
  if (Number.isFinite(usdCny) && usdCny > 0) rates.USD = usdCny;
  if (Number.isFinite(eurCny) && eurCny > 0) rates.EUR = eurCny;
  return rates;
}

export function normalizeCurrencyToCode(raw?: string | null): string {
  if (!raw) return "CNY";
  const s = raw.trim();
  const upper = s.toUpperCase();
  if (CURRENCY_META_MAP[upper]) return upper;
  if (s === "¥" || s === "￥" || s === "RMB" || s === "元") return "CNY";
  if (s === "$" || upper === "US$" || upper === "USD$") return "USD";
  if (s === "€") return "EUR";
  if (s === "£") return "GBP";
  if (upper === "HK$" || upper === "HKD$") return "HKD";
  if (upper === "NT$" || upper === "TWD$") return "TWD";
  if (upper === "CA$" || upper === "C$") return "CAD";
  if (upper === "A$" || upper === "AU$") return "AUD";
  if (upper === "S$" || upper === "SG$") return "SGD";
  if (upper === "JP¥" || upper === "JPY¥") return "JPY";
  if (s === "₩") return "KRW";
  if (s === "₽") return "RUB";
  if (s === "₺") return "TRY";
  if (s === "₹") return "INR";
  return "CNY";
}

export function getCurrencySymbol(code: string): string {
  const norm = normalizeCurrencyToCode(code);
  return CURRENCY_META_MAP[norm]?.symbol || norm;
}

export function convertCurrency(
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  ratesToCny: Record<string, number>
): number {
  if (!Number.isFinite(amount) || amount === 0) return 0;
  const from = normalizeCurrencyToCode(fromCurrency);
  const to = normalizeCurrencyToCode(toCurrency);
  if (from === to) return amount;
  const fromRate = ratesToCny[from] ?? CURRENCY_META_MAP[from]?.fallbackToCny ?? 1;
  const toRate = ratesToCny[to] ?? CURRENCY_META_MAP[to]?.fallbackToCny ?? 1;
  if (toRate <= 0) return amount;
  return (amount * fromRate) / toRate;
}

export function formatMoney(amount: number, currency: string): string {
  const code = normalizeCurrencyToCode(currency);
  const symbol = getCurrencySymbol(code);
  if (!Number.isFinite(amount)) return `${symbol}0.00`;
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";
  const formatted =
    code === "JPY" || code === "KRW"
      ? Math.round(abs).toLocaleString("zh-CN")
      : abs.toLocaleString("zh-CN", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        });
  return `${sign}${symbol}${formatted}`;
}

export function isNodeFree(node: NodeData, freeTag = "白嫖中"): boolean {
  if (node.price === -1) return true;
  if (!freeTag || !node.tags) return false;
  const needle = freeTag.trim().toLowerCase();
  if (!needle) return false;
  return node.tags
    .split(";")
    .map((t) => t.replace(/<\w+>$/, "").trim().toLowerCase())
    .some((t) => t === needle);
}

export interface NodeFinanceSummary {
  isFree: boolean;
  isUnset: boolean;
  isOneTime: boolean;
  isLongTerm: boolean;
  isExpired: boolean;
  originalCurrencyCode: string;
  originalPrice: number;
  billingCycle: number;
  cyclePriceConverted: number;
  monthlyCostConverted: number;
  remainingValueConverted: number;
  daysLeft: number | null;
}

export function calcNodeFinance(
  node: NodeData,
  targetCurrency: string,
  ratesToCny: Record<string, number>,
  freeTag = "白嫖中",
  referenceDateMs: number = Date.now()
): NodeFinanceSummary {
  const free = isNodeFree(node, freeTag);
  const unset = !free && (!node.price || node.price <= 0);
  const oneTime = node.billing_cycle < 0;
  const origCode = normalizeCurrencyToCode(node.currency);

  let daysLeft: number | null = null;
  if (node.expired_at) {
    const expTs = new Date(node.expired_at).getTime();
    if (Number.isFinite(expTs) && expTs > 0) {
      daysLeft = Math.ceil((expTs - referenceDateMs) / (1000 * 60 * 60 * 24));
    }
  }

  const longTerm = daysLeft !== null && daysLeft > 36500;
  const expired = daysLeft !== null && daysLeft < 0;

  if (free || unset) {
    return {
      isFree: free,
      isUnset: unset,
      isOneTime: oneTime,
      isLongTerm: longTerm,
      isExpired: expired,
      originalCurrencyCode: origCode,
      originalPrice: node.price || 0,
      billingCycle: node.billing_cycle || 0,
      cyclePriceConverted: 0,
      monthlyCostConverted: 0,
      remainingValueConverted: 0,
      daysLeft,
    };
  }

  const cyclePriceConverted = convertCurrency(
    node.price,
    origCode,
    targetCurrency,
    ratesToCny
  );

  const cycle = node.billing_cycle > 0 ? node.billing_cycle : 30;
  const monthlyCostConverted =
    oneTime || longTerm ? 0 : (cyclePriceConverted / cycle) * 30;

  let remainingValueConverted = 0;
  if (oneTime || longTerm) {
    remainingValueConverted = cyclePriceConverted;
  } else if (daysLeft === null) {
    remainingValueConverted = cyclePriceConverted;
  } else if (daysLeft <= 0) {
    remainingValueConverted = 0;
  } else {
    remainingValueConverted = cyclePriceConverted * (daysLeft / cycle);
  }

  return {
    isFree: false,
    isUnset: false,
    isOneTime: oneTime,
    isLongTerm: longTerm,
    isExpired: expired,
    originalCurrencyCode: origCode,
    originalPrice: node.price,
    billingCycle: node.billing_cycle,
    cyclePriceConverted,
    monthlyCostConverted,
    remainingValueConverted,
    daysLeft,
  };
}

export interface FleetFinanceSummary {
  billedNodeCount: number;
  freeNodeCount: number;
  totalValue: number;
  remainingValue: number;
  monthlyExpense: number;
}

export function calcFleetFinance(
  nodes: NodeData[],
  targetCurrency: string,
  ratesToCny: Record<string, number>,
  excludeFree: boolean,
  freeTag = "白嫖中"
): FleetFinanceSummary {
  let billedNodeCount = 0;
  let freeNodeCount = 0;
  let totalValue = 0;
  let remainingValue = 0;
  let monthlyExpense = 0;

  for (const node of nodes) {
    const info = calcNodeFinance(node, targetCurrency, ratesToCny, freeTag);
    if (info.isFree) {
      freeNodeCount++;
      if (excludeFree) continue;
    }
    if (info.isUnset) continue;
    billedNodeCount++;
    totalValue += info.cyclePriceConverted;
    remainingValue += info.remainingValueConverted;
    monthlyExpense += info.monthlyCostConverted;
  }

  return {
    billedNodeCount,
    freeNodeCount,
    totalValue,
    remainingValue,
    monthlyExpense,
  };
}
