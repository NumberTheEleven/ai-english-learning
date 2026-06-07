/**
 * Agenda module — barrel re-exports
 *
 * Central access point for the teaching agenda subsystem:
 *   - redis-client   : Redis connection management
 *   - types          : TeachingAgenda interface and helpers
 *   - agenda-service : CRUD operations on agendas in Redis
 *   - phase-progression : automatic warmup → core → wrapup transitions
 *   - scenario-loader   : load scenario config from DB and create initial agenda
 */

// Redis connection
export { redis, connectRedis, disconnectRedis } from "./redis-client.js";

// Types & factories
export type {
  TeachingAgenda,
  TeachingPhase,
  ActiveFocus,
  UserSnapshot,
  AgendaDecisions,
  TeachingLedger,
} from "./types.js";
export { createDefaultAgenda } from "./types.js";

// Agenda service (singleton + class)
export { AgendaService, agendaService } from "./agenda-service.js";

// Phase progression
export type { SessionPhase, PhaseTransitionResult } from "./phase-progression.js";
export {
  normalizePhase,
  evaluatePhaseTransition,
  applyPhaseTransition,
} from "./phase-progression.js";

// Scenario loader
export type { ScenarioConfig } from "./scenario-loader.js";
export {
  loadScenario,
  loadScenarioById,
  createInitialAgenda,
} from "./scenario-loader.js";
