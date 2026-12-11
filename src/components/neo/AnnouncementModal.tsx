import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Megaphone, X } from "lucide-react";
import { useAppConfig } from "@/config";
import { useLocale } from "@/config/hooks";
import { renderSafeMarkdown } from "@/utils/markdownRender";
import { getPortalContainer } from "@/utils/portal";
import { Button } from "@/components/ui/button";

const DISMISS_KEY = "purcarte_neo_announcement_dismissed";

function simpleHash(str: string): string {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}

function getTodayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

interface AnnouncementModalProps {
  externalOpen?: boolean;
  onExternalClose?: () => void;
}

export function AnnouncementModal({
  externalOpen,
  onExternalClose,
}: AnnouncementModalProps) {
  const { enableAnnouncement, announcementTitle, announcementContent } =
    useAppConfig();
  const { t } = useLocale();
  const [autoOpen, setAutoOpen] = useState(false);

  const contentSig = useMemo(
    () => simpleHash(`${announcementTitle}|${announcementContent}`),
    [announcementTitle, announcementContent]
  );

  useEffect(() => {
    if (!enableAnnouncement || !announcementContent?.trim()) {
      setAutoOpen(false);
      return;
    }
    try {
      const saved = localStorage.getItem(DISMISS_KEY);
      const expected = `${getTodayKey()}:${contentSig}`;
      if (saved !== expected) {
        setAutoOpen(true);
      }
    } catch {
      setAutoOpen(true);
    }
  }, [enableAnnouncement, announcementContent, contentSig]);

  const renderedHtml = useMemo(
    () => renderSafeMarkdown(announcementContent || ""),
    [announcementContent]
  );

  const isOpen = Boolean(externalOpen || autoOpen);
  if (!isOpen || !announcementContent?.trim()) return null;

  const close = () => {
    setAutoOpen(false);
    onExternalClose?.();
  };

  const dismissToday = () => {
    try {
      localStorage.setItem(DISMISS_KEY, `${getTodayKey()}:${contentSig}`);
    } catch {
      // ignore
    }
    close();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[92] flex items-center justify-center bg-black/45 p-3 sm:p-5 text-sm"
      onClick={close}>
      <div
        className="purcarte-blur theme-card-style w-full max-w-lg max-h-[82vh] flex flex-col p-4 sm:p-5 shadow-2xl fade-in text-foreground"
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-(--accent-4)/50 pb-3">
          <div className="flex items-center gap-2 min-w-0">
            <Megaphone className="size-5 text-(--accent-11) shrink-0" />
            <h3 className="text-base sm:text-lg font-bold truncate">
              {announcementTitle || t("header.announcement")}
            </h3>
          </div>
          <Button variant="ghost" size="icon" onClick={close}>
            <X className="size-5" />
          </Button>
        </div>

        <div
          className="neo-markdown text-sm overflow-y-auto py-3 pr-1 flex-1"
          dangerouslySetInnerHTML={{ __html: renderedHtml }}
        />

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-(--accent-4)/50">
          <Button size="sm" variant="ghost" onClick={dismissToday}>
            {t("announcement.dismissToday")}
          </Button>
          <Button size="sm" onClick={close}>
            {t("announcement.close")}
          </Button>
        </div>
      </div>
    </div>,
    getPortalContainer()
  );
}
