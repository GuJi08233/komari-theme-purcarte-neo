// 配置类型定义
export interface ConfigOptions {
  isShowConfigEditButtonInLogined: boolean; // 是否在登录时显示配置编辑按钮
  mainWidth: number; // 主内容宽度百分比
  backgroundMode: BackgroundMode; // 背景模式: image / video / solidColor
  backgroundImage: string; // 桌面端背景图片URL（支持逗号多图轮换与 | 分隔亮暗）
  backgroundImageMobile: string; // 移动端背景图片URL
  solidColorBackground: string; // 纯色背景（支持 | 分隔亮暗）
  enableVideoBackground: boolean; // 兼容旧版配置
  videoBackgroundUrl: string; // 桌面端视频背景URL
  videoBackgroundUrlMobile: string; // 移动端视频背景URL
  backgroundAlignment: string; // 背景对齐方式
  enableBlur: boolean; // 是否启用磨砂玻璃效果
  blurValue: number; // 磨砂玻璃模糊值
  blurBackgroundColor: string; // 磨砂玻璃背景颜色
  enableTransparentTags: boolean; // 是否启用标签透明背景
  tagDefaultColorList: string; // 标签默认颜色列表
  selectThemeColor: ColorType; // 默认主题颜色
  enableHeaderThemeColorSwitcher: boolean; // 是否在标题栏显示主题色切换
  enableLocalStorage: boolean; // 是否启用本地存储
  selectedDefaultView: ViewModeType; // 默认视图模式
  selectedDefaultAppearance: AppearanceType; // 默认外观模式
  statusCardsVisibility: string; // 状态卡片显示控制
  selectedHeaderStyle: HeaderStyle; // 标题栏样式
  enableLogo: boolean; // 是否启用Logo
  logoUrl: string; // Logo图片URL
  enableTitle: boolean; // 是否启用标题
  titleText: string; // 标题文本
  enableSearchButton: boolean; // 是否启用搜索按钮
  enableAdvancedSearch: boolean; // 是否启用高级筛选搜索弹窗
  enablePingOverview: boolean; // 是否启用全局 Ping 总览页
  enableAdminButton: boolean; // 是否启用管理员按钮
  selectedFooterStyle: FooterStyle; // 页脚样式
  enableJsonRPC2Api: boolean; // 是否启用 JSON-RPC2 API 适配
  isShowStatsInHeader: boolean; // 是否在标题栏中显示统计信息
  mergeGroupsWithStats: boolean; // 是否在统计栏中合并分组
  enableStatsBar: boolean; // 是否启用统计栏
  enableSortControl: boolean; // 是否启用排序控制
  isOfflineNodesBehind: boolean; // 是否启用离线节点置后显示
  enableGroupedBar: boolean; // 是否启用分组栏
  defaultSelectedGroup: string; // 默认选择展示分组
  selectMobileDefaultView: ViewModeType; // 移动端默认展示视图
  enableSwap: boolean; // 是否启用SWAP显示
  pingChartTimeInPreview: number; // 预览详情的延迟图表时间范围，单位为小时
  enableInstanceDetail: boolean; // 是否启用实例详情
  enablePingChart: boolean; // 是否启用延迟图表
  enableCutPeak: boolean; // 延迟图表默认启用平滑削峰
  enableConnectBreaks: boolean; // 是否启用连接断点
  pingChartMaxPoints: number; // 延迟图表最大点数
  isShowHWBarInCard: boolean; // 是否在卡片中显示硬件信息栏
  isShowValueUnderProgressBar: boolean; // 是否在流量进度条下方显示数值
  selectTrafficProgressStyle: "circular" | "linear"; // 流量进度条样式
  enableListItemProgressBar: boolean; // 是否启用列表视图进度条
  // StatusWall 风格实用运维增强
  enableCardPingStrip: boolean; // 卡片内嵌三网 Ping 24段迷你条
  cardPingStripHours: number; // 卡片 Ping 迷你条时间范围（小时）
  enableAlertSummary: boolean; // 顶栏/状态栏异常节点汇总与跳转
  alertWarnThreshold: number; // 资源/流量告警阈值 (%)
  alertExpiryDays: number; // 临期提醒天数
  enablePinNodes: boolean; // 本地星标置顶节点
  enablePrivacyModeToggle: boolean; // 一键隐私模式开关（快捷键 P）
  // PurCarte Plus 风格资产与互动增强
  enableFinanceTools: boolean; // 启用资产统计、价格浮窗与交易计算器
  enableLiveExchangeRates: boolean; // 按需拉取实时汇率（关闭或离线时自动回退内置汇率）
  financeDefaultCurrency: string; // 默认展示货币
  financeUsdRate: number; // 兜底 USD -> CNY 汇率
  financeEurRate: number; // 兜底 EUR -> CNY 汇率
  freeTag: string; // 视为免费的标签关键词
  enableAnnouncement: boolean; // 启用 Markdown 公告弹窗
  announcementTitle: string; // 公告标题
  announcementContent: string; // 公告正文（支持 Markdown）
  enableScrollHelpers: boolean; // 启用右下角滚动助手按钮
  customTexts: string; // 自定义UI文本
}

// 默认配置值
export const DEFAULT_CONFIG: ConfigOptions = {
  isShowConfigEditButtonInLogined: true,
  mainWidth: 85,
  backgroundMode: "image",
  backgroundImage: "/assets/Moonlit-Scenery.webp",
  backgroundImageMobile: "",
  solidColorBackground: "#f3f5fa|#0c1017",
  enableVideoBackground: false,
  videoBackgroundUrl: "/assets/LanternRivers_1080p15fps2Mbps3s.mp4",
  videoBackgroundUrlMobile: "",
  backgroundAlignment: "cover,top",
  enableBlur: true,
  blurValue: 8,
  blurBackgroundColor: "rgba(255, 255, 255, 0.55)|rgba(15, 20, 30, 0.55)",
  enableTransparentTags: true,
  tagDefaultColorList:
    "ruby,gray,gold,bronze,brown,yellow,amber,orange,tomato,red,crimson,pink,plum,purple,violet,iris,indigo,blue,cyan,teal,jade,green,grass,mint,sky",
  selectThemeColor: "violet",
  enableHeaderThemeColorSwitcher: true,
  enableLocalStorage: true,
  selectedDefaultView: "grid",
  selectedDefaultAppearance: "system",
  statusCardsVisibility:
    "currentTime:true,currentOnline:true,regionOverview:true,trafficOverview:true,networkSpeed:true,assetValue:true,monthlyExpense:true",
  selectedHeaderStyle: "fixed",
  enableLogo: false,
  logoUrl: "/assets/logo.png",
  enableTitle: true,
  titleText: "",
  enableSearchButton: true,
  enableAdvancedSearch: true,
  enablePingOverview: true,
  enableAdminButton: true,
  selectedFooterStyle: "followContent",
  enableJsonRPC2Api: true,
  isShowStatsInHeader: false,
  mergeGroupsWithStats: false,
  enableStatsBar: true,
  enableSortControl: true,
  isOfflineNodesBehind: true,
  enableGroupedBar: true,
  defaultSelectedGroup: "",
  selectMobileDefaultView: "grid",
  enableSwap: true,
  pingChartTimeInPreview: 1,
  enableInstanceDetail: true,
  enablePingChart: true,
  enableCutPeak: false,
  enableConnectBreaks: true,
  pingChartMaxPoints: 0,
  isShowHWBarInCard: true,
  isShowValueUnderProgressBar: true,
  selectTrafficProgressStyle: "circular",
  enableListItemProgressBar: true,
  enableCardPingStrip: true,
  cardPingStripHours: 2,
  enableAlertSummary: true,
  alertWarnThreshold: 85,
  alertExpiryDays: 10,
  enablePinNodes: true,
  enablePrivacyModeToggle: true,
  enableFinanceTools: true,
  enableLiveExchangeRates: true,
  financeDefaultCurrency: "CNY",
  financeUsdRate: 7.2,
  financeEurRate: 7.8,
  freeTag: "白嫖中",
  enableAnnouncement: false,
  announcementTitle: "站点公告",
  announcementContent: "",
  enableScrollHelpers: true,
  customTexts: "",
};

// 定义颜色类型
export type ColorType =
  | "ruby"
  | "gray"
  | "gold"
  | "bronze"
  | "brown"
  | "yellow"
  | "amber"
  | "orange"
  | "tomato"
  | "red"
  | "crimson"
  | "pink"
  | "plum"
  | "purple"
  | "violet"
  | "iris"
  | "indigo"
  | "blue"
  | "cyan"
  | "teal"
  | "jade"
  | "green"
  | "grass"
  | "lime"
  | "mint"
  | "sky";

export const allColors: ColorType[] = [
  "ruby",
  "gray",
  "gold",
  "bronze",
  "brown",
  "yellow",
  "amber",
  "orange",
  "tomato",
  "red",
  "crimson",
  "pink",
  "plum",
  "purple",
  "violet",
  "iris",
  "indigo",
  "blue",
  "cyan",
  "teal",
  "jade",
  "green",
  "grass",
  "lime",
  "mint",
  "sky",
];

export type BackgroundMode = "image" | "video" | "solidColor";
export type AppearanceType = "light" | "dark" | "system";
export const allAppearance: AppearanceType[] = ["light", "dark", "system"];
export type ViewModeType = "grid" | "table" | "compact";

export type SiteStatus =
  | "public"
  | "private-unauthenticated"
  | "private-authenticated"
  | "authenticated";

export type HeaderStyle = "fixed" | "levitation";
export type FooterStyle = "fixed" | "levitation" | "followContent" | "hidden";
