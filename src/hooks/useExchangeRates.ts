import { useEffect, useMemo, useState } from "react";
import { buildFallbackRates, SUPPORTED_CURRENCIES } from "@/utils/financeUtils";

interface CachedRates {
  ratesToCny: Record<string, number>;
  fetchedAt: number;
}

const STORAGE_KEY = "purcarte_neo_fx_rates_v1";
const TTL_MS = 60 * 60 * 1000; // 1 小时缓存

async function fetchWithTimeout(url: string, timeoutMs = 4500): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchLiveRatesToCny(
  fallback: Record<string, number>
): Promise<Record<string, number> | null> {
  const sources = [
    async () => {
      const res = await fetchWithTimeout(
        "https://api.exchangerate-api.com/v4/latest/CNY"
      );
      if (!res.ok) return null;
      const json = await res.json();
      return json?.rates as Record<string, number> | undefined;
    },
    async () => {
      const res = await fetchWithTimeout(
        "https://api.frankfurter.app/latest?from=CNY"
      );
      if (!res.ok) return null;
      const json = await res.json();
      return json?.rates as Record<string, number> | undefined;
    },
  ];

  for (const load of sources) {
    try {
      const perCny = await load();
      if (!perCny || typeof perCny !== "object") continue;
      const toCny: Record<string, number> = { ...fallback, CNY: 1 };
      let updated = 0;
      for (const cur of SUPPORTED_CURRENCIES) {
        if (cur.code === "CNY") continue;
        const ratePerCny = perCny[cur.code];
        if (typeof ratePerCny === "number" && ratePerCny > 0) {
          toCny[cur.code] = 1 / ratePerCny;
          updated++;
        }
      }
      if (updated >= 3) {
        return toCny;
      }
    } catch {
      // 尝试下一个来源
    }
  }
  return null;
}

export function useExchangeRates(
  enabled: boolean,
  usdFallback = 7.2,
  eurFallback = 7.8
) {
  const fallbackRates = useMemo(
    () => buildFallbackRates(usdFallback, eurFallback),
    [usdFallback, eurFallback]
  );

  const [liveRates, setLiveRates] = useState<Record<string, number> | null>(() => {
    if (!enabled) return null;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed: CachedRates = JSON.parse(raw);
      if (parsed?.ratesToCny && Date.now() - parsed.fetchedAt < TTL_MS) {
        return parsed.ratesToCny;
      }
    } catch {
      // ignore
    }
    return null;
  });

  useEffect(() => {
    if (!enabled) return;

    // 缓存有效则无需重复请求
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed: CachedRates = JSON.parse(raw);
        if (parsed?.ratesToCny && Date.now() - parsed.fetchedAt < TTL_MS) {
          setLiveRates(parsed.ratesToCny);
          return;
        }
      }
    } catch {
      // ignore
    }

    let cancelled = false;
    fetchLiveRatesToCny(fallbackRates).then((rates) => {
      if (cancelled || !rates) return;
      setLiveRates(rates);
      try {
        const entry: CachedRates = { ratesToCny: rates, fetchedAt: Date.now() };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(entry));
      } catch {
        // ignore
      }
    });

    return () => {
      cancelled = true;
    };
  }, [enabled, fallbackRates]);

  const ratesToCny = useMemo(
    () => (enabled && liveRates ? { ...fallbackRates, ...liveRates } : fallbackRates),
    [enabled, liveRates, fallbackRates]
  );

  const rateSource: "live" | "fallback" =
    enabled && liveRates ? "live" : "fallback";

  return { ratesToCny, rateSource };
}
