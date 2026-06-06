import { AccessToken } from "livekit-server-sdk";

export interface TokenOptions {
  roomName: string;
  participantName: string;
  ttl?: string; // e.g. "1h", "30m"
}

export async function generateLiveKitToken(options: TokenOptions): Promise<string> {
  const apiKey = process.env.LIVEKIT_API_KEY;
  const apiSecret = process.env.LIVEKIT_API_SECRET;

  if (!apiKey || !apiSecret) {
    throw new Error("LIVEKIT_API_KEY and LIVEKIT_API_SECRET must be set");
  }

  const token = new AccessToken(apiKey, apiSecret, {
    identity: options.participantName,
    ttl: options.ttl ?? "1h",
  });

  token.addGrant({
    room: options.roomName,
    roomJoin: true,
    canPublish: true,
    canSubscribe: true,
  });

  return await token.toJwt();
}
