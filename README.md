# Komari Theme PurCarte-Neo

基于 [Montia37/komari-theme-purcarte](https://github.com/Montia37/komari-theme-purcarte) 二次增强的磨砂玻璃风格 Komari Monitor 主题，吸收了 [StatusWall](https://github.com/Tron521/komari-theme-statuswall)、[PurCarte Plus](https://github.com/YoungYannick/komari-theme-purcarte-plus) 与 [Transit](https://github.com/yyy622hhh/komari-theme-transit) 的实用设计思路，保持**零反调试、零默认外发 GeoIP、按需懒加载重依赖**的清爽原则。

## 核心特性

### 1. 底座修复与体验优化
- 修复原版 `backagroundAlignment` 拼写错、`enableBlur` 开关失效、桌面/移动端视图 `localStorage` 刷新被覆盖、`titleText` 无法实时预览、`useLoadCharts` 空数据二次拉取等问题。
- **磨砂层防闪烁与行高对齐**：GPU 合成层隔离避免 WS 刷新闪烁；`ResizeObserver` 自动对齐同视觉行卡片的标签区与 Ping 条高度。
- **稳健的 API / WS 与图表引擎**：JSON-RPC2 自动降级 REST/WS、指数退避重连与标签页不可见暂停拉取；兼容 Komari `1.2.6+` 指标保留字段；**LTTB 保缺口降采样**与可滚动图表 Tooltip。
- **更灵活的背景与配色**：支持图片（亮暗 `|` 分隔 + 逗号多图随机轮换）、视频、纯色三种背景模式，标题栏支持 26 种 Radix 主题色一键切换。

### 2. StatusWall 风格实用运维增强
- **卡片内嵌三网 Ping 24 段迷你条**：网格与紧凑卡片直出最多 3 路 Ping 任务的 24 段延迟/丢包色条，悬停触发三轨同步十字准星与同时间桶延迟/丢包对比。
- **异常汇总与快速定位**：自动检测离线、高负载（默认 ≥85%）、高流量与临期节点；顶栏显示「N 台需关注」按钮，点击依次滚动并脉冲高亮定位。
- **本地星标置顶与一键隐私模式**：点击星标将常用主力机置顶；按 `P` 或点击按钮开启隐私模式（节点名脱敏为 `Node-01` 并隐去标签），方便截图分享。
- **实用快捷键**：`/` 聚焦搜索、`P` 隐私模式、`R` 手动刷新、`Esc` 关闭弹窗。

### 3. 资产统计、剩余价值计算器与全局视图
- **资产概览与价格浮窗**：状态栏新增「资产 / 剩余」与「月均支出」统计；悬停/点击节点价格标签查看折合价格、剩余天数与剩余价值；汇率按需拉取（支持关闭或离线回退内置/手动汇率）。
- **剩余价值与溢价交易计算器**：计算指定日期剩余价值、成交溢价额与溢价率，支持一键复制分享深链与**动态懒加载** `html2canvas-pro` 导出 2× 高清 PNG 卡片。
- **全局 Ping 总览页（`/ping-overview`）**：支持按分组筛选多台节点与多个监测点同屏叠加曲线对比。
- **增强多条件筛选与多分组**：搜索框支持名称、中英文地区名、标签、CPU、系统、备注以及 `&`/`|` 逻辑；高级筛选支持硬件区间与全 15 种货币折算价格筛选；节点 `group` 支持分号 `;` 多分组归属。
- **安全 Markdown 公告弹窗**：支持标题、列表、代码块、表格、GitHub Callout（`> [!NOTE]`）与 `::: details` 折叠块，支持「今日不再弹出」。

## 本地开发与构建

```bash
pnpm install
pnpm dev      # 本地开发（默认代理 /api 与 /themes 到 http://localhost:3000）
pnpm build    # TypeScript 类型检查 + Vite 生产构建
```

在 Komari 后台上传主题包时，将 `komari-theme.json`、`preview.png` 与 `dist/` 目录打包为 `.zip`（推送 `v*` Git Tag 会通过 GitHub Actions 自动生成 Release 压缩包）。

## 致谢与协议

本项目基于 MIT License 开源，致谢以下优秀项目：
- [Montia37/komari-theme-purcarte](https://github.com/Montia37/komari-theme-purcarte)（原始基座）
- [Tron521/komari-theme-statuswall](https://github.com/Tron521/komari-theme-statuswall)（卡片 24 段 Ping 色条、异常定位、置顶与隐私模式灵感）
- [YoungYannick/komari-theme-purcarte-plus](https://github.com/YoungYannick/komari-theme-purcarte-plus)（资产面板、剩余价值交易卡、全局 Ping 总览与高级搜索灵感）
- [yyy622hhh/komari-theme-transit](https://github.com/yyy622hhh/komari-theme-transit)（隐私默认安全与渐进降级设计思路）
