import type { ServerMessage, ClientMessage } from "../types/ws";

const WS_URL = process.env.EXPO_PUBLIC_WS_URL ?? "ws://localhost:8787";

type MessageHandler<T extends ServerMessage["type"]> = (
  message: Extract<ServerMessage, { type: T }>,
) => void;

export class WebSocketService {
  private ws: WebSocket | null = null;
  private handlers = new Map<string, Set<(...args: any[]) => void>>();
  private reconnectCount = 0;
  private maxReconnect = 5;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private sessionId: string = "";

  onStatusChange?: (status: "connecting" | "connected" | "disconnected" | "error") => void;

  connect(sessionId: number): void {
    this.sessionId = String(sessionId);
    const url = `${WS_URL}/ws?sessionId=${sessionId}`;
    this.onStatusChange?.("connecting");

    try {
      this.ws = new WebSocket(url);
    } catch {
      this.onStatusChange?.("error");
      return;
    }

    this.ws.onopen = () => {
      this.reconnectCount = 0;
      this.onStatusChange?.("connected");
      this.startHeartbeat();
    };

    this.ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data as string) as ServerMessage;
        this.dispatch(msg);
      } catch {
        // ignore invalid JSON
      }
    };

    this.ws.onclose = () => {
      this.onStatusChange?.("disconnected");
      this.stopHeartbeat();
      this.tryReconnect();
    };

    this.ws.onerror = () => {
      this.onStatusChange?.("error");
    };
  }

  on<T extends ServerMessage["type"]>(type: T, handler: MessageHandler<T>): void {
    if (!this.handlers.has(type)) {
      this.handlers.set(type, new Set());
    }
    this.handlers.get(type)!.add(handler as unknown as (...args: any[]) => void);
  }

  off<T extends ServerMessage["type"]>(type: T, handler: MessageHandler<T>): void {
    this.handlers.get(type)?.delete(handler as unknown as (...args: any[]) => void);
  }

  send(message: ClientMessage): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    }
  }

  close(): void {
    this.maxReconnect = 0;
    this.stopHeartbeat();
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.ws?.close();
    this.ws = null;
  }

  private dispatch(msg: ServerMessage): void {
    this.handlers.get(msg.type)?.forEach((handler) => {
      try {
        handler(msg);
      } catch (err) {
        console.error(`[ws] Handler error for ${msg.type}:`, err);
      }
    });
  }

  private startHeartbeat(): void {
    this.heartbeatTimer = setInterval(() => {
      this.send({ type: "ping", timestamp: Date.now() });
    }, 30000);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private tryReconnect(): void {
    if (this.reconnectCount >= this.maxReconnect) return;
    const delay = Math.min(1000 * 2 ** this.reconnectCount, 16000);
    this.reconnectCount++;
    this.reconnectTimer = setTimeout(() => {
      this.connect(Number(this.sessionId));
    }, delay);
  }
}
