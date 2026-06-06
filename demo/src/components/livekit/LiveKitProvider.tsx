"use client";

import { createContext, useContext, useState, useCallback, type ReactNode } from "react";
import { useLiveKitRoom, type RoomConnectionStatus } from "@/hooks/useLiveKitRoom";

interface LiveKitContextValue {
  status: RoomConnectionStatus;
  errorMessage: string | null;
  isMuted: boolean;
  serverUrl: string;
  isConnected: boolean;
  connectToRoom: (roomName: string, participantName: string) => Promise<void>;
  toggleMute: () => void;
  disconnect: () => void;
}

const LiveKitContext = createContext<LiveKitContextValue | null>(null);

const LIVEKIT_SERVER_URL = process.env.NEXT_PUBLIC_LIVEKIT_URL ?? "wss://localhost:7880";

export function LiveKitProvider({ children }: { children: ReactNode }) {
  const [connectionOptions, setConnectionOptions] = useState<{
    token: string;
    serverUrl: string;
  } | null>(null);

  const room = useLiveKitRoom(connectionOptions);

  const connectToRoom = useCallback(
    async (roomName: string, participantName: string) => {
      const response = await fetch("/api/livekit/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomName, participantName }),
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error ?? "Failed to get token");
      }

      const { token } = await response.json();
      setConnectionOptions({ token, serverUrl: LIVEKIT_SERVER_URL });
    },
    []
  );

  const value: LiveKitContextValue = {
    status: room.status,
    errorMessage: room.errorMessage,
    isMuted: room.isMuted,
    serverUrl: LIVEKIT_SERVER_URL,
    isConnected: room.status === "connected",
    connectToRoom,
    toggleMute: room.toggleMute,
    disconnect: room.disconnect,
  };

  return (
    <LiveKitContext.Provider value={value}>{children}</LiveKitContext.Provider>
  );
}

export function useLiveKit(): LiveKitContextValue {
  const ctx = useContext(LiveKitContext);
  if (!ctx) {
    throw new Error("useLiveKit must be used within LiveKitProvider");
  }
  return ctx;
}
