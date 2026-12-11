import {
  StrictMode,
  useEffect,
  useRef,
  useState,
  useCallback,
  lazy,
  Suspense,
} from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  useLocation,
} from "react-router-dom";
import "./index.css";
import "@radix-ui/themes/styles.css";
import { Theme } from "@radix-ui/themes";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Header } from "@/components/sections/Header";
import { ConfigProvider, useAppConfig } from "@/config";
import { DynamicContent } from "@/components/DynamicContent";
import { useThemeManager, useTheme } from "@/hooks/useTheme";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { NodeDataProvider, useNodeData } from "@/contexts/NodeDataContext";
import { LiveDataProvider } from "@/contexts/LiveDataContext";
import {
  PingSummaryProvider,
  usePingSummary,
} from "@/contexts/PingSummaryContext";
import { FinanceProvider, useFinance } from "@/contexts/FinanceContext";
import Footer from "@/components/sections/Footer";
import Loading from "./components/loading";
import type { StatsBarProps } from "./components/sections/StatsBar";
import { useNodeListCommons } from "@/hooks/useNodeCommons";
import SettingsPanel from "./components/settings/SettingsPanel";
import { useIsMobile } from "./hooks/useMobile";
import type { SiteStatus } from "./config/default";
import { Toaster } from "@/components/ui/sonner";
import { FinanceWidget } from "@/components/neo/FinanceWidget";
import { ServerTradeModal } from "@/components/neo/ServerTradeModal";
import { AnnouncementModal } from "@/components/neo/AnnouncementModal";
import { ScrollHelpers } from "@/components/neo/ScrollHelpers";
import { AdvancedSearchModal } from "@/components/neo/AdvancedSearchModal";
import {
  countActiveAdvancedFilters,
  DEFAULT_ADVANCED_FILTER,
  type AdvancedFilterState,
  type QuickFilterType,
} from "@/types/searchFilter";
import { getWsService } from "@/services/api";
import { toast } from "sonner";

const HomePage = lazy(() => import("@/pages/Home"));
const InstancePage = lazy(() => import("@/pages/instance"));
const PingOverviewPage = lazy(() => import("@/pages/PingOverview"));
const NotFoundPage = lazy(() => import("@/pages/NotFound"));
const PrivatePage = lazy(() => import("@/pages/Private"));

const homeScrollState = {
  position: 0,
};

const VALID_QUICK_FILTERS: QuickFilterType[] = [
  "all",
  "pinned",
  "alerts",
  "offline",
  "highLoad",
  "expiring",
  "free",
];

function readInitialSearchFromUrl(): {
  query: string;
  quickFilter: QuickFilterType;
} {
  const params = new URLSearchParams(window.location.search);
  const query = params.get("q") || "";
  const qf = params.get("qf") as QuickFilterType | null;
  const quickFilter =
    qf && VALID_QUICK_FILTERS.includes(qf) ? qf : "all";
  return { query, quickFilter };
}

const AppRoutes = ({
  searchTerm,
  setSearchTerm,
  advancedFilter,
  setAdvancedFilter,
  isAdvancedSearchOpen,
  setIsAdvancedSearchOpen,
  isAnnouncementOpen,
  setIsAnnouncementOpen,
  isSettingsOpen,
  setIsSettingsOpen,
  headerRef,
  headerHeight,
  footerHeight,
}: {
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  advancedFilter: AdvancedFilterState;
  setAdvancedFilter: (filter: AdvancedFilterState) => void;
  isAdvancedSearchOpen: boolean;
  setIsAdvancedSearchOpen: (open: boolean) => void;
  isAnnouncementOpen: boolean;
  setIsAnnouncementOpen: (open: boolean) => void;
  isSettingsOpen: boolean;
  setIsSettingsOpen: (isOpen: boolean) => void;
  headerRef: React.RefObject<HTMLElement | null>;
  headerHeight: number;
  footerHeight: number;
}) => {
  const location = useLocation();
  const { refreshNodes } = useNodeData();
  const { refreshSummaries } = usePingSummary();
  const { setIsFinanceOpen, closeTradeModal } = useFinance();
  const {
    loading,
    groups,
    combinedNodes,
    filteredNodes,
    stats,
    globalAlertUuids,
    selectedGroup,
    setSelectedGroup,
    handleSort,
    sortKey,
    sortOrder,
  } = useNodeListCommons(searchTerm, advancedFilter);
  const { statusCardsVisibility, setStatusCardsVisibility, togglePrivacyMode } =
    useTheme();
  const {
    enableGroupedBar,
    selectedHeaderStyle,
    selectedFooterStyle,
    enablePrivacyModeToggle,
    enablePingOverview,
  } = useAppConfig();

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const alertCycleRef = useRef(0);

  // 点击顶栏异常胶囊依次定位并闪烁高亮异常卡片
  const handleJumpToAlert = useCallback(() => {
    const targetList =
      stats.alertUuids && stats.alertUuids.length > 0
        ? stats.alertUuids
        : globalAlertUuids;
    if (!targetList.length) return;
    const uuid = targetList[alertCycleRef.current % targetList.length];
    alertCycleRef.current++;

    const el = document.querySelector<HTMLElement>(
      `[data-node-uuid="${uuid}"]`
    );
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.remove("neo-flash-ring");
      void el.offsetWidth;
      el.classList.add("neo-flash-ring");
    } else {
      // 如果当前分组/筛选隐藏了该节点，自动切到“需关注”筛选
      setAdvancedFilter({ ...advancedFilter, quickFilter: "alerts" });
    }
  }, [stats.alertUuids, globalAlertUuids, advancedFilter, setAdvancedFilter]);

  // 同步搜索词和快捷筛选到 URL 查询参数（不破坏交易深链参数）
  useEffect(() => {
    if (location.pathname !== "/") return;
    const url = new URL(window.location.href);
    if (searchTerm.trim()) {
      url.searchParams.set("q", searchTerm.trim());
    } else {
      url.searchParams.delete("q");
    }
    if (advancedFilter.quickFilter !== "all") {
      url.searchParams.set("qf", advancedFilter.quickFilter);
    } else {
      url.searchParams.delete("qf");
    }
    window.history.replaceState({}, "", url.toString());
  }, [searchTerm, advancedFilter.quickFilter, location.pathname]);

  // 全局实用快捷键：P 隐私模式 / "/" 搜索 / R 手动刷新 / Esc 关闭弹窗
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditing =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if (e.key === "Escape") {
        setIsAdvancedSearchOpen(false);
        setIsAnnouncementOpen(false);
        setIsFinanceOpen(false);
        closeTradeModal();
        return;
      }

      if (isEditing || e.ctrlKey || e.metaKey || e.altKey) return;

      if ((e.key === "p" || e.key === "P") && enablePrivacyModeToggle) {
        e.preventDefault();
        togglePrivacyMode();
      } else if (e.key === "/" && location.pathname === "/") {
        e.preventDefault();
        if (searchInputRef.current) {
          searchInputRef.current.focus();
        } else {
          setIsAdvancedSearchOpen(true);
        }
      } else if (e.key === "r" || e.key === "R") {
        e.preventDefault();
        refreshNodes();
        getWsService().requestImmediateUpdate();
        refreshSummaries();
        toast.success("已触发数据刷新");
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    enablePrivacyModeToggle,
    togglePrivacyMode,
    location.pathname,
    refreshNodes,
    refreshSummaries,
    setIsAdvancedSearchOpen,
    setIsAnnouncementOpen,
    setIsFinanceOpen,
    closeTradeModal,
  ]);

  const statsBarProps: StatsBarProps = {
    displayOptions: statusCardsVisibility,
    setDisplayOptions: setStatusCardsVisibility,
    stats,
    loading,
    enableGroupedBar,
    groups,
    selectedGroup,
    onSelectGroup: setSelectedGroup,
    onSort: handleSort,
    sortKey,
    sortDirection: sortOrder,
  };

  const homeViewportRef = useRef<HTMLDivElement | null>(null);
  const instanceViewportRef = useRef<HTMLDivElement | null>(null);

  const handleHomeScroll = () => {
    if (location.pathname === "/" && homeViewportRef.current) {
      homeScrollState.position = homeViewportRef.current.scrollTop;
    }
  };

  useEffect(() => {
    if (location.pathname === "/") {
      const timer = setTimeout(() => {
        if (homeViewportRef.current) {
          homeViewportRef.current.scrollTop = homeScrollState.position;
        }
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [location.pathname]);

  useEffect(() => {
    if (!location.pathname.startsWith("/instance")) return;
    const frame = requestAnimationFrame(() => {
      instanceViewportRef.current?.scrollTo({ top: 0 });
    });
    return () => cancelAnimationFrame(frame);
  }, [location.pathname]);

  const activeAdvancedFilterCount = countActiveAdvancedFilters(advancedFilter);

  return (
    <>
      <Header
        ref={headerRef}
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
        setIsSettingsOpen={setIsSettingsOpen}
        isSettingsOpen={isSettingsOpen}
        activeAdvancedFilterCount={activeAdvancedFilterCount}
        onOpenAdvancedSearch={() => setIsAdvancedSearchOpen(true)}
        onOpenAnnouncement={() => setIsAnnouncementOpen(true)}
        alertCount={globalAlertUuids.length}
        onJumpToAlert={handleJumpToAlert}
        searchInputRef={searchInputRef}
        {...statsBarProps}
      />
      <div className="flex-1 min-h-0">
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route
              path="/"
              element={
                <ScrollArea
                  className="h-full"
                  viewportRef={homeViewportRef}
                  viewportProps={{ onScroll: handleHomeScroll }}>
                  <div className="flex flex-col min-h-screen">
                    <main
                      className="w-(--main-width) max-w-screen-2xl mx-auto h-full flex-grow"
                      style={{
                        paddingTop:
                          selectedHeaderStyle === "levitation"
                            ? headerHeight
                            : 0,
                        paddingBottom:
                          selectedFooterStyle === "levitation"
                            ? footerHeight
                            : 0,
                      }}>
                      <HomePage
                        searchTerm={searchTerm}
                        setSearchTerm={setSearchTerm}
                        advancedFilter={advancedFilter}
                        setAdvancedFilter={setAdvancedFilter}
                        filteredNodes={filteredNodes}
                        selectedGroup={selectedGroup}
                        setSelectedGroup={setSelectedGroup}
                        stats={stats}
                        groups={groups}
                        handleSort={handleSort}
                        sortKey={sortKey}
                        sortOrder={sortOrder}
                        globalAlertCount={globalAlertUuids.length}
                      />
                    </main>
                    {selectedFooterStyle === "followContent" && (
                      <Footer isSettingsOpen={isSettingsOpen} ref={null} />
                    )}
                  </div>
                </ScrollArea>
              }
            />
            <Route
              path="/instance/:uuid"
              element={
                <ScrollArea
                  className="h-full"
                  viewportRef={instanceViewportRef}>
                  <div className="flex flex-col min-h-screen">
                    <main
                      className="w-(--main-width) max-w-screen-2xl h-full mx-auto flex-1"
                      style={{
                        paddingTop:
                          selectedHeaderStyle === "levitation"
                            ? headerHeight
                            : 0,
                        paddingBottom:
                          selectedFooterStyle === "levitation"
                            ? footerHeight
                            : 0,
                      }}>
                      <InstancePage />
                    </main>
                    {selectedFooterStyle === "followContent" && (
                      <Footer isSettingsOpen={isSettingsOpen} ref={null} />
                    )}
                  </div>
                </ScrollArea>
              }
            />
            {enablePingOverview && (
              <Route
                path="/ping-overview"
                element={
                  <ScrollArea className="h-full">
                    <div className="flex flex-col min-h-screen">
                      <main
                        className="w-(--main-width) max-w-screen-2xl h-full mx-auto flex-1"
                        style={{
                          paddingTop:
                            selectedHeaderStyle === "levitation"
                              ? headerHeight
                              : 0,
                          paddingBottom:
                            selectedFooterStyle === "levitation"
                              ? footerHeight
                              : 0,
                        }}>
                        <PingOverviewPage />
                      </main>
                      {selectedFooterStyle === "followContent" && (
                        <Footer isSettingsOpen={isSettingsOpen} ref={null} />
                      )}
                    </div>
                  </ScrollArea>
                }
              />
            )}
            <Route
              path="*"
              element={
                <div className="flex flex-col min-h-screen">
                  <main className="w-(--main-width) max-w-screen-2xl h-full mx-auto flex-1">
                    <NotFoundPage />
                  </main>
                  {selectedFooterStyle === "followContent" && (
                    <Footer isSettingsOpen={isSettingsOpen} ref={null} />
                  )}
                </div>
              }
            />
          </Routes>
        </Suspense>
      </div>

      {/* 全局增强弹窗与助手 */}
      <AdvancedSearchModal
        open={isAdvancedSearchOpen}
        onClose={() => setIsAdvancedSearchOpen(false)}
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
        filter={advancedFilter}
        setFilter={setAdvancedFilter}
        matchedCount={filteredNodes.length}
        totalCount={combinedNodes.length}
      />
      <FinanceWidget />
      <ServerTradeModal />
      <AnnouncementModal
        externalOpen={isAnnouncementOpen}
        onExternalClose={() => setIsAnnouncementOpen(false)}
      />
      <ScrollHelpers />
    </>
  );
};

export const AppContent = () => {
  const { siteStatus, mainWidth, selectedFooterStyle } = useAppConfig();
  const { appearance, color } = useTheme();
  const initialSearch = readInitialSearchFromUrl();
  const [searchTerm, setSearchTerm] = useState(initialSearch.query);
  const [advancedFilter, setAdvancedFilter] = useState<AdvancedFilterState>({
    ...DEFAULT_ADVANCED_FILTER,
    quickFilter: initialSearch.quickFilter,
  });
  const [isAdvancedSearchOpen, setIsAdvancedSearchOpen] = useState(false);
  const [isAnnouncementOpen, setIsAnnouncementOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const isMobile = useIsMobile();
  const footerRef = useRef<HTMLElement | null>(null);
  const [footerHeight, setFooterHeight] = useState(0);
  const headerRef = useRef<HTMLElement | null>(null);
  const [headerHeight, setHeaderHeight] = useState(0);

  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    const resizeObserver = new ResizeObserver(() => {
      setHeaderHeight(header.offsetHeight);
    });
    resizeObserver.observe(header);
    return () => resizeObserver.disconnect();
  }, []);

  useEffect(() => {
    const footer = footerRef.current;
    if (!footer) return;
    const resizeObserver = new ResizeObserver(() => {
      setFooterHeight(footer.offsetHeight);
    });
    resizeObserver.observe(footer);
    return () => resizeObserver.disconnect();
  }, []);

  useEffect(() => {
    if (isSettingsOpen && !isMobile) {
      document.documentElement.style.setProperty(
        "--main-width",
        `calc(${mainWidth}vw - var(--setting-width))`
      );
    } else {
      document.documentElement.style.setProperty(
        "--main-width",
        `${mainWidth}vw`
      );
    }
  }, [isSettingsOpen, isMobile, mainWidth]);

  return (
    <Theme
      appearance={appearance}
      accentColor={color}
      scaling="110%"
      style={{ backgroundColor: "transparent" }}>
      <Toaster />
      <DynamicContent>
        <div
          className={`grid h-dvh transition-all duration-300 ${
            isSettingsOpen && !isMobile
              ? "grid-cols-[1fr_auto]"
              : "grid-cols-[1fr]"
          } overflow-hidden`}>
          <div className="flex flex-col text-sm flex-1 overflow-hidden">
            {siteStatus === "private-unauthenticated" ? (
              <>
                <Header
                  isPrivate={true}
                  setIsSettingsOpen={setIsSettingsOpen}
                  onOpenAnnouncement={() => setIsAnnouncementOpen(true)}
                />
                <Suspense fallback={<Loading />}>
                  <div className="flex flex-col min-h-screen">
                    <main className="w-(--main-width) max-w-screen-2xl h-full mx-auto flex-1">
                      <PrivatePage />
                    </main>
                    {selectedFooterStyle === "followContent" && (
                      <Footer isSettingsOpen={isSettingsOpen} ref={null} />
                    )}
                  </div>
                </Suspense>
                <AnnouncementModal
                  externalOpen={isAnnouncementOpen}
                  onExternalClose={() => setIsAnnouncementOpen(false)}
                />
              </>
            ) : (
              <AppRoutes
                searchTerm={searchTerm}
                setSearchTerm={setSearchTerm}
                advancedFilter={advancedFilter}
                setAdvancedFilter={setAdvancedFilter}
                isAdvancedSearchOpen={isAdvancedSearchOpen}
                setIsAdvancedSearchOpen={setIsAdvancedSearchOpen}
                isAnnouncementOpen={isAnnouncementOpen}
                setIsAnnouncementOpen={setIsAnnouncementOpen}
                isSettingsOpen={isSettingsOpen}
                setIsSettingsOpen={setIsSettingsOpen}
                headerRef={headerRef}
                headerHeight={headerHeight}
                footerHeight={footerHeight}
              />
            )}
            {selectedFooterStyle !== "followContent" &&
              selectedFooterStyle !== "hidden" && (
                <Footer ref={footerRef} isSettingsOpen={isSettingsOpen} />
              )}
          </div>
          <SettingsPanel
            isOpen={isSettingsOpen}
            onClose={() => setIsSettingsOpen(false)}
          />
        </div>
      </DynamicContent>
    </Theme>
  );
};

const AppProviders = ({
  siteStatus,
  children,
}: {
  siteStatus: SiteStatus;
  children: React.ReactNode;
}) => {
  if (siteStatus === "private-unauthenticated") {
    return <>{children}</>;
  }
  return (
    <NodeDataProvider>
      <LiveDataProvider>
        <PingSummaryProvider>
          <FinanceProvider>{children}</FinanceProvider>
        </PingSummaryProvider>
      </LiveDataProvider>
    </NodeDataProvider>
  );
};

const App = () => {
  const themeManager = useThemeManager();
  const { siteStatus } = useAppConfig();

  return (
    <ThemeProvider value={themeManager}>
      <AppProviders siteStatus={siteStatus}>
        <AppContent />
      </AppProviders>
    </ThemeProvider>
  );
};

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ConfigProvider>
      <Router>
        <App />
      </Router>
    </ConfigProvider>
  </StrictMode>
);
