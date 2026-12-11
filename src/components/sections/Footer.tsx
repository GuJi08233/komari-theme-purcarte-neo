import { forwardRef } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useAppConfig, useLocale } from "@/config/hooks";
import { Card } from "../ui/card";
import { cn } from "@/utils";
import { useIsMobile } from "@/hooks/useMobile";
import { useTheme } from "@/hooks/useTheme";

const Footer = forwardRef<
  HTMLElement,
  {
    isSettingsOpen: boolean;
  }
>(({ isSettingsOpen }, ref) => {
  const { t } = useLocale();
  const { selectedFooterStyle, enablePrivacyModeToggle } = useAppConfig();
  const { privacyMode, togglePrivacyMode } = useTheme();
  const isMobile = useIsMobile();

  return (
    <footer
      ref={ref}
      className={cn(
        selectedFooterStyle === "levitation"
          ? "fixed"
          : selectedFooterStyle === "followContent"
          ? "mb-4 w-(--main-width) max-w-screen-2xl mx-auto"
          : "",
        "bottom-0 left-0 right-0 flex z-10"
      )}
      style={{
        right: isSettingsOpen && !isMobile ? "var(--setting-width)" : "0",
      }}>
      <Card
        className={cn(
          selectedFooterStyle !== "followContent" ? "rounded-none" : "",
          "p-2 w-full flex flex-wrap items-center justify-center gap-x-3 gap-y-1 inset-shadow-sm inset-shadow-(color:--accent-a4)"
        )}>
        <p className="flex flex-wrap items-center justify-center text-xs sm:text-sm text-secondary-foreground theme-text-shadow">
          <span>{t("footer.poweredBy")}&nbsp;</span>
          <a
            href="https://github.com/komari-monitor/komari"
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-500 hover:text-blue-600 transition-colors">
            Komari Monitor
          </a>
          <span>&nbsp;|&nbsp;{t("footer.themeBy")}&nbsp;</span>
          <a
            href="https://github.com/GuJi08233/komari-theme-purcarte-neo"
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-500 hover:text-blue-600 transition-colors">
            PurCarte-Neo
          </a>
          <span className="text-xs opacity-75 ml-1">
            (based on{" "}
            <a
              href="https://github.com/Montia37/komari-theme-purcarte"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:underline">
              PurCarte
            </a>
            )
          </span>
        </p>

        {enablePrivacyModeToggle && (
          <button
            type="button"
            onClick={togglePrivacyMode}
            title="切换隐私模式（快捷键 P）"
            className={cn(
              "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs border transition-colors",
              privacyMode
                ? "bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/40"
                : "border-(--accent-4)/50 text-secondary-foreground hover:text-foreground"
            )}>
            {privacyMode ? (
              <EyeOff className="size-3" />
            ) : (
              <Eye className="size-3" />
            )}
            <span>{t("footer.privacy")}</span>
          </button>
        )}
      </Card>
    </footer>
  );
});

export default Footer;
