import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Search,
  Grid3X3,
  Table2,
  Rows3,
  Moon,
  Sun,
  SunMoon,
  CircleUserIcon,
  Menu,
  SlidersHorizontal,
  Activity,
  Wallet,
  Megaphone,
  Eye,
  EyeOff,
  AlertTriangle,
  Palette,
} from "lucide-react";
import { forwardRef, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAppConfig } from "@/config";
import { allColors, type ColorType } from "@/config/default";
import { useTheme } from "@/hooks/useTheme";
import { useIsMobile } from "@/hooks/useMobile";
import { useFinance } from "@/contexts/FinanceContext";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useLocale } from "@/config/hooks";

import { StatsBar } from "../sections/StatsBar";
import type { StatsBarProps } from "../sections/StatsBar";
import EditButton from "../settings/EditButton";
import { Card } from "../ui/card";
import { cn } from "@/utils";

interface HeaderProps extends Partial<StatsBarProps> {
  isPrivate?: boolean;
  searchTerm?: string;
  setSearchTerm?: (term: string) => void;
  setIsSettingsOpen?: (isOpen: boolean) => void;
  isSettingsOpen?: boolean;
  activeAdvancedFilterCount?: number;
  onOpenAdvancedSearch?: () => void;
  onOpenAnnouncement?: () => void;
  alertCount?: number;
  onJumpToAlert?: () => void;
  searchInputRef?: React.RefObject<HTMLInputElement | null>;
}

const ViewModeIcons = {
  grid: Grid3X3,
  compact: Rows3,
  table: Table2,
};

const ThemeIcons = {
  light: Sun,
  dark: Moon,
  system: SunMoon,
};

const ViewMenuItems = ({
  setViewMode,
}: {
  setViewMode: (mode: "grid" | "compact" | "table") => void;
}) => {
  const { t } = useLocale();
  return (
    <>
      <DropdownMenuItem onClick={() => setViewMode("grid")}>
        <Grid3X3 className="size-4 mr-2 text-primary" />
        <span>{t("header.grid")}</span>
      </DropdownMenuItem>
      <DropdownMenuItem onClick={() => setViewMode("compact")}>
        <Rows3 className="size-4 mr-2 text-primary" />
        <span>{t("header.compact")}</span>
      </DropdownMenuItem>
      <DropdownMenuItem onClick={() => setViewMode("table")}>
        <Table2 className="size-4 mr-2 text-primary" />
        <span>{t("header.table")}</span>
      </DropdownMenuItem>
    </>
  );
};

const ThemeMenuItems = ({
  setAppearance,
}: {
  setAppearance: (appearance: "light" | "dark" | "system") => void;
}) => {
  const { t } = useLocale();
  return (
    <>
      <DropdownMenuItem onClick={() => setAppearance("light")}>
        <Sun className="size-4 mr-2 text-primary" />
        <span>{t("header.lightMode")}</span>
      </DropdownMenuItem>
      <DropdownMenuItem onClick={() => setAppearance("dark")}>
        <Moon className="size-4 mr-2 text-primary" />
        <span>{t("header.darkMode")}</span>
      </DropdownMenuItem>
      <DropdownMenuItem onClick={() => setAppearance("system")}>
        <SunMoon className="size-4 mr-2 text-primary" />
        <span>{t("header.systemMode")}</span>
      </DropdownMenuItem>
    </>
  );
};

const ViewModeSwitcher = ({ isMobile }: { isMobile?: boolean }) => {
  const { viewMode, setViewMode } = useTheme();
  const { t } = useLocale();
  const Icon = ViewModeIcons[viewMode];

  if (isMobile) {
    return (
      <DropdownMenuSub>
        <DropdownMenuSubTrigger>
          <Icon className="size-4 mr-2 text-primary" />
          <span>{t("header.toggleView")}</span>
        </DropdownMenuSubTrigger>
        <DropdownMenuSubContent className="purcarte-blur border-(--accent-4)/50 rounded-xl">
          <ViewMenuItems setViewMode={setViewMode} />
        </DropdownMenuSubContent>
      </DropdownMenuSub>
    );
  }

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" title={t("header.toggleView")}>
          <Icon className="size-5 text-primary" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="purcarte-blur mt-[.5rem] border-(--accent-4)/50 rounded-xl">
        <ViewMenuItems setViewMode={setViewMode} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

const ThemeSwitcher = ({ isMobile }: { isMobile?: boolean }) => {
  const { rawAppearance, setAppearance } = useTheme();
  const { t } = useLocale();
  const Icon = ThemeIcons[rawAppearance];

  if (isMobile) {
    return (
      <DropdownMenuSub>
        <DropdownMenuSubTrigger>
          <Icon className="size-4 mr-2 text-primary" />
          <span>{t("header.toggleTheme")}</span>
        </DropdownMenuSubTrigger>
        <DropdownMenuSubContent className="purcarte-blur border-(--accent-4)/50 rounded-xl">
          <ThemeMenuItems setAppearance={setAppearance} />
        </DropdownMenuSubContent>
      </DropdownMenuSub>
    );
  }

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" title={t("header.toggleTheme")}>
          <Icon className="size-5 text-primary" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="purcarte-blur mt-[.5rem] border-(--accent-4)/50 rounded-xl">
        <ThemeMenuItems setAppearance={setAppearance} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

const AccentColorSwitcher = ({ isMobile }: { isMobile?: boolean }) => {
  const { enableHeaderThemeColorSwitcher } = useAppConfig();
  const { color, setColor } = useTheme();
  const { t } = useLocale();

  if (!enableHeaderThemeColorSwitcher) return null;

  const grid = (
    <div className="p-2 grid grid-cols-6 gap-1.5 w-48">
      {allColors.map((c: ColorType) => (
        <button
          key={c}
          type="button"
          title={c}
          data-accent-color={c}
          onClick={() => setColor(c)}
          className={cn(
            "size-6 rounded-full border transition-transform hover:scale-110",
            color === c
              ? "ring-2 ring-foreground ring-offset-1 scale-110"
              : "border-white/30"
          )}
          style={{ backgroundColor: "var(--accent-9)" }}
        />
      ))}
    </div>
  );

  if (isMobile) {
    return (
      <DropdownMenuSub>
        <DropdownMenuSubTrigger>
          <Palette className="size-4 mr-2 text-primary" />
          <span>{t("header.toggleColor")}</span>
        </DropdownMenuSubTrigger>
        <DropdownMenuSubContent className="purcarte-blur border-(--accent-4)/50 rounded-xl">
          {grid}
        </DropdownMenuSubContent>
      </DropdownMenuSub>
    );
  }

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" title={t("header.toggleColor")}>
          <Palette className="size-5 text-primary" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="purcarte-blur mt-[.5rem] border-(--accent-4)/50 rounded-xl">
        {grid}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

const AdminButton = ({ isMobile }: { isMobile?: boolean }) => {
  const { t } = useLocale();
  const { enableAdminButton } = useAppConfig();

  if (!enableAdminButton) return null;

  if (isMobile) {
    return (
      <DropdownMenuItem asChild>
        <a
          href="/admin"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center">
          <CircleUserIcon className="size-4 mr-2 text-primary" />
          <span>{t("header.admin")}</span>
        </a>
      </DropdownMenuItem>
    );
  }

  return (
    <a
      href="/admin"
      target="_blank"
      rel="noopener noreferrer"
      title={t("header.admin")}>
      <Button variant="ghost" size="icon">
        <CircleUserIcon className="size-5 text-primary" />
      </Button>
    </a>
  );
};

const SearchBar = ({
  isMobile,
  searchTerm,
  setSearchTerm,
  activeAdvancedFilterCount = 0,
  onOpenAdvancedSearch,
  searchInputRef,
}: {
  isMobile?: boolean;
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  activeAdvancedFilterCount?: number;
  onOpenAdvancedSearch?: () => void;
  searchInputRef?: React.RefObject<HTMLInputElement | null>;
}) => {
  const { t } = useLocale();
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const { enableSearchButton, enableAdvancedSearch } = useAppConfig();

  useEffect(() => {
    if (searchTerm) setIsSearchOpen(true);
  }, [searchTerm]);

  if (!enableSearchButton || searchTerm === undefined || !setSearchTerm) {
    return null;
  }

  const hasFilterIndicator = Boolean(searchTerm) || activeAdvancedFilterCount > 0;

  if (isMobile) {
    return (
      <div className="flex items-center gap-0.5">
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="relative group">
              <Search className="size-5 text-primary" />
              {searchTerm && (
                <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-(--accent-indicator)"></span>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="purcarte-blur border-(--accent-4)/50 rounded-xl w-[90vw] translate-x-[5vw] mt-[.5rem] max-w-screen-2xl">
            <div className="p-2 flex items-center gap-2">
              <Input
                type="search"
                placeholder={t("search.placeholder")}
                className="w-full"
                value={searchTerm}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setSearchTerm(e.target.value)
                }
              />
              {enableAdvancedSearch && onOpenAdvancedSearch && (
                <Button
                  size="icon"
                  variant="secondary"
                  onClick={onOpenAdvancedSearch}
                  title={t("search.advanced")}>
                  <SlidersHorizontal className="size-4" />
                </Button>
              )}
            </div>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1">
      <div
        className={`flex items-center transition-all duration-300 ease-in-out overflow-hidden ${
          isSearchOpen ? "w-52 opacity-100" : "w-0 opacity-0"
        }`}>
        <Input
          ref={searchInputRef}
          type="search"
          placeholder={t("search.placeholder")}
          className={`h-8 text-xs transition-all duration-300 ease-in-out ${
            !isSearchOpen && "invisible"
          }`}
          value={searchTerm}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
            setSearchTerm(e.target.value)
          }
        />
      </div>
      <Button
        variant="ghost"
        size="icon"
        title="搜索（快捷键 /）"
        className="relative group"
        onClick={() => {
          setIsSearchOpen((prev) => {
            const next = !prev;
            if (next) {
              setTimeout(() => searchInputRef?.current?.focus(), 60);
            }
            return next;
          });
        }}>
        <Search className="size-5 text-primary" />
        {hasFilterIndicator && (
          <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-(--accent-indicator)"></span>
        )}
      </Button>
      {enableAdvancedSearch && onOpenAdvancedSearch && (
        <Button
          variant="ghost"
          size="icon"
          title={t("search.advanced")}
          className="relative"
          onClick={onOpenAdvancedSearch}>
          <SlidersHorizontal className="size-4 text-primary" />
          {activeAdvancedFilterCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-(--accent-9) text-white text-[10px] leading-4 font-bold">
              {activeAdvancedFilterCount}
            </span>
          )}
        </Button>
      )}
    </div>
  );
};

export const Header = forwardRef<HTMLElement, HeaderProps>((props, ref) => {
  const {
    isPrivate,
    searchTerm,
    setSearchTerm,
    setIsSettingsOpen,
    isSettingsOpen,
    activeAdvancedFilterCount,
    onOpenAdvancedSearch,
    onOpenAnnouncement,
    alertCount = 0,
    onJumpToAlert,
    searchInputRef,
  } = props;
  const location = useLocation();
  const navigate = useNavigate();
  const isHomePage = location.pathname === "/";
  const {
    selectedHeaderStyle,
    enableTitle,
    titleText,
    enableLogo,
    logoUrl,
    isShowStatsInHeader,
    siteStatus,
    isShowConfigEditButtonInLogined,
    enablePingOverview,
    enableFinanceTools,
    enableAnnouncement,
    announcementContent,
    enablePrivacyModeToggle,
    enableAlertSummary,
  } = useAppConfig();
  const { privacyMode, togglePrivacyMode } = useTheme();
  const { setIsFinanceOpen } = useFinance();
  const { t } = useLocale();
  const isMobile = useIsMobile();

  useEffect(() => {
    if (titleText) {
      document.title = titleText;
    }
  }, [titleText]);

  const hasAnnouncement =
    enableAnnouncement && Boolean(announcementContent?.trim());

  return (
    <header
      ref={ref}
      className={cn(
        selectedHeaderStyle === "levitation" ? "fixed" : "sticky",
        "top-0 left-0 right-0 flex z-20"
      )}
      style={{
        right: isSettingsOpen && !isMobile ? "var(--setting-width)" : "0",
      }}>
      <Card className="rounded-none w-full flex items-center justify-center">
        <div className="w-(--main-width) max-w-screen-2xl py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 theme-text-shadow text-accent-foreground min-w-0">
            <Link
              to="/"
              className="flex items-center gap-2 text-xl sm:text-2xl font-bold truncate">
              {enableLogo && logoUrl && (
                <img src={logoUrl} alt="logo" className="h-8 shrink-0" />
              )}
              {enableTitle && <span className="truncate">{titleText}</span>}
            </Link>

            {/* StatusWall 风格异常聚合快速跳转胶囊 */}
            {!isPrivate &&
              isHomePage &&
              enableAlertSummary &&
              alertCount > 0 &&
              onJumpToAlert && (
                <button
                  type="button"
                  onClick={onJumpToAlert}
                  title="点击依次定位到异常/告警节点"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/40 hover:bg-amber-500/30 transition-colors shrink-0">
                  <AlertTriangle className="size-3.5" />
                  <span className="tabular-nums">
                    {t("header.alertsAttention", { count: alertCount })}
                  </span>
                </button>
              )}
          </div>

          {isHomePage && isShowStatsInHeader && !isMobile && !isPrivate && (
            <div className="flex-1 flex justify-center overflow-hidden">
              <StatsBar {...(props as Required<StatsBarProps>)} />
            </div>
          )}

          <div className="flex items-center space-x-1 shrink-0">
            {isMobile ? (
              <>
                {isHomePage && !isPrivate && (
                  <SearchBar
                    isMobile
                    searchTerm={searchTerm!}
                    setSearchTerm={setSearchTerm!}
                    activeAdvancedFilterCount={activeAdvancedFilterCount}
                    onOpenAdvancedSearch={onOpenAdvancedSearch}
                    searchInputRef={searchInputRef}
                  />
                )}
                <DropdownMenu modal={false}>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="relative group">
                      <Menu className="size-5 text-primary transition-transform duration-300 group-data-[state=open]:rotate-180" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    align="end"
                    className="purcarte-blur mt-[.5rem] border-(--accent-4)/50 rounded-xl">
                    {isHomePage && !isPrivate && <ViewModeSwitcher isMobile />}
                    {!isPrivate && enablePingOverview && (
                      <DropdownMenuItem onClick={() => navigate("/ping-overview")}>
                        <Activity className="size-4 mr-2 text-primary" />
                        <span>{t("header.pingOverview")}</span>
                      </DropdownMenuItem>
                    )}
                    {!isPrivate && enableFinanceTools && (
                      <DropdownMenuItem onClick={() => setIsFinanceOpen(true)}>
                        <Wallet className="size-4 mr-2 text-primary" />
                        <span>{t("header.finance")}</span>
                      </DropdownMenuItem>
                    )}
                    {hasAnnouncement && onOpenAnnouncement && (
                      <DropdownMenuItem onClick={onOpenAnnouncement}>
                        <Megaphone className="size-4 mr-2 text-primary" />
                        <span>{t("header.announcement")}</span>
                      </DropdownMenuItem>
                    )}
                    {!isPrivate && enablePrivacyModeToggle && (
                      <DropdownMenuItem onClick={togglePrivacyMode}>
                        {privacyMode ? (
                          <EyeOff className="size-4 mr-2 text-amber-500" />
                        ) : (
                          <Eye className="size-4 mr-2 text-primary" />
                        )}
                        <span>
                          {privacyMode
                            ? t("header.privacyOn")
                            : t("header.privacyOff")}
                        </span>
                      </DropdownMenuItem>
                    )}
                    <ThemeSwitcher isMobile />
                    <AccentColorSwitcher isMobile />
                    <AdminButton isMobile />
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : (
              <>
                {isHomePage && !isPrivate && (
                  <>
                    <SearchBar
                      searchTerm={searchTerm!}
                      setSearchTerm={setSearchTerm!}
                      activeAdvancedFilterCount={activeAdvancedFilterCount}
                      onOpenAdvancedSearch={onOpenAdvancedSearch}
                      searchInputRef={searchInputRef}
                    />
                    <ViewModeSwitcher />
                  </>
                )}
                {!isPrivate && enablePingOverview && (
                  <Button
                    variant={
                      location.pathname === "/ping-overview"
                        ? "secondary"
                        : "ghost"
                    }
                    size="icon"
                    title={t("header.pingOverview")}
                    onClick={() => navigate("/ping-overview")}>
                    <Activity className="size-5 text-primary" />
                  </Button>
                )}
                {!isPrivate && enableFinanceTools && (
                  <Button
                    variant="ghost"
                    size="icon"
                    title={t("header.finance")}
                    onClick={() => setIsFinanceOpen(true)}>
                    <Wallet className="size-5 text-primary" />
                  </Button>
                )}
                {hasAnnouncement && onOpenAnnouncement && (
                  <Button
                    variant="ghost"
                    size="icon"
                    title={t("header.announcement")}
                    onClick={onOpenAnnouncement}>
                    <Megaphone className="size-5 text-primary" />
                  </Button>
                )}
                {!isPrivate && enablePrivacyModeToggle && (
                  <Button
                    variant={privacyMode ? "secondary" : "ghost"}
                    size="icon"
                    title={`${
                      privacyMode ? t("header.privacyOn") : t("header.privacyOff")
                    }（快捷键 P）`}
                    onClick={togglePrivacyMode}>
                    {privacyMode ? (
                      <EyeOff className="size-5 text-amber-500" />
                    ) : (
                      <Eye className="size-5 text-primary" />
                    )}
                  </Button>
                )}
                <ThemeSwitcher />
                <AccentColorSwitcher />
                <AdminButton />
              </>
            )}

            {isShowConfigEditButtonInLogined &&
              (siteStatus === "authenticated" ||
                siteStatus === "private-authenticated") && (
                <EditButton
                  onClick={() => setIsSettingsOpen && setIsSettingsOpen(true)}
                />
              )}
          </div>
        </div>
      </Card>
    </header>
  );
});
