import { useState, useEffect, createContext, useContext, useRef, useCallback } from "react";
import { useIsMobile } from "@/hooks/useMobile";
import { useAppConfig } from "@/config";
import { DEFAULT_CONFIG, allAppearance, allColors } from "@/config/default";
import type { AppearanceType, ColorType, ViewModeType } from "@/config/default";

type themeAppearanceType = "light" | "dark";
const defaultThemeAppearance: themeAppearanceType = "light";

export interface StatusCardsVisibility {
  currentTime: boolean;
  currentOnline: boolean;
  regionOverview: boolean;
  trafficOverview: boolean;
  networkSpeed: boolean;
  assetValue: boolean;
  monthlyExpense: boolean;
}

export interface ThemeContextType {
  appearance: themeAppearanceType;
  rawAppearance: AppearanceType;
  setAppearance: (appearance: AppearanceType) => void;
  color: ColorType;
  setColor: (color: ColorType) => void;
  viewMode: ViewModeType;
  setViewMode: (mode: ViewModeType) => void;
  statusCardsVisibility: StatusCardsVisibility;
  setStatusCardsVisibility: (
    visibility: Partial<StatusCardsVisibility>
  ) => void;
  privacyMode: boolean;
  setPrivacyMode: (enabled: boolean) => void;
  togglePrivacyMode: () => void;
  pinnedUuids: string[];
  togglePinNode: (uuid: string) => void;
  isNodePinned: (uuid: string) => boolean;
}

const DEFAULT_VISIBILITY: StatusCardsVisibility = {
  currentTime: true,
  currentOnline: true,
  regionOverview: true,
  trafficOverview: true,
  networkSpeed: true,
  assetValue: true,
  monthlyExpense: true,
};

export const ThemeContext = createContext<ThemeContextType>({
  appearance: defaultThemeAppearance,
  rawAppearance: DEFAULT_CONFIG.selectedDefaultAppearance as AppearanceType,
  setAppearance: () => {},
  color: DEFAULT_CONFIG.selectThemeColor as ColorType,
  setColor: () => {},
  viewMode: DEFAULT_CONFIG.selectedDefaultView as ViewModeType,
  setViewMode: () => {},
  statusCardsVisibility: DEFAULT_VISIBILITY,
  setStatusCardsVisibility: () => {},
  privacyMode: false,
  setPrivacyMode: () => {},
  togglePrivacyMode: () => {},
  pinnedUuids: [],
  togglePinNode: () => {},
  isNodePinned: () => false,
});

function parseStatusVisibility(str: string): StatusCardsVisibility {
  const result: StatusCardsVisibility = { ...DEFAULT_VISIBILITY };
  if (!str) return result;
  str.split(",").forEach((item) => {
    const [key, value] = item.split(":").map((s) => s.trim());
    if (key in result) {
      result[key as keyof StatusCardsVisibility] = value === "true";
    }
  });
  return result;
}

export const useSystemTheme = (
  appearance: AppearanceType
): themeAppearanceType => {
  const [systemTheme, setSystemTheme] = useState<themeAppearanceType>(() => {
    if (typeof window !== "undefined" && window.matchMedia) {
      return window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light";
    }
    return "light";
  });

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = (e: MediaQueryListEvent) => {
      setSystemTheme(e.matches ? "dark" : "light");
    };
    mediaQuery.addEventListener("change", handleChange);
    return () => mediaQuery.removeEventListener("change", handleChange);
  }, []);

  if (appearance === "system") {
    return systemTheme;
  }
  return appearance as themeAppearanceType;
};

const useStoredState = <T,>(
  key: string,
  defaultValue: T,
  validator?: (value: unknown) => value is T,
  alwaysPersist = false
): [T, React.Dispatch<React.SetStateAction<T>>] => {
  const { enableLocalStorage } = useAppConfig();
  const canPersist = alwaysPersist || enableLocalStorage;

  const [state, setState] = useState<T>(() => {
    if (canPersist) {
      try {
        const storedValue = localStorage.getItem(key);
        if (storedValue !== null) {
          const parsedValue = JSON.parse(storedValue);
          if (!validator || validator(parsedValue)) {
            return parsedValue as T;
          }
        }
      } catch (error) {
        console.error("Error parsing stored state:", error);
      }
    }
    return defaultValue;
  });

  useEffect(() => {
    if (canPersist) {
      try {
        localStorage.setItem(key, JSON.stringify(state));
      } catch (error) {
        console.error("Error setting stored state:", error);
      }
    }
  }, [key, state, canPersist]);

  return [state, setState];
};

const VALID_VIEWS: ViewModeType[] = ["grid", "table", "compact"];
const isValidView = (v: unknown): v is ViewModeType =>
  typeof v === "string" && VALID_VIEWS.includes(v as ViewModeType);
const isValidColor = (v: unknown): v is ColorType =>
  typeof v === "string" && allColors.includes(v as ColorType);

export const useThemeManager = () => {
  const {
    selectedDefaultAppearance,
    selectThemeColor,
    selectedDefaultView,
    selectMobileDefaultView,
    statusCardsVisibility: defaultStatusCardsVisibility,
    enableLocalStorage,
  } = useAppConfig();
  const isMobile = useIsMobile();

  const [appearance, setAppearance] = useStoredState<AppearanceType>(
    "purcarte_neo_appearance",
    selectedDefaultAppearance,
    (v): v is AppearanceType =>
      typeof v === "string" && allAppearance.includes(v as AppearanceType)
  );

  const [color, setColor] = useStoredState<ColorType>(
    "purcarte_neo_color",
    selectThemeColor,
    isValidColor
  );

  // 仅当后台配置/实时预览中的 selectThemeColor 真正变化时才同步，不覆盖用户本地选择
  const prevDefaultColorRef = useRef(selectThemeColor);
  useEffect(() => {
    if (prevDefaultColorRef.current !== selectThemeColor) {
      prevDefaultColorRef.current = selectThemeColor;
      setColor(selectThemeColor);
    }
  }, [selectThemeColor, setColor]);

  // 桌面与移动端视图偏好分离存储，修复原版每次挂载被默认视图覆盖的 Bug
  const [desktopView, setDesktopView] = useStoredState<ViewModeType>(
    "purcarte_neo_view_desktop",
    selectedDefaultView,
    isValidView
  );
  const [mobileView, setMobileView] = useStoredState<ViewModeType>(
    "purcarte_neo_view_mobile",
    selectMobileDefaultView || selectedDefaultView,
    isValidView
  );

  const prevDesktopDefaultRef = useRef(selectedDefaultView);
  useEffect(() => {
    if (prevDesktopDefaultRef.current !== selectedDefaultView || !enableLocalStorage) {
      prevDesktopDefaultRef.current = selectedDefaultView;
      setDesktopView(selectedDefaultView);
    }
  }, [selectedDefaultView, enableLocalStorage, setDesktopView]);

  const prevMobileDefaultRef = useRef(selectMobileDefaultView);
  useEffect(() => {
    if (prevMobileDefaultRef.current !== selectMobileDefaultView || !enableLocalStorage) {
      prevMobileDefaultRef.current = selectMobileDefaultView;
      setMobileView(selectMobileDefaultView || selectedDefaultView);
    }
  }, [selectMobileDefaultView, selectedDefaultView, enableLocalStorage, setMobileView]);

  const viewMode = isMobile ? mobileView : desktopView;
  const setViewMode = useCallback(
    (mode: ViewModeType) => {
      if (isMobile) {
        setMobileView(mode);
      } else {
        setDesktopView(mode);
      }
    },
    [isMobile, setMobileView, setDesktopView]
  );

  const parsedDefaultVisibility = parseStatusVisibility(
    defaultStatusCardsVisibility
  );
  const [rawVisibility, setRawVisibility] = useStoredState<
    Partial<StatusCardsVisibility>
  >("purcarte_neo_status_cards", parsedDefaultVisibility);

  const statusCardsVisibility: StatusCardsVisibility = {
    ...parsedDefaultVisibility,
    ...rawVisibility,
  };

  const handleSetStatusCardsVisibility = useCallback(
    (newVisibility: Partial<StatusCardsVisibility>) => {
      setRawVisibility((prev) => ({
        ...parsedDefaultVisibility,
        ...prev,
        ...newVisibility,
      }));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [defaultStatusCardsVisibility, setRawVisibility]
  );

  // 隐私模式（仅存于本地，便于截图分享）
  const [privacyMode, setPrivacyMode] = useStoredState<boolean>(
    "purcarte_neo_privacy",
    false,
    (v): v is boolean => typeof v === "boolean",
    true
  );

  const togglePrivacyMode = useCallback(() => {
    setPrivacyMode((prev) => !prev);
  }, [setPrivacyMode]);

  // 本地星标置顶节点
  const [pinnedUuids, setPinnedUuids] = useStoredState<string[]>(
    "purcarte_neo_pinned_nodes",
    [],
    (v): v is string[] =>
      Array.isArray(v) && v.every((item) => typeof item === "string"),
    true
  );

  const togglePinNode = useCallback(
    (uuid: string) => {
      setPinnedUuids((prev) =>
        prev.includes(uuid)
          ? prev.filter((id) => id !== uuid)
          : [uuid, ...prev]
      );
    },
    [setPinnedUuids]
  );

  const isNodePinned = useCallback(
    (uuid: string) => pinnedUuids.includes(uuid),
    [pinnedUuids]
  );

  const resolvedAppearance = useSystemTheme(appearance);

  return {
    appearance: resolvedAppearance,
    rawAppearance: appearance,
    setAppearance,
    color,
    setColor,
    viewMode,
    setViewMode,
    statusCardsVisibility,
    setStatusCardsVisibility: handleSetStatusCardsVisibility,
    privacyMode,
    setPrivacyMode,
    togglePrivacyMode,
    pinnedUuids,
    togglePinNode,
    isNodePinned,
  };
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
};
