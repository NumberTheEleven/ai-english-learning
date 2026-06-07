import { redis } from "./redis-client.js";
import { TeachingAgenda, createDefaultAgenda } from "./types.js";
import { CefrLevel } from "@mvp/shared";

const AGENDA_KEY_PREFIX = "agenda:session:";
const AGENDA_TTL = 3600; // 1 hour

/**
 * Teaching Agenda Service
 * Manages per-session teaching agenda in Redis
 */

export class AgendaService {
  /**
   * Initialize agenda for a new session
   */
  async createAgenda(
    sessionId: number,
    scenarioId: number,
    cefrLevel: CefrLevel
  ): Promise<TeachingAgenda> {
    const agenda = createDefaultAgenda(sessionId, scenarioId, cefrLevel);
    const key = `${AGENDA_KEY_PREFIX}${sessionId}`;

    await redis.setex(key, AGENDA_TTL, JSON.stringify(agenda));
    console.log(`[agenda] Created for session ${sessionId}`);

    return agenda;
  }

  /**
   * Get current agenda for session
   */
  async getAgenda(sessionId: number): Promise<TeachingAgenda | null> {
    const key = `${AGENDA_KEY_PREFIX}${sessionId}`;
    const data = await redis.get(key);

    if (!data) {
      return null;
    }

    return JSON.parse(data) as TeachingAgenda;
  }

  /**
   * Update agenda (full replace)
   */
  async updateAgenda(sessionId: number, agenda: TeachingAgenda): Promise<void> {
    const key = `${AGENDA_KEY_PREFIX}${sessionId}`;
    agenda.updatedAt = Date.now();

    await redis.setex(key, AGENDA_TTL, JSON.stringify(agenda));
  }

  /**
   * Partial update: merge changes into existing agenda
   */
  async patchAgenda(
    sessionId: number,
    patch: Partial<TeachingAgenda>
  ): Promise<TeachingAgenda | null> {
    const current = await this.getAgenda(sessionId);
    if (!current) {
      return null;
    }

    const updated = {
      ...current,
      ...patch,
      updatedAt: Date.now(),
    };

    await this.updateAgenda(sessionId, updated);
    return updated;
  }

  /**
   * Increment round counter and update progress
   */
  async incrementRound(sessionId: number): Promise<TeachingAgenda | null> {
    const current = await this.getAgenda(sessionId);
    if (!current) {
      return null;
    }

    current.totalRounds += 1;
    current.roundsInCurrentPhase += 1;
    current.updatedAt = Date.now();

    await this.updateAgenda(sessionId, current);
    return current;
  }

  /**
   * Delete agenda (session ended)
   */
  async deleteAgenda(sessionId: number): Promise<void> {
    const key = `${AGENDA_KEY_PREFIX}${sessionId}`;
    await redis.del(key);
    console.log(`[agenda] Deleted for session ${sessionId}`);
  }

  /**
   * Check if agenda exists
   */
  async exists(sessionId: number): Promise<boolean> {
    const key = `${AGENDA_KEY_PREFIX}${sessionId}`;
    const exists = await redis.exists(key);
    return exists === 1;
  }
}

export const agendaService = new AgendaService();
