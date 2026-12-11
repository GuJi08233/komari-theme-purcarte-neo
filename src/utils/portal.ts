/**
 * 返回用于模态框 / 浮层的 Portal 挂载节点：
 * 优先挂载在 .radix-themes 根节点下，既逃离 ScrollArea / transform / contain 等局部包含块，
 * 又能完整继承 Radix 主题色（--accent-*）与亮暗模式变量（--purcarte-card-color）。
 */
export function getPortalContainer(): Element {
  if (typeof document === "undefined") {
    throw new Error("getPortalContainer called outside browser");
  }
  return document.querySelector(".radix-themes") || document.body;
}
