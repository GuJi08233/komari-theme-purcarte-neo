import { Button } from "@/components/ui/button";
import { StatsBar } from "@/components/sections/StatsBar";
import { NodeGridContainer } from "@/components/sections/NodeGrid";
import { NodeCompactContainer } from "@/components/sections/NodeCompact";
import { NodeTable } from "@/components/sections/NodeTable";
import Loading from "@/components/loading";
import type { NodeData } from "@/types/node";
import { useNodeData } from "@/contexts/NodeDataContext";
import { useAppConfig } from "@/config";
import { useTheme } from "@/hooks/useTheme";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useIsMobile } from "@/hooks/useMobile";
import { useLocale } from "@/config/hooks";
import { cn } from "@/utils";
import {
  countActiveAdvancedFilters,
  DEFAULT_ADVANCED_FILTER,
  type AdvancedFilterState,
  type QuickFilterType,
} from "@/types/searchFilter";
import type { SortKey } from "@/components/sections/StatsBar/types";

interface HomePageProps {
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  advancedFilter: AdvancedFilterState;
  setAdvancedFilter: (filter: AdvancedFilterState) => void;
  filteredNodes: (NodeData & { stats?: any })[];
  selectedGroup: string;
  setSelectedGroup: (group: string) => void;
  stats: any;
  groups: string[];
  handleSort: (key: SortKey, direction?: "asc" | "desc") => void;
  sortKey: SortKey;
  sortOrder: "asc" | "desc";
  globalAlertCount: number;
}

const HomePage: React.FC<HomePageProps> = ({
  searchTerm,
  setSearchTerm,
  advancedFilter,
  setAdvancedFilter,
  filteredNodes,
  selectedGroup,
  setSelectedGroup,
  stats,
  groups,
  handleSort,
  sortKey,
  sortOrder,
  globalAlertCount,
}) => {
  const {
    viewMode,
    statusCardsVisibility,
    setStatusCardsVisibility,
    pinnedUuids,
  } = useTheme();
  const { loading, error, refreshNodes } = useNodeData();
  const {
    enableGroupedBar,
    enableStatsBar,
    enableSwap,
    enableListItemProgressBar,
    selectTrafficProgressStyle,
    isShowStatsInHeader,
    mergeGroupsWithStats,
    enablePinNodes,
    enableAdvancedSearch,
  } = useAppConfig();
  const { t } = useLocale();
  const isMobile = useIsMobile();

  const hasActiveFilter =
    searchTerm.trim().length > 0 ||
    advancedFilter.quickFilter !== "all" ||
    countActiveAdvancedFilters(advancedFilter) > 0;

  if (loading) {
    return <Loading text={t("homePage.loadingData")} />;
  }

  const quickChips: { key: QuickFilterType; label: string; badge?: number }[] = [
    { key: "all", label: t("search.quickAll") },
    ...(enablePinNodes
      ? [
          {
            key: "pinned" as QuickFilterType,
            label: t("search.quickPinned"),
            badge: pinnedUuids.length || undefined,
          },
        ]
      : []),
    {
      key: "alerts",
      label: t("search.quickAlerts"),
      badge: globalAlertCount || undefined,
    },
    { key: "offline", label: t("search.quickOffline") },
    { key: "highLoad", label: t("search.quickHighLoad") },
    { key: "expiring", label: t("search.quickExpiring") },
    { key: "free", label: t("search.quickFree") },
  ];

  const handleClearFilters = () => {
    setSearchTerm("");
    setAdvancedFilter({ ...DEFAULT_ADVANCED_FILTER });
    setSelectedGroup(t("group.all"));
  };

  const renderContent = () => {
    if (viewMode === "grid") {
      return (
        <NodeGridContainer
          nodes={filteredNodes}
          enableSwap={enableSwap}
          selectTrafficProgressStyle={selectTrafficProgressStyle}
        />
      );
    }
    if (viewMode === "compact") {
      return <NodeCompactContainer nodes={filteredNodes} />;
    }
    if (viewMode === "table") {
      return (
        <NodeTable
          nodes={filteredNodes}
          enableSwap={enableSwap}
          enableListItemProgressBar={enableListItemProgressBar}
          selectTrafficProgressStyle={selectTrafficProgressStyle}
        />
      );
    }
    return null;
  };

  return (
    <div className="fade-in my-4 main-content-layer">
      {enableStatsBar && (!isShowStatsInHeader || isMobile) && (
        <StatsBar
          displayOptions={statusCardsVisibility}
          setDisplayOptions={setStatusCardsVisibility}
          stats={stats}
          loading={loading}
          isShowStatsInHeader={isShowStatsInHeader}
          enableGroupedBar={enableGroupedBar}
          groups={groups}
          selectedGroup={selectedGroup}
          onSelectGroup={setSelectedGroup}
          onSort={handleSort}
          sortKey={sortKey}
          sortDirection={sortOrder}
        />
      )}

      {/* 分组栏 + 快捷状态筛选芯片 */}
      {((enableGroupedBar && !mergeGroupsWithStats) || enableAdvancedSearch) && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 purcarte-blur theme-card-style px-3 py-2 my-4 text-primary">
          {enableGroupedBar && !mergeGroupsWithStats && (
            <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap">
              <span className="text-xs font-semibold text-secondary-foreground mr-1 shrink-0">
                {t("group.name")}
              </span>
              {groups?.map((group: string) => (
                <Button
                  key={group}
                  variant={selectedGroup === group ? "secondary" : "ghost"}
                  size="sm"
                  className="h-7 px-2.5 text-xs"
                  onClick={() => setSelectedGroup?.(group)}>
                  {group}
                </Button>
              ))}
            </div>
          )}

          {enableAdvancedSearch && (
            <div className="flex items-center gap-1 overflow-x-auto whitespace-nowrap">
              {quickChips.map((chip) => {
                const active = advancedFilter.quickFilter === chip.key;
                return (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={() =>
                      setAdvancedFilter({
                        ...advancedFilter,
                        quickFilter:
                          active && chip.key !== "all" ? "all" : chip.key,
                      })
                    }
                    className={cn(
                      "inline-flex items-center gap-1 h-7 px-2.5 rounded-md text-xs transition-colors shrink-0",
                      active
                        ? "bg-(--accent-a5) text-foreground font-semibold"
                        : "text-secondary-foreground hover:bg-(--accent-a3) hover:text-foreground"
                    )}>
                    <span>{chip.label}</span>
                    {chip.badge !== undefined && (
                      <span className="px-1.5 py-0 rounded-full text-[10px] bg-(--accent-a4) tabular-nums">
                        {chip.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      <div className={cn("space-y-4", viewMode === "table" && "-mx-2 -mb-2")}>
        {filteredNodes.length > 0 ? (
          renderContent()
        ) : (
          <div className="flex flex-grow items-center justify-center">
            <Card className="w-full max-w-md">
              <CardHeader>
                <CardTitle className="text-2xl font-bold">
                  {hasActiveFilter
                    ? t("search.notFound")
                    : error
                    ? t("homePage.errorFetchingNodes")
                    : t("homePage.noNodes")}
                </CardTitle>
                <CardDescription>
                  {hasActiveFilter
                    ? t("search.tryChangingFilters")
                    : error
                    ? t("homePage.retryFetchingNodes")
                    : t("homePage.addNodesInAdmin")}
                </CardDescription>
              </CardHeader>
              <CardFooter>
                {hasActiveFilter ? (
                  <Button onClick={handleClearFilters} className="w-full">
                    {t("search.clear")}
                  </Button>
                ) : error ? (
                  <Button
                    onClick={() => void refreshNodes()}
                    className="w-full">
                    {t("search.retry")}
                  </Button>
                ) : (
                  <Button
                    onClick={() =>
                      window.open("/admin", "_blank", "noopener,noreferrer")
                    }
                    className="w-full">
                    {t("homePage.addNode")}
                  </Button>
                )}
              </CardFooter>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
};

export default HomePage;
