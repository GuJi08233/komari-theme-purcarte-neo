import { type ReactNode, useCallback, useMemo, useEffect } from "react";
import { useAppConfig } from "@/config/hooks";
import { useIsMobile } from "@/hooks/useMobile";
import { useTheme } from "@/hooks/useTheme";

/**
 * 基于逗号分隔的多链接，按本地持久化种子选择一条链接，避免每次重渲染闪烁
 */
function pickFromMultiUrl(raw: string, storageKey: string): string {
  if (!raw) return "";
  const candidates = raw
    .split(",")
    .map((u) => u.trim())
    .filter(Boolean);
  if (candidates.length <= 1) return candidates[0] || "";

  try {
    const saved = sessionStorage.getItem(storageKey);
    if (saved && candidates.includes(saved)) {
      return saved;
    }
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    sessionStorage.setItem(storageKey, chosen);
    return chosen;
  } catch {
    return candidates[0];
  }
}

export function DynamicContent({ children }: { children: ReactNode }) {
  const config = useAppConfig();
  const isMobile = useIsMobile();
  const { appearance } = useTheme();

  const getSegmentForAppearance = useCallback(
    (raw: string) => {
      if (!raw) return "";
      const segments = raw.split("|").map((u) => u.trim());
      if (segments.length > 1) {
        return appearance === "dark" ? segments[1] : segments[0];
      }
      return segments[0];
    },
    [appearance]
  );

  const effectiveMode = useMemo(() => {
    if (!config) return "image" as const;
    if (config.backgroundMode) return config.backgroundMode;
    return config.enableVideoBackground ? "video" : "image";
  }, [config]);

  const imageUrl = useMemo(() => {
    if (!config || effectiveMode === "solidColor") return "";
    const raw =
      isMobile && config.backgroundImageMobile
        ? config.backgroundImageMobile
        : config.backgroundImage;
    const segment = getSegmentForAppearance(raw);
    return pickFromMultiUrl(
      segment,
      `purcarte_neo_bg_img_${appearance}_${isMobile ? "m" : "d"}`
    );
  }, [config, effectiveMode, isMobile, appearance, getSegmentForAppearance]);

  const videoUrl = useMemo(() => {
    if (!config || effectiveMode !== "video") return "";
    const raw =
      isMobile && config.videoBackgroundUrlMobile
        ? config.videoBackgroundUrlMobile
        : config.videoBackgroundUrl;
    const segment = getSegmentForAppearance(raw);
    return pickFromMultiUrl(
      segment,
      `purcarte_neo_bg_vid_${appearance}_${isMobile ? "m" : "d"}`
    );
  }, [config, effectiveMode, isMobile, appearance, getSegmentForAppearance]);

  const solidColor = useMemo(() => {
    if (!config || effectiveMode !== "solidColor") return "";
    return getSegmentForAppearance(config.solidColorBackground || "#f3f5fa|#0c1017");
  }, [config, effectiveMode, getSegmentForAppearance]);

  const dynamicStyles = useMemo(() => {
    if (!config) return "";
    const { mainWidth, enableBlur, blurValue, blurBackgroundColor } = config;
    const styles: string[] = [];

    styles.push(`--main-width: ${mainWidth}vw;`);
    styles.push(`--body-background-url: ${imageUrl ? `url("${imageUrl}")` : "none"};`);
    const effectiveBlur = enableBlur ? Math.max(0, Number(blurValue) || 0) : 0;
    styles.push(`--purcarte-blur: ${effectiveBlur}px;`);

    const colors = (blurBackgroundColor || "")
      .split("|")
      .map((color) => color.trim())
      .filter(Boolean);
    if (colors.length >= 2) {
      styles.push(`--card-light: ${colors[0]};`);
      styles.push(`--card-dark: ${colors[1]};`);
    } else if (colors.length === 1) {
      styles.push(`--card-light: ${colors[0]};`);
      styles.push(`--card-dark: ${colors[0]};`);
    }

    return `:root { ${styles.join(" ")} }`;
  }, [config, imageUrl]);

  useEffect(() => {
    const bgContainer = document.getElementById("background-container");
    const imageBackground = document.getElementById("image-background");
    const videoBackground = document.getElementById(
      "video-background"
    ) as HTMLVideoElement | null;

    const [size = "cover", position = "top"] = (
      config.backgroundAlignment || "cover,top"
    )
      .split(",")
      .map((s) => s.trim());

    if (bgContainer) {
      bgContainer.style.backgroundColor =
        effectiveMode === "solidColor" ? solidColor : "";
    }

    if (imageBackground) {
      if (effectiveMode === "solidColor" || !imageUrl) {
        imageBackground.style.backgroundImage = "none";
      } else {
        imageBackground.style.backgroundImage = `url("${imageUrl}")`;
        imageBackground.style.backgroundSize = size;
        imageBackground.style.backgroundPosition = position;
      }
    }

    if (videoBackground) {
      if (effectiveMode === "video" && videoUrl) {
        if (videoBackground.getAttribute("src") !== videoUrl) {
          videoBackground.src = videoUrl;
        }
        videoBackground.style.objectFit = size;
        videoBackground.style.objectPosition = position;
        videoBackground.style.display = "block";
      } else {
        videoBackground.style.display = "none";
        if (videoBackground.hasAttribute("src")) {
          videoBackground.removeAttribute("src");
        }
      }
    }
  }, [
    effectiveMode,
    imageUrl,
    videoUrl,
    solidColor,
    config.backgroundAlignment,
  ]);

  return (
    <>
      <style>{dynamicStyles}</style>
      <div className="fade-in">{children}</div>
    </>
  );
}
