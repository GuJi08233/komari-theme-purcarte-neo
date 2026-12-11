import { Badge } from "@radix-ui/themes";
import React, { useState, useRef, useLayoutEffect } from "react";
import { cn } from "@/utils";
import { useAppConfig } from "@/config";
import { allColors } from "@/config/default";
import type { ColorType } from "@/config/default";
import type { NodeData } from "@/types/node";
import Tips from "./tips";
import { FinancePriceTag } from "@/components/neo/FinancePriceTag";

interface TagProps extends React.HTMLAttributes<HTMLDivElement> {
  tags: string[];
  priceNode?: NodeData;
}

const parseTagWithColor = (tag: string) => {
  const colorMatch = tag.match(/<(\w+)>$/);
  if (colorMatch) {
    const color = colorMatch[1].toLowerCase();
    const text = tag.replace(/<\w+>$/, "");
    if (allColors.includes(color as ColorType)) {
      return { text, color: color as ColorType };
    }
  }
  return { text: tag, color: null as unknown as ColorType | null };
};

interface TagItemProps {
  tag: string;
  badgeColor: ColorType;
  enableTransparentTags: boolean;
  priceNode?: NodeData;
}

const TagItem: React.FC<TagItemProps> = ({
  tag,
  badgeColor,
  enableTransparentTags,
  priceNode,
}) => {
  const [isOverflow, setIsOverflow] = useState(false);
  const tagRef = useRef<HTMLDivElement>(null);
  const { text } = parseTagWithColor(tag);

  useLayoutEffect(() => {
    const element = tagRef.current;
    if (element && element.scrollWidth > element.clientWidth) {
      setIsOverflow(true);
    }
  }, [text]);

  const tagContent = !enableTransparentTags ? (
    <Badge
      ref={tagRef}
      color={badgeColor}
      variant="surface"
      className="text-sm !block !flex-shrink overflow-hidden !text-ellipsis">
      <label className="text-xs cursor-inherit">{text}</label>
    </Badge>
  ) : (
    <div
      ref={tagRef}
      data-accent-color={badgeColor}
      className={cn(
        "rt-reset rt-Badge rt-r-size-1 !text-xs transition-colors rt-Badge-tag-transparent !block !flex-shrink overflow-hidden text-ellipsis"
      )}>
      {text}
    </div>
  );

  if (priceNode) {
    return <FinancePriceTag node={priceNode}>{tagContent}</FinancePriceTag>;
  }

  if (isOverflow) {
    return (
      <Tips className="w-full" mode="popup" side="top" trigger={tagContent}>
        {text}
      </Tips>
    );
  }

  return tagContent;
};

const Tag = React.forwardRef<HTMLDivElement, TagProps>(
  ({ className, tags, priceNode, ...props }, ref) => {
    const { enableTransparentTags, tagDefaultColorList } = useAppConfig();

    const colorList = React.useMemo(() => {
      return tagDefaultColorList
        .split(",")
        .map((color: string) => color.trim()) as ColorType[];
    }, [tagDefaultColorList]);

    return (
      <div
        ref={ref}
        className={cn("flex flex-wrap gap-1 w-full", className)}
        {...props}>
        {tags.map((tag, index) => {
          const { color } = parseTagWithColor(tag);
          const badgeColor = color || colorList[index % colorList.length];
          return (
            <TagItem
              key={`${index}-${tag}`}
              tag={tag}
              badgeColor={badgeColor}
              enableTransparentTags={enableTransparentTags}
              priceNode={index === 0 ? priceNode : undefined}
            />
          );
        })}
      </div>
    );
  }
);

Tag.displayName = "Tag";

export { Tag };
