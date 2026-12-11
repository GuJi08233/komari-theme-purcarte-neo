import { type ReactNode, useEffect, useState, useMemo, useCallback } from "react";
import type { PublicInfo } from "@/types/node.d";
import { ConfigContext } from "./ConfigContext";
import { DEFAULT_CONFIG, type ConfigOptions, type SiteStatus } from "./default";
import { apiService, getWsService } from "@/services/api";
import Loading from "@/components/loading";
import { defaultTexts, otherTexts } from "./locales";
import { mergeTexts, deepMerge } from "@/utils/localeUtils";

interface ConfigProviderProps {
  children: ReactNode;
}

/**
 * 清理后端返回的 null/undefined 字段，并兼容 PurCarte 旧版拼写和背景模式配置
 */
function sanitizeThemeSettings(
  raw: Record<string, unknown> | null | undefined
): Partial<ConfigOptions> {
  if (!raw || typeof raw !== "object") return {};
  const cleaned: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (v !== null && v !== undefined) {
      cleaned[k] = v;
    }
  }
  // 兼容旧版拼写错误 backagroundAlignment -> backgroundAlignment
  if (!cleaned.backgroundAlignment && typeof cleaned.backagroundAlignment === "string") {
    cleaned.backgroundAlignment = cleaned.backagroundAlignment;
  }
  // 兼容旧版 enableVideoBackground -> backgroundMode
  if (!cleaned.backgroundMode && cleaned.enableVideoBackground === true) {
    cleaned.backgroundMode = "video";
  }
  return cleaned as Partial<ConfigOptions>;
}

/**
 * 配置提供者组件，用于将配置传递给子组件
 */
export function ConfigProvider({ children }: ConfigProviderProps) {
  const [publicSettings, setPublicSettings] = useState<PublicInfo | null>(null);
  const [config, setConfig] = useState<ConfigOptions | null>(null);
  const [siteStatus, setSiteStatus] = useState<SiteStatus>("public");
  const [previewConfig, setPreviewConfig] =
    useState<Partial<ConfigOptions> | null>(null);
  const [loading, setLoading] = useState(true);
  const [isLoaded, setIsLoaded] = useState(false);

  const loadConfig = useCallback(async () => {
    try {
      const { status, publicInfo } = await apiService.checkSiteStatus();
      setSiteStatus(status);
      setPublicSettings(publicInfo);

      let mergedConfig: ConfigOptions;
      if (publicInfo) {
        const themeSettings = sanitizeThemeSettings(
          publicInfo.theme_settings as Record<string, unknown> | null
        );
        mergedConfig = {
          ...DEFAULT_CONFIG,
          ...themeSettings,
          titleText:
            themeSettings.titleText ||
            publicInfo.sitename ||
            "Komari",
        };
      } else {
        mergedConfig = {
          ...DEFAULT_CONFIG,
          titleText: "Komari",
        };
      }
      setConfig(mergedConfig);

      // Initialize RPC for Komari >= 1.0.7
      if (mergedConfig.enableJsonRPC2Api) {
        const versionInfo = await apiService.getVersion();
        if (versionInfo && versionInfo.version) {
          const match = versionInfo.version.match(/(\d+)\.(\d+)\.(\d+)/);
          if (match) {
            const [, major, minor, patch] = match.map(Number);
            if (
              major > 1 ||
              (major === 1 && minor > 0) ||
              (major === 1 && minor === 0 && patch >= 7)
            ) {
              apiService.useRpc = true;
              getWsService().useRpc = true;
            }
          }
        }
      } else {
        apiService.useRpc = false;
        getWsService().useRpc = false;
      }
    } catch (error) {
      console.error("Failed to initialize site:", error);
      setConfig({ ...DEFAULT_CONFIG, titleText: "Komari" });
      setSiteStatus("private-unauthenticated");
    } finally {
      setLoading(false);
      setTimeout(() => setIsLoaded(true), 250);
    }
  }, []);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  const activeConfig = useMemo(() => {
    const base = config || DEFAULT_CONFIG;
    if (!previewConfig || Object.keys(previewConfig).length === 0) {
      return base;
    }
    const sanitizedPreview = sanitizeThemeSettings(
      previewConfig as Record<string, unknown>
    );
    return {
      ...base,
      ...sanitizedPreview,
    };
  }, [config, previewConfig]);

  const texts = useMemo(() => {
    const baseTexts = activeConfig.customTexts
      ? mergeTexts(defaultTexts, activeConfig.customTexts)
      : defaultTexts;
    return deepMerge(baseTexts, otherTexts);
  }, [activeConfig.customTexts]);

  const updatePreviewConfig = useCallback(
    (newConfig: Partial<ConfigOptions>) => {
      setPreviewConfig(newConfig);
    },
    []
  );

  const reloadConfig = useCallback(async () => {
    setLoading(true);
    await loadConfig();
  }, [loadConfig]);

  if (!isLoaded || !config) {
    return (
      <Loading text="加载配置中..." className={!loading ? "fade-out" : ""} />
    );
  }

  const resolvedTitle =
    activeConfig.titleText || publicSettings?.sitename || "Komari";

  return (
    <ConfigContext.Provider
      value={{
        ...activeConfig,
        titleText: resolvedTitle,
        publicSettings,
        siteStatus,
        texts,
        previewConfig,
        updatePreviewConfig,
        reloadConfig,
      }}>
      {children}
    </ConfigContext.Provider>
  );
}
