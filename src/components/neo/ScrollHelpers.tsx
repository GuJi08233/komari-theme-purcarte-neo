import { useEffect, useState } from "react";
import { ArrowUp, ArrowDown } from "lucide-react";
import { useAppConfig } from "@/config";

export function ScrollHelpers() {
  const { enableScrollHelpers } = useAppConfig();
  const [showTop, setShowTop] = useState(false);
  const [showBottom, setShowBottom] = useState(false);

  useEffect(() => {
    if (!enableScrollHelpers) return;

    const getScrollTarget = (): HTMLElement | null =>
      document.querySelector<HTMLElement>("[data-radix-scroll-area-viewport]");

    const update = () => {
      const el = getScrollTarget();
      if (!el) {
        setShowTop(window.scrollY > 220);
        setShowBottom(
          window.scrollY + window.innerHeight <
            document.documentElement.scrollHeight - 220
        );
        return;
      }
      const { scrollTop, scrollHeight, clientHeight } = el;
      const canScroll = scrollHeight - clientHeight > 200;
      setShowTop(canScroll && scrollTop > 180);
      setShowBottom(canScroll && scrollTop + clientHeight < scrollHeight - 180);
    };

    const el = getScrollTarget();
    update();
    el?.addEventListener("scroll", update, { passive: true });
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    const timer = setInterval(update, 1500);

    return () => {
      el?.removeEventListener("scroll", update);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      clearInterval(timer);
    };
  }, [enableScrollHelpers]);

  if (!enableScrollHelpers || (!showTop && !showBottom)) return null;

  const scrollToPos = (dir: "top" | "bottom") => {
    const el = document.querySelector<HTMLElement>(
      "[data-radix-scroll-area-viewport]"
    );
    if (el) {
      el.scrollTo({
        top: dir === "top" ? 0 : el.scrollHeight,
        behavior: "smooth",
      });
    } else {
      window.scrollTo({
        top: dir === "top" ? 0 : document.documentElement.scrollHeight,
        behavior: "smooth",
      });
    }
  };

  return (
    <div className="fixed right-4 bottom-16 z-40 flex flex-col gap-2">
      {showTop && (
        <button
          type="button"
          title="回到顶部"
          onClick={() => scrollToPos("top")}
          className="purcarte-blur theme-card-style size-9 rounded-full flex items-center justify-center text-foreground hover:scale-105 transition-transform shadow-md">
          <ArrowUp className="size-4" />
        </button>
      )}
      {showBottom && (
        <button
          type="button"
          title="直达底部"
          onClick={() => scrollToPos("bottom")}
          className="purcarte-blur theme-card-style size-9 rounded-full flex items-center justify-center text-foreground hover:scale-105 transition-transform shadow-md">
          <ArrowDown className="size-4" />
        </button>
      )}
    </div>
  );
}
