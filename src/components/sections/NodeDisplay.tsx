import { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import type { NodeData } from "@/types/node";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useAppConfig } from "@/config";
import { useLocale } from "@/config/hooks";
import { useTheme } from "@/hooks/useTheme";
import { useRowHeightAlignment } from "@/hooks/useRowHeightAlignment";
import { getDisplayNodeName } from "@/utils/privacyHelper";
import { getPortalContainer } from "@/utils/portal";
import Instance from "@/pages/instance/Instance";
import PingChart from "@/pages/instance/PingChart";
import { X } from "lucide-react";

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

  return createPortal(
    <div
      className={`fixed inset-0 flex items-center justify-center z-[75] bg-black/45 p-3 sm:p-5 transition-opacity duration-200 ${
        isOpen && !isClosing ? "opacity-100" : "opacity-0"
      }`}
      onClick={handleClose}>
      <div
        className={`purcarte-blur theme-card-style p-4 sm:p-5 w-full max-w-4xl max-h-[85vh] flex flex-col shadow-2xl transition-transform duration-200 text-foreground ${
          isOpen && !isClosing ? "scale-100" : "scale-95"
        }`}
        onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-center mb-2 shrink-0">
          <h2 className="text-lg sm:text-xl font-bold truncate pr-2">
            {t("node.details", { name: displayName })}
          </h2>
          <button
            type="button"
            onClick={handleClose}
            className="p-1 rounded-md hover:bg-(--accent-a4) transition-colors">
            <X className="h-5 w-5" />
          </button>
        </div>
        <ScrollArea
          className="h-[calc(85vh-96px)]"
          viewportProps={{ className: "p-2" }}>
          <div className="space-y-4 @container">
            {enableInstanceDetail && node && <Instance node={node} />}
            {enablePingChart && (
              <PingChart node={node} hours={pingChartTimeInPreview} />
            )}
            {!enableInstanceDetail && !enablePingChart && (
              <div className="flex items-center justify-center h-[calc(85vh-132px)]">
                <div className="text-lg">
                  {t("homePage.noDetailsAvailable")}
                </div>
              </div>
            )}
          </div>
        </ScrollArea>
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
