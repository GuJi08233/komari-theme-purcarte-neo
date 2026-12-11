import { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import type { NodeData } from "@/types/node";
import { useAppConfig } from "@/config";
import { useLocale } from "@/config/hooks";
import { useTheme } from "@/hooks/useTheme";
import { useRowHeightAlignment } from "@/hooks/useRowHeightAlignment";
import { getDisplayNodeName } from "@/utils/privacyHelper";
import { getPortalContainer } from "@/utils/portal";
import Flag from "./Flag";
import Instance from "@/pages/instance/Instance";
import PingChart from "@/pages/instance/PingChart";
import { ExternalLink, X } from "lucide-react";

interface NodeDetailModalProps {
  node: NodeData;
  nodeIndex?: number;
  onClose: () => void;
}

export const NodeDetailModal = ({
  node,
  nodeIndex,
  onClose,
}: NodeDetailModalProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const { privacyMode } = useTheme();

  useEffect(() => {
    const frame = requestAnimationFrame(() => setIsOpen(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  const handleClose = useCallback(() => {
    setIsClosing(true);
    setIsOpen(false);
    setTimeout(onClose, 220);
  }, [onClose]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleClose]);

  const { pingChartTimeInPreview, enableInstanceDetail, enablePingChart } =
    useAppConfig();
  const { t } = useLocale();
  const displayName = getDisplayNodeName(node.name, privacyMode, nodeIndex);
  const showBoth = enableInstanceDetail && enablePingChart;

  return createPortal(
    <div
      className={`fixed inset-0 flex items-center justify-center z-[75] bg-black/45 p-3 sm:p-6 transition-opacity duration-200 text-sm ${
        isOpen && !isClosing ? "opacity-100" : "opacity-0"
      }`}
      onClick={handleClose}>
      <div
        className={`purcarte-blur theme-card-style p-4 sm:p-5 w-full ${
          showBoth ? "max-w-6xl" : "max-w-4xl"
        } max-h-[86vh] flex flex-col shadow-2xl transition-transform duration-200 text-foreground ${
          isOpen && !isClosing ? "scale-100" : "scale-95"
        }`}
        onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-center gap-2 pb-3 mb-3 border-b border-(--accent-4)/50 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Flag flag={node.region} size="5" />
            <h2 className="text-base sm:text-lg font-bold truncate">
              {t("node.details", { name: displayName })}
            </h2>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <Link
              to={`/instance/${node.uuid}`}
              onClick={handleClose}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-(--accent-a4) hover:bg-(--accent-a5) text-(--accent-11) transition-colors">
              <span>完整详情</span>
              <ExternalLink className="size-3.5" />
            </Link>
            <button
              type="button"
              onClick={handleClose}
              className="p-1 rounded-md hover:bg-(--accent-a4) transition-colors">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto flex-1 min-h-0 pr-1">
          {showBoth ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              <div className="lg:col-span-5 @container">
                <Instance node={node} />
              </div>
              <div className="lg:col-span-7 min-w-0">
                <PingChart node={node} hours={pingChartTimeInPreview} />
              </div>
            </div>
          ) : enableInstanceDetail || enablePingChart ? (
            <div className="space-y-4 @container">
              {enableInstanceDetail && node && <Instance node={node} />}
              {enablePingChart && (
                <PingChart node={node} hours={pingChartTimeInPreview} />
              )}
            </div>
          ) : (
            <div className="flex items-center justify-center py-16">
              <div className="text-base text-secondary-foreground">
                {t("homePage.noDetailsAvailable")}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    getPortalContainer()
  );
};

interface NodeDisplayContainerProps {
  nodes: NodeData[];
  children: (
    node: NodeData,
    onShowDetails: () => void,
    index: number
  ) => React.ReactNode;
}

export const NodeDisplayContainer = ({
  nodes,
  children,
}: NodeDisplayContainerProps) => {
  const [selected, setSelected] = useState<{ node: NodeData; idx: number } | null>(
    null
  );
  const gridRef = useRef<HTMLDivElement | null>(null);
  const depsKey = nodes.map((n) => n.uuid).join(",");

  useRowHeightAlignment(gridRef, ["tags", "ping"], depsKey);

  return (
    <>
      <div
        ref={gridRef}
        className="grid grid-cols-[repeat(auto-fill,minmax(18rem,1fr))] gap-4">
        {nodes.map((node, index) =>
          children(node, () => setSelected({ node, idx: index }), index)
        )}
      </div>
      {selected && (
        <NodeDetailModal
          node={selected.node}
          nodeIndex={selected.idx}
          onClose={() => setSelected(null)}
        />
      )}
    </>
  );
};
