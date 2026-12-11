import { useEffect, type RefObject } from "react";

/**
 * 按视觉行对齐网格卡片内部指定 data-section 区域的高度，消除卡片参差不齐
 */
export function useRowHeightAlignment(
  containerRef: RefObject<HTMLElement | null>,
  sectionNames: string[],
  depsKey: string
) {
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let rafId = 0;

    const align = () => {
      const cards = Array.from(container.children) as HTMLElement[];
      if (cards.length < 2) {
        for (const name of sectionNames) {
          container
            .querySelectorAll<HTMLElement>(`[data-section="${name}"]`)
            .forEach((el) => {
              el.style.minHeight = "";
            });
        }
        return;
      }

      // 先清零再测量自然高度
      for (const name of sectionNames) {
        container
          .querySelectorAll<HTMLElement>(`[data-section="${name}"]`)
          .forEach((el) => {
            el.style.minHeight = "";
          });
      }

      // 按 offsetTop 将卡片按行分组（允许 8px 误差）
      const rows: HTMLElement[][] = [];
      for (const card of cards) {
        const top = card.offsetTop;
        let row = rows.find((r) => Math.abs(r[0].offsetTop - top) <= 8);
        if (!row) {
          row = [];
          rows.push(row);
        }
        row.push(card);
      }

      for (const row of rows) {
        if (row.length < 2) continue;
        for (const name of sectionNames) {
          const els = row
            .map((card) => card.querySelector<HTMLElement>(`[data-section="${name}"]`))
            .filter((el): el is HTMLElement => Boolean(el));
          if (els.length < 2) continue;
          const maxH = Math.max(...els.map((el) => el.getBoundingClientRect().height));
          if (maxH > 0) {
            for (const el of els) {
              el.style.minHeight = `${Math.ceil(maxH)}px`;
            }
          }
        }
      }
    };

    const schedule = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(align);
    };

    schedule();
    const ro = new ResizeObserver(schedule);
    ro.observe(container);
    window.addEventListener("resize", schedule);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener("resize", schedule);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [containerRef, depsKey]);
}
