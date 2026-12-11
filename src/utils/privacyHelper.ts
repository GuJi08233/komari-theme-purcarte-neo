/**
 * 隐私模式脱敏工具：用于分享探针截图时隐去敏感服务器名称
 */
export function getDisplayNodeName(
  name: string,
  privacyMode: boolean,
  index?: number
): string {
  if (!privacyMode) return name;
  const num = typeof index === "number" && index >= 0 ? index + 1 : 0;
  return num > 0 ? `Node-${String(num).padStart(2, "0")}` : "Node-**";
}
