/**
 * Conversational Flow Engine Types
 *
 * Generic, type-safe types for phase-based conversational state machines.
 * All types are parameterized with TPhase (phase enum) and TData (custom state data).
 */

/**
 * Phase transition types
 */
export enum TransitionType {
  FORWARD = 'forward',
  BACKWARD = 'backward',
  SKIP = 'skip',
  JUMP = 'jump'
}

/**
 * Conversation status
 */
export enum ConversationStatus {
  ACTIVE = 'active',
  COMPLETED = 'completed',
  ABANDONED = 'abandoned'
}

/**
 * Conversation state — generic across any domain
 */
export interface ConversationState<TPhase extends number | string, TData extends Record<string, any> = Record<string, any>> {
  conversationId: string;
  sessionId: string;

  currentPhase: TPhase;
  phaseData: Record<string, any>;
  collectedData: TData;

  startedAt: Date;
  lastActivityAt: Date;
  completedAt?: Date;
  abandonedAt?: Date;
  phaseStartedAt: Date;

  status: ConversationStatus;

  metadata?: Record<string, any>;
}

/**
 * Validation result
 */
export interface ValidationResult {
  valid: boolean;
  errors?: string[];
  warnings?: string[];
  missingFields?: string[];
}

/**
 * Phase response — what a handler returns after processing
 */
export interface PhaseResponse<TPhase extends number | string = number> {
  message: string;
  buttons?: PhaseButton[];
  nextPhase?: TPhase;
  stateUpdate?: Record<string, any>;
  showProgress?: boolean;
  metadata?: Record<string, any>;
  skipMessage?: boolean;
}

/**
 * Phase button — interactive action element
 */
export interface PhaseButton {
  id: string;
  label: string;
  action: string;
  style?: 'primary' | 'secondary' | 'success' | 'warning' | 'danger';
  icon?: string;
  disabled?: boolean;
}

/**
 * Phase handler interface — implement one per phase
 */
export interface PhaseHandler<TPhase extends number | string = number, TData extends Record<string, any> = Record<string, any>> {
  phase: TPhase;
  name: string;
  description: string;

  onEnter(state: ConversationState<TPhase, TData>): Promise<PhaseResponse<TPhase>>;
  onMessage(state: ConversationState<TPhase, TData>, message: string): Promise<PhaseResponse<TPhase>>;
  onAction(state: ConversationState<TPhase, TData>, action: string, data?: any): Promise<PhaseResponse<TPhase>>;
  onExit(state: ConversationState<TPhase, TData>): Promise<void>;

  validateData(state: ConversationState<TPhase, TData>): ValidationResult;
  canTransitionTo(nextPhase: TPhase, state: ConversationState<TPhase, TData>): boolean;
}

/**
 * Phase configuration
 */
export interface PhaseConfig<TPhase extends number | string = number> {
  phase: TPhase;
  name: string;
  description: string;
  required: boolean;
  canSkip: boolean;
  canGoBack: boolean;
  autoTransition: boolean;
  maxDurationMinutes?: number;
  requiredFields?: string[];
  optionalFields?: string[];
}

/**
 * Phase transition log entry
 */
export interface PhaseTransitionLog<TPhase extends number | string = number> {
  id: string;
  conversationId: string;

  fromPhase: TPhase;
  toPhase: TPhase;
  transitionType: TransitionType;

  userMessage?: string;
  botResponse?: string;
  collectedFields?: Record<string, any>;
  buttonClicked?: string;

  durationSeconds?: number;
  transitionedAt: Date;

  metadata?: Record<string, any>;
}

/**
 * Message input for the orchestrator
 */
export interface MessageInput {
  sessionId: string;
  message: string;
  metadata?: Record<string, any>;
}

/**
 * Action input for the orchestrator
 */
export interface ActionInput {
  sessionId: string;
  action: string;
  data?: any;
  metadata?: Record<string, any>;
}

/**
 * Orchestrator response
 */
export interface OrchestratorResponse<TPhase extends number | string = number, TData extends Record<string, any> = Record<string, any>> {
  state: ConversationState<TPhase, TData>;
  response: PhaseResponse<TPhase>;
  transitioned: boolean;
  newPhase?: TPhase;
}
