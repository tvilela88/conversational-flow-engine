/**
 * Conversational Flow Engine
 *
 * Type-safe, phase-based conversational state machine with lifecycle hooks
 * and Redis persistence.
 */

// Core orchestrator
export {
  ConversationOrchestrator,
  type ConversationOrchestratorOptions,
} from './orchestrator.js';

// State manager
export {
  ConversationStateManager,
  type StateManagerOptions,
} from './state-manager.js';

// Base handler
export {
  BasePhaseHandler,
  type BasePhaseHandlerOptions,
  createValidationResult,
  mergeValidationResults,
} from './base-handler.js';

// Handler registry
export { PhaseHandlerRegistry } from './handler-registry.js';

// Logger
export { consoleLogger, type Logger } from './logger.js';

// Types
export {
  TransitionType,
  ConversationStatus,
  type ConversationState,
  type ValidationResult,
  type PhaseResponse,
  type PhaseButton,
  type PhaseHandler,
  type PhaseConfig,
  type PhaseTransitionLog,
  type MessageInput,
  type ActionInput,
  type OrchestratorResponse,
} from './types.js';
