/**
 * Echo Handler
 * MVP: recommend headphones, track echo events for quality monitoring
 * Prod: would integrate WebRTC AEC
 */

export interface EchoDetectionConfig {
  enabled: boolean;
  thresholdMs: number; // If client audio arrives within X ms of TTS start, likely echo
}

export function getDefaultEchoConfig(): EchoDetectionConfig {
  return {
    enabled: true,
    thresholdMs: 500,
  };
}

export interface EchoEvent {
  timestamp: number;
  ttsPlaying: boolean;
  audioReceived: boolean;
  likelyEcho: boolean;
}

/**
 * Echo monitor — tracks potential echo events for quality reporting
 * In MVP, we just log and recommend headphones
 */
export class EchoMonitor {
  private events: EchoEvent[] = [];
  private ttsStartedAt: number | null = null;
  private config: EchoDetectionConfig;

  constructor(config?: EchoDetectionConfig) {
    this.config = config || getDefaultEchoConfig();
  }

  /** Called when TTS starts playing */
  onTTSStart(): void {
    this.ttsStartedAt = Date.now();
  }

  /** Called when TTS finishes playing */
  onTTSEnd(): void {
    this.ttsStartedAt = null;
  }

  /** Called when client audio is received — checks if it might be echo */
  onClientAudio(): EchoEvent {
    const now = Date.now();
    const ttsPlaying = this.ttsStartedAt !== null;
    const timeSinceTTS = this.ttsStartedAt ? now - this.ttsStartedAt : Infinity;
    const likelyEcho = ttsPlaying && timeSinceTTS < this.config.thresholdMs;

    const event: EchoEvent = {
      timestamp: now,
      ttsPlaying,
      audioReceived: true,
      likelyEcho,
    };

    this.events.push(event);

    // Keep only last 100 events
    if (this.events.length > 100) {
      this.events = this.events.slice(-100);
    }

    if (likelyEcho) {
      console.warn(`[echo-monitor] Potential echo detected at ${timeSinceTTS}ms after TTS start`);
    }

    return event;
  }

  /** Get echo statistics for session report */
  getStats(): { totalEvents: number; echoEvents: number; echoRate: number } {
    const echoEvents = this.events.filter((e) => e.likelyEcho).length;
    return {
      totalEvents: this.events.length,
      echoEvents,
      echoRate: this.events.length > 0 ? echoEvents / this.events.length : 0,
    };
  }

  /** Check if echo rate is concerning (should recommend headphones) */
  isEchoConcerning(): boolean {
    const stats = this.getStats();
    return stats.echoRate > 0.1 && stats.echoEvents > 5;
  }
}
