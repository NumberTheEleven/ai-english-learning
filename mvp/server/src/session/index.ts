/**
 * Session Module — barrel export
 */

export { initSession, type SessionInitConfig, type SessionInitResult } from "./session-init.js";
export { evaluateSessionPhase, getSessionPhase, isTeachingPhase, isSessionEnded, type SessionPhase, type PhaseContext } from "./phase-machine.js";
export { evaluateWrapup, type WrapupContext, type WrapupDecision } from "./wrapup-triggers.js";
export { recoverSession, type RecoveryResult } from "./recovery.js";
export { generateSessionReport, type SessionReport } from "./session-report.js";
export { updateLearnerProfile, type ProfileUpdateInput } from "./profile-update.js";
