// API 服务 - 用于与 Komari 后端通信（支持 JSON-RPC2 + REST 自动降级）
import type {
  NodeData,
  ApiResponse,
  PublicInfo,
  HistoryRecord,
  PingHistoryResponse,
  PingTask,
  Me,
  NodeStats,
} from "@/types/node";
import type { RpcNodeStatus, RpcNodeStatusMap } from "@/types/rpc";
import { convertNodeStatsToRpcNodeStatus } from "@/utils/converters";
import type { SiteStatus } from "@/config/default";

class ApiService {
  private baseUrl: string;
  public useRpc = false;
  private rpcCallId = 1;

  constructor() {
    this.baseUrl = "";
  }

  private async rpcCall<T>(
    method: string,
    params: Record<string, unknown> = {}
  ): Promise<ApiResponse<T>> {
    try {
      const response = await fetch(`${this.baseUrl}/api/rpc2`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          method,
          params,
          id: this.rpcCallId++,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const rpcResponse = await response.json();
      if (rpcResponse.error) {
        throw new Error(
          `RPC Error: ${rpcResponse.error.message} (Code: ${rpcResponse.error.code})`
        );
      }
      return { status: "success", message: "", data: rpcResponse.result };
    } catch (error) {
      console.warn(`RPC call to '${method}' failed:`, error);
      return {
        status: "error",
        message: error instanceof Error ? error.message : "Unknown RPC error",
        data: null as unknown as T,
      };
    }
  }

  async get<T>(
    endpoint: string
  ): Promise<ApiResponse<T> | { status: string; message: string; data: any }> {
    try {
      const response = await fetch(`${this.baseUrl}${endpoint}`);
      if (!response.ok) {
        return {
          status: "error",
          message: `HTTP error! status: ${response.status}`,
          data: null,
        };
      }
      const data = await response.json();
      return data;
    } catch (error) {
      console.error("API request failed (network error):", error);
      return {
        status: "error",
        message:
          error instanceof Error ? error.message : "Unknown network error",
        data: null,
      };
    }
  }

  // 获取所有节点信息（RPC 失败自动降级 REST）
  async getNodes(): Promise<NodeData[]> {
    if (this.useRpc) {
      const response = await this.rpcCall<{ [uuid: string]: NodeData }>(
        "common:getNodes"
      );
      if (response.status === "success" && response.data) {
        return Object.values(response.data);
      }
    }
    const response = await this.get<NodeData[]>("/api/nodes");
    if ("status" in response && response.status === "success" && Array.isArray(response.data)) {
      return response.data;
    }
    return [];
  }

  // 获取公开 Ping 任务定义（用于排序/识别运营商）
  async getPingTasks(): Promise<PingTask[]> {
    const response = await this.get<PingTask[]>("/api/task/ping");
    if (response.status === "success" && Array.isArray(response.data)) {
      return response.data;
    }
    return [];
  }

  // 获取指定节点的最近状态
  async getNodeRecentStats(uuid: string): Promise<RpcNodeStatus[]> {
    if (this.useRpc) {
      const response = await this.rpcCall<{ records: RpcNodeStatus[] }>(
        "common:getNodeRecentStatus",
        { uuid }
      );
      if (response.status === "success" && Array.isArray(response.data?.records)) {
        return response.data.records;
      }
    }
    const response = await this.get<NodeStats[]>(`/api/recent/${uuid}`);
    if (response.status === "success" && Array.isArray(response.data)) {
      return response.data.map((stats) =>
        convertNodeStatsToRpcNodeStatus(stats, uuid, true)
      );
    }
    return [];
  }

  // 获取负载历史记录（RPC 失败自动降级 REST）
  async getLoadHistory(
    uuid: string,
    hours: number = 24
  ): Promise<{ count: number; records: HistoryRecord[] } | null> {
    if (this.useRpc) {
      const response = await this.rpcCall<any>("common:getRecords", {
        uuid,
        hours,
        type: "load",
      });
      if (response.status === "success" && response.data) {
        if (response.data.records?.[uuid]) {
          return {
            count: response.data.count ?? response.data.records[uuid].length,
            records: response.data.records[uuid],
          };
        }
        if (Array.isArray(response.data.records)) {
          return response.data;
        }
      }
    }
    const response = await this.get<{
      count: number;
      records: HistoryRecord[];
    }>(`/api/records/load?uuid=${encodeURIComponent(uuid)}&hours=${hours}`);
    return response.status === "success" ? response.data : null;
  }

  // 获取 Ping 历史记录（RPC 失败自动降级 REST）
  async getPingHistory(
    uuid: string,
    hours: number = 24
  ): Promise<PingHistoryResponse | null> {
    if (this.useRpc) {
      const response = await this.rpcCall<any>("common:getRecords", {
        uuid,
        hours,
        type: "ping",
      });
      if (response.status === "success" && response.data) {
        if (Array.isArray(response.data[uuid])) {
          return {
            count: response.data[uuid].length,
            records: response.data[uuid],
            tasks: response.data.tasks || [],
          };
        }
        if (Array.isArray(response.data.records)) {
          return {
            count: response.data.count ?? response.data.records.length,
            records: response.data.records,
            tasks: response.data.tasks || [],
          };
        }
      }
    }
    const response = await this.get<PingHistoryResponse>(
      `/api/records/ping?uuid=${encodeURIComponent(uuid)}&hours=${hours}`
    );
    return response.status === "success" ? response.data : null;
  }

  // 获取公开设置
  async getPublicSettings(): Promise<PublicInfo | null> {
    if (this.useRpc) {
      const response = await this.rpcCall<PublicInfo>("common:getPublicInfo");
      if (response.status === "success" && response.data) {
        return response.data;
      }
    }
    const response = await this.get<PublicInfo>("/api/public");
    return response.status === "success" ? response.data : null;
  }

  // 获取版本信息
  async getVersion(): Promise<{ version: string; hash: string }> {
    if (this.useRpc) {
      const response = await this.rpcCall<{ version: string; hash: string }>(
        "common:getVersion"
      );
      if (response.status === "success" && response.data) {
        return response.data;
      }
    }
    const response = await this.get<{ version: string; hash: string }>(
      "/api/version"
    );
    return response.status === "success" && response.data
      ? response.data
      : { version: "unknown", hash: "unknown" };
  }

  // 获取用户信息
  async getUserInfo(): Promise<Me | null> {
    try {
      const response = await fetch(`${this.baseUrl}/api/me`);
      if (!response.ok) {
        return null;
      }
      const data: Me = await response.json();
      return data;
    } catch (error) {
      console.error("API request failed (network error):", error);
      return null;
    }
  }

  // 检查站点状态
  async checkSiteStatus(): Promise<{
    status: SiteStatus;
    publicInfo: PublicInfo | null;
  }> {
    const [publicInfoResponse, meResponse] = await Promise.all([
      this.getPublicSettings(),
      this.getUserInfo(),
    ]);
    const isLoggedIn = meResponse?.logged_in || false;

    if (publicInfoResponse) {
      if (publicInfoResponse.private_site) {
        return {
          status: isLoggedIn
            ? "private-authenticated"
            : "private-unauthenticated",
          publicInfo: publicInfoResponse,
        };
      }
      return {
        status: isLoggedIn ? "authenticated" : "public",
        publicInfo: publicInfoResponse,
      };
    }
    return { status: "private-unauthenticated", publicInfo: null };
  }

  async saveThemeSettings(
    theme: string,
    settings: Partial<any>
  ): Promise<ApiResponse<any>> {
    try {
      const response = await fetch(
        `${this.baseUrl}/api/admin/theme/settings?theme=${encodeURIComponent(theme)}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(settings),
        }
      );
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      return await response.json();
    } catch (error) {
      console.error("Failed to save theme settings:", error);
      return {
        status: "error",
        message: error instanceof Error ? error.message : "Unknown error",
        data: null,
      };
    }
  }
}

export const apiService = new ApiService();

// WebSocket 连接管理（指数退避重连 + 标签页不可见时暂停拉取 + RPC WS 失败自动降级）
export class WebSocketService {
  private ws: WebSocket | null = null;
  private reconnectAttempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private listeners: Set<(data: any) => void> = new Set();
  private url: string;
  private statusInterval: ReturnType<typeof setInterval> | null = null;
  private rpcCallId = 1;
  private manualDisconnect = false;
  private visibilityBound = false;
  public useRpc = false;

  constructor(url: string = "") {
    this.url = url;
  }

  private handleVisibilityChange = () => {
    if (document.hidden) {
      this.stopStatusUpdates();
    } else if (!this.manualDisconnect) {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.sendUpdateRequest();
        this.startStatusUpdates();
      } else {
        this.connect();
      }
    }
  };

  private bindVisibility() {
    if (this.visibilityBound || typeof document === "undefined") return;
    document.addEventListener("visibilitychange", this.handleVisibilityChange);
    this.visibilityBound = true;
  }

  connect() {
    this.manualDisconnect = false;
    this.bindVisibility();
    if (this.ws && this.ws.readyState < 2) {
      return;
    }

    const endpoint = this.useRpc ? "/api/rpc2" : "/api/clients";
    const wsUrl =
      this.url ||
      `${window.location.protocol === "https:" ? "wss:" : "ws:"}//${
        window.location.host
      }${endpoint}`;

    try {
      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = () => {
        this.reconnectAttempts = 0;
        if (!document.hidden) {
          this.sendUpdateRequest();
          this.startStatusUpdates();
        }
      };

      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (this.useRpc) {
            if (data.result) {
              this.listeners.forEach((listener) => listener(data.result));
            }
          } else if (data.status === "success" && data.data) {
            const oldData = data.data as {
              online: string[];
              data: { [uuid: string]: NodeStats };
            };
            if (oldData.online && oldData.data) {
              const convertedData: RpcNodeStatusMap = {};
              for (const uuid in oldData.data) {
                const isOnline = oldData.online.includes(uuid);
                convertedData[uuid] = convertNodeStatsToRpcNodeStatus(
                  oldData.data[uuid],
                  uuid,
                  isOnline
                );
              }
              this.listeners.forEach((listener) => listener(convertedData));
            }
          }
        } catch (error) {
          console.error("Failed to parse WebSocket message:", error);
        }
      };

      this.ws.onclose = () => {
        this.stopStatusUpdates();
        if (!this.manualDisconnect) {
          // 如果 RPC WS 连续失败 2 次，自动降级为传统 /api/clients WS
          if (this.useRpc && this.reconnectAttempts >= 2) {
            this.useRpc = false;
            this.reconnectAttempts = 0;
          }
          this.reconnect();
        }
      };

      this.ws.onerror = (error) => {
        console.warn("WebSocket error:", error);
      };
    } catch (error) {
      console.error("Failed to connect WebSocket:", error);
      this.reconnect();
    }
  }

  private reconnect() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
    }
    this.reconnectAttempts++;
    const delay = Math.min(30000, 1500 * Math.pow(1.6, Math.min(this.reconnectAttempts - 1, 6)));
    this.reconnectTimer = setTimeout(() => {
      if (!this.manualDisconnect) {
        this.connect();
      }
    }, delay);
  }

  private send(data: string) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(data);
    }
  }

  public requestImmediateUpdate() {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.sendUpdateRequest();
    } else if (!this.manualDisconnect) {
      this.connect();
    }
  }

  private sendUpdateRequest() {
    if (this.useRpc) {
      const rpcRequest = {
        jsonrpc: "2.0",
        method: "common:getNodesLatestStatus",
        id: this.rpcCallId++,
      };
      this.send(JSON.stringify(rpcRequest));
    } else {
      this.send("get");
    }
  }

  subscribe(listener: (data: any) => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  disconnect() {
    this.manualDisconnect = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.stopStatusUpdates();
  }

  private startStatusUpdates() {
    if (this.statusInterval) {
      clearInterval(this.statusInterval);
    }
    this.statusInterval = setInterval(() => {
      if (!document.hidden) {
        this.sendUpdateRequest();
      }
    }, 2000);
  }

  private stopStatusUpdates() {
    if (this.statusInterval) {
      clearInterval(this.statusInterval);
      this.statusInterval = null;
    }
  }
}

let wsServiceInstance: WebSocketService | null = null;

export function getWsService(): WebSocketService {
  if (!wsServiceInstance) {
    wsServiceInstance = new WebSocketService();
  }
  return wsServiceInstance;
}
