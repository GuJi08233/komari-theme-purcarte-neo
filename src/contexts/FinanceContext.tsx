import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { NodeData } from "@/types/node";
import { useAppConfig } from "@/config";
import { useNodeData } from "@/contexts/NodeDataContext";
import { useExchangeRates } from "@/hooks/useExchangeRates";
import { normalizeCurrencyToCode } from "@/utils/financeUtils";

export interface TradePreset {
  date?: string;
  amount?: string;
  currency?: string;
}

interface FinanceContextType {
  currency: string;
  setCurrency: (code: string) => void;
  excludeFree: boolean;
  setExcludeFree: (exclude: boolean) => void;
  ratesToCny: Record<string, number>;
  rateSource: "live" | "fallback";
  isFinanceOpen: boolean;
  setIsFinanceOpen: (open: boolean) => void;
  tradeNode: NodeData | null;
  tradePreset: TradePreset | null;
  openTradeModal: (node: NodeData, preset?: TradePreset) => void;
  closeTradeModal: () => void;
}

const FinanceContext = createContext<FinanceContextType>({
  currency: "CNY",
  setCurrency: () => {},
  excludeFree: true,
  setExcludeFree: () => {},
  ratesToCny: { CNY: 1, USD: 7.2, EUR: 7.8 },
  rateSource: "fallback",
  isFinanceOpen: false,
  setIsFinanceOpen: () => {},
  tradeNode: null,
  tradePreset: null,
  openTradeModal: () => {},
  closeTradeModal: () => {},
});

export function FinanceProvider({ children }: { children: ReactNode }) {
  const {
    enableFinanceTools,
    enableLiveExchangeRates,
    financeDefaultCurrency,
    financeUsdRate,
    financeEurRate,
  } = useAppConfig();
  const { nodes } = useNodeData();

  const { ratesToCny, rateSource } = useExchangeRates(
    enableFinanceTools && enableLiveExchangeRates,
    financeUsdRate,
    financeEurRate
  );

  const [currency, setCurrencyState] = useState<string>(() => {
    try {
      const saved = localStorage.getItem("purcarte_neo_fin_currency");
      if (saved) return normalizeCurrencyToCode(saved);
    } catch {
      // ignore
    }
    return normalizeCurrencyToCode(financeDefaultCurrency || "CNY");
  });

  const [excludeFree, setExcludeFreeState] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem("purcarte_neo_fin_exclude_free");
      if (saved !== null) return saved === "true";
    } catch {
      // ignore
    }
    return true;
  });

  const [isFinanceOpen, setIsFinanceOpen] = useState(false);
  const [tradeNode, setTradeNode] = useState<NodeData | null>(null);
  const [tradePreset, setTradePreset] = useState<TradePreset | null>(null);
  const deepLinkHandledRef = useRef(false);

  const setCurrency = useCallback((code: string) => {
    const norm = normalizeCurrencyToCode(code);
    setCurrencyState(norm);
    try {
      localStorage.setItem("purcarte_neo_fin_currency", norm);
    } catch {
      // ignore
    }
  }, []);

  const setExcludeFree = useCallback((exclude: boolean) => {
    setExcludeFreeState(exclude);
    try {
      localStorage.setItem("purcarte_neo_fin_exclude_free", String(exclude));
    } catch {
      // ignore
    }
  }, []);

  const openTradeModal = useCallback((node: NodeData, preset?: TradePreset) => {
    setTradeNode(node);
    setTradePreset(preset || null);
  }, []);

  const closeTradeModal = useCallback(() => {
    setTradeNode(null);
    setTradePreset(null);
  }, []);

  // 支持分享链接自动打开交易计算器 (?tm_node=<uuid>&tm_date=...&tm_amount=...&tm_cur=...)
  useEffect(() => {
    if (deepLinkHandledRef.current || !enableFinanceTools || nodes.length === 0) {
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const tmNode = params.get("tm_node");
    if (!tmNode) return;
    const found = nodes.find((n) => n.uuid === tmNode);
    if (found) {
      deepLinkHandledRef.current = true;
      setTradeNode(found);
      setTradePreset({
        date: params.get("tm_date") || undefined,
        amount: params.get("tm_amount") || undefined,
        currency: params.get("tm_cur") || undefined,
      });
    }
  }, [nodes, enableFinanceTools]);

  const value = useMemo(
    () => ({
      currency,
      setCurrency,
      excludeFree,
      setExcludeFree,
      ratesToCny,
      rateSource,
      isFinanceOpen,
      setIsFinanceOpen,
      tradeNode,
      tradePreset,
      openTradeModal,
      closeTradeModal,
    }),
    [
      currency,
      setCurrency,
      excludeFree,
      setExcludeFree,
      ratesToCny,
      rateSource,
      isFinanceOpen,
      tradeNode,
      tradePreset,
      openTradeModal,
      closeTradeModal,
    ]
  );

  return (
    <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useFinance() {
  return useContext(FinanceContext);
}
