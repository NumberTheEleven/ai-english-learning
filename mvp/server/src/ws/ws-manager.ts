import { WebSocketServer, WebSocket } from "ws";
import { Server } from "http";
import { SessionPipeline } from "../pipeline/session-pipeline.js";
import { createErrorMessage } from "./protocol.js";

/**
 * WebSocket Server — manages client connections and sessions
 */

export interface WsSession {
  sessionId: number;
  userId: number;
  ws: WebSocket;
  pipeline: SessionPipeline;
  connectedAt: Date;
  lastPing: Date;
}

export class WebSocketManager {
  private wss: WebSocketServer | null = null;
  private sessions: Map<string, WsSession> = new Map(); // sessionId -> WsSession
  private heartbeatInterval: NodeJS.Timeout | null = null;

  /**
   * Initialize WebSocket server attached to HTTP server
   */
  init(server: Server): void {
    this.wss = new WebSocketServer({ server, path: "/ws" });

    this.wss.on("connection", (ws, req) => {
      this.handleConnection(ws, req);
    });

    // Heartbeat every 30 seconds
    this.heartbeatInterval = setInterval(() => {
      this.checkHeartbeats();
    }, 30000);

    console.log("[ws] WebSocket server initialized");
  }

  private async handleConnection(ws: WebSocket, req: any): Promise<void> {
    const sessionIdStr = req.url?.split("?sessionId=")[1];
    if (!sessionIdStr) {
      ws.close(1008, "Missing sessionId");
      return;
    }

    const sessionId = parseInt(sessionIdStr);
    const userId = 0; // TODO: extract from auth token

    // Create per-session pipeline
    const pipeline = new SessionPipeline(
      { sessionId, userId },
      this,
    );

    const session: WsSession = {
      sessionId,
      userId,
      ws,
      pipeline,
      connectedAt: new Date(),
      lastPing: new Date(),
    };

    this.sessions.set(sessionIdStr, session);
    console.log(`[ws] Client connected: session ${sessionId}`);

    // Start ASR pipeline
    try {
      await pipeline.start();
    } catch (err) {
      console.error(`[ws] Failed to start pipeline for session ${sessionId}:`, err);
      ws.send(JSON.stringify(createErrorMessage("PIPELINE_ERROR", "Failed to start session pipeline")));
      ws.close(1011, "Pipeline start failed");
      this.sessions.delete(sessionIdStr);
      return;
    }

    ws.on("message", (data) => {
      this.handleMessage(sessionIdStr, data);
    });

    ws.on("close", () => {
      this.handleDisconnect(sessionIdStr);
    });

    ws.on("error", (err) => {
      console.error(`[ws] Error on session ${sessionId}:`, err);
    });

    // Send welcome message
    ws.send(
      JSON.stringify({
        type: "connected",
        sessionId: sessionIdStr,
        timestamp: Date.now(),
      }),
    );
  }

  private handleMessage(sessionId: string, data: any): void {
    const session = this.sessions.get(sessionId);
    if (!session) return;

    session.lastPing = new Date();

    try {
      const message = JSON.parse(data.toString());
      this.routeMessage(session, message);
    } catch (err) {
      console.error(`[ws] Invalid message from session ${sessionId}:`, err);
    }
  }

  private routeMessage(session: WsSession, message: any): void {
    switch (message.type) {
      case "ping":
        session.ws.send(JSON.stringify({ type: "pong", timestamp: Date.now() }));
        break;

      case "audio_chunk":
        // Route audio to ASR bridge
        if (message.data) {
          session.pipeline.onAudio(message.data);
        }
        break;

      case "barge_in":
        // Interrupt TTS playback — pass reason through from client
        const bargeReason: "user_speaking" | "manual_stop" = message.reason ?? "user_speaking";
        const strategy = session.pipeline.onBargeIn(bargeReason);
        console.log(`[ws] Barge-in handled: ${strategy} (${bargeReason}) for session ${session.sessionId}`);
        break;

      default:
        console.log(`[ws] Unknown message type: ${message.type}`);
    }
  }

  private async handleDisconnect(sessionId: string): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (session) {
      console.log(`[ws] Client disconnected: session ${session.sessionId}`);
      try {
        await session.pipeline.destroy();
      } catch (err) {
        console.error(`[ws] Pipeline cleanup error for session ${session.sessionId}:`, err);
      }
      this.sessions.delete(sessionId);
    }
  }

  private checkHeartbeats(): void {
    const now = new Date();
    const timeout = 60000; // 60 seconds

    for (const [sessionId, session] of this.sessions.entries()) {
      if (now.getTime() - session.lastPing.getTime() > timeout) {
        console.log(`[ws] Heartbeat timeout for session ${session.sessionId}, closing`);
        session.ws.close(1001, "Heartbeat timeout");
        this.handleDisconnect(sessionId);
      }
    }
  }

  /**
   * Send message to specific session
   */
  sendToSession(sessionId: number, message: any): void {
    const session = this.sessions.get(sessionId.toString());
    if (session && session.ws.readyState === WebSocket.OPEN) {
      session.ws.send(JSON.stringify(message));
    }
  }

  /**
   * Broadcast to all connected sessions
   */
  broadcast(message: any): void {
    const data = JSON.stringify(message);
    for (const session of this.sessions.values()) {
      if (session.ws.readyState === WebSocket.OPEN) {
        session.ws.send(data);
      }
    }
  }

  /**
   * Get active session count
   */
  getSessionCount(): number {
    return this.sessions.size;
  }

  /**
   * Get pipeline for a session (useful for external handlers)
   */
  getPipeline(sessionId: number): SessionPipeline | null {
    const session = this.sessions.get(sessionId.toString());
    return session?.pipeline ?? null;
  }

  /**
   * Shutdown WebSocket server
   */
  async shutdown(): Promise<void> {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
    }

    // Destroy all session pipelines
    for (const [sessionId, session] of this.sessions.entries()) {
      try {
        await session.pipeline.destroy();
      } catch (err) {
        console.error(`[ws] Pipeline cleanup error during shutdown for session ${session.sessionId}:`, err);
      }
    }
    this.sessions.clear();

    if (this.wss) {
      this.wss.close();
    }
    console.log("[ws] WebSocket server shut down");
  }
}

export const wsManager = new WebSocketManager();
