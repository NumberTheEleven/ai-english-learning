"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  Room,
  RoomEvent,
  ConnectionState,
  type LocalAudioTrack,
  type RemoteAudioTrack,
  type RemoteTrack,
  type LocalTrackPublication,
  type RemoteTrackPublication,
  type LocalParticipant,
  type RemoteParticipant,
} from "livekit-client";
import { defaultRoomOptions } from "@/lib/livekit/room-config";

export type RoomConnectionStatus =
  | "disconnected"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "error";

function mapConnectionState(state: ConnectionState): RoomConnectionStatus {
  switch (state) {
    case ConnectionState.Disconnected:
      return "disconnected";
    case ConnectionState.Connecting:
      return "connecting";
    case ConnectionState.Connected:
      return "connected";
    case ConnectionState.Reconnecting:
      return "reconnecting";
    default:
      return "disconnected";
  }
}

interface UseLiveKitRoomOptions {
  serverUrl: string;
  token: string;
}

interface UseLiveKitRoomReturn {
  room: Room | null;
  status: RoomConnectionStatus;
  localAudioTrack: LocalAudioTrack | null;
  remoteAudioTrack: RemoteAudioTrack | null;
  errorMessage: string | null;
  isMuted: boolean;
  toggleMute: () => void;
  connect: () => Promise<void>;
  disconnect: () => void;
}

export function useLiveKitRoom(options: UseLiveKitRoomOptions | null): UseLiveKitRoomReturn {
  const { serverUrl, token } = options ?? {};

  const [room] = useState(() => new Room(defaultRoomOptions));
  const [status, setStatus] = useState<RoomConnectionStatus>("disconnected");
  const [localAudioTrack, setLocalAudioTrack] = useState<LocalAudioTrack | null>(null);
  const [remoteAudioTrack, setRemoteAudioTrack] = useState<RemoteAudioTrack | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(false);

  const audioElementRef = useRef<HTMLAudioElement | null>(null);

  // Ensure audio element exists for playback
  useEffect(() => {
    if (!audioElementRef.current) {
      audioElementRef.current = new Audio();
      audioElementRef.current.autoplay = true;
    }
    return () => {
      audioElementRef.current?.remove();
      audioElementRef.current = null;
    };
  }, []);

  // Track connection state changes
  useEffect(() => {
    const handleStateChange = (state: ConnectionState) => {
      const mapped = mapConnectionState(state);
      setStatus(mapped);
      if (mapped === "disconnected" || mapped === "error") {
        setErrorMessage(null);
      }
    };

    room.on(RoomEvent.ConnectionStateChanged, handleStateChange);
    return () => {
      room.off(RoomEvent.ConnectionStateChanged, handleStateChange);
    };
  }, [room]);

  // Track local audio track
  useEffect(() => {
    const handleLocalTrackPublished = (
      publication: LocalTrackPublication,
      _participant: LocalParticipant
    ) => {
      if (publication.track && publication.kind === "audio") {
        setLocalAudioTrack(publication.track as LocalAudioTrack);
      }
    };
    const handleLocalTrackRemoved = () => {
      setLocalAudioTrack(null);
    };

    room.on(RoomEvent.LocalTrackPublished, handleLocalTrackPublished);
    room.on(RoomEvent.LocalTrackUnpublished, handleLocalTrackRemoved);

    return () => {
      room.off(RoomEvent.LocalTrackPublished, handleLocalTrackPublished);
      room.off(RoomEvent.LocalTrackUnpublished, handleLocalTrackRemoved);
    };
  }, [room]);

  // Track remote audio track
  useEffect(() => {
    const handleTrackSubscribed = (
      track: RemoteTrack,
      _publication: RemoteTrackPublication,
      _participant: RemoteParticipant
    ) => {
      if (track.kind === "audio") {
        const audioTrack = track as RemoteAudioTrack;
        setRemoteAudioTrack(audioTrack);
        if (audioElementRef.current && audioTrack.mediaStreamTrack) {
          const stream = new MediaStream([audioTrack.mediaStreamTrack]);
          audioElementRef.current.srcObject = stream;
        }
      }
    };

    const handleTrackUnsubscribed = (
      track: RemoteTrack,
      _publication: RemoteTrackPublication,
      _participant: RemoteParticipant
    ) => {
      if (track.kind === "audio") {
        setRemoteAudioTrack(null);
        if (audioElementRef.current) {
          audioElementRef.current.srcObject = null;
        }
      }
    };

    room.on(RoomEvent.TrackSubscribed, handleTrackSubscribed);
    room.on(RoomEvent.TrackUnsubscribed, handleTrackUnsubscribed);
    return () => {
      room.off(RoomEvent.TrackSubscribed, handleTrackSubscribed);
      room.off(RoomEvent.TrackUnsubscribed, handleTrackUnsubscribed);
    };
  }, [room]);

  const connect = useCallback(async () => {
    if (!serverUrl || !token) {
      setErrorMessage("Missing server URL or token");
      setStatus("error");
      return;
    }

    try {
      setStatus("connecting");
      setErrorMessage(null);
      await room.connect(serverUrl, token);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to connect";
      setErrorMessage(message);
      setStatus("error");
    }
  }, [room, serverUrl, token]);

  const disconnect = useCallback(() => {
    room.disconnect();
  }, [room]);

  const toggleMute = useCallback(() => {
    if (localAudioTrack) {
      if (isMuted) {
        localAudioTrack.unmute();
      } else {
        localAudioTrack.mute();
      }
      setIsMuted(!isMuted);
    }
  }, [localAudioTrack, isMuted]);

  // Auto-connect when token is available
  useEffect(() => {
    if (token && serverUrl && status === "disconnected") {
      connect();
    }
  }, [token, serverUrl]); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    room,
    status,
    localAudioTrack,
    remoteAudioTrack,
    errorMessage,
    isMuted,
    toggleMute,
    connect,
    disconnect,
  };
}
