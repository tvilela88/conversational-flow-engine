/**
 * Base Phase Handler
 *
 * Abstract base class for phase handlers.
 * Provides common functionality for validation, transitions, and response generation.
 */

import type {
  ConversationState,
  PhaseHandler,
  PhaseResponse,
  PhaseButton,
  PhaseConfig,
  ValidationResult,
} from './types.js';
import type { Logger } from './logger.js';
import { consoleLogger } from './logger.js';

/**
 * Options for constructing a BasePhaseHandler
 */
export interface BasePhaseHandlerOptions<TPhase extends number | string> {
  config: PhaseConfig<TPhase>;
  validTransitions: TPhase[];
  totalPhases?: number;
  logger?: Logger;
}

/**
 * Abstract base class for phase handlers
 */
export abstract class BasePhaseHandler<
  TPhase extends number | string = number,
  TData extends Record<string, any> = Record<string, any>
> implements PhaseHandler<TPhase, TData> {
  public readonly phase: TPhase;
  public readonly name: string;
  public readonly description: string;

  protected readonly phaseConfig: PhaseConfig<TPhase>;
  protected readonly validTransitions: TPhase[];
  protected readonly totalPhases: number;
  protected readonly logger: Logger;

  constructor(options: BasePhaseHandlerOptions<TPhase>) {
    this.phaseConfig = options.config;
    this.phase = options.config.phase;
    this.name = options.config.name;
    this.description = options.config.description;
    this.validTransitions = options.validTransitions;
    this.totalPhases = options.totalPhases ?? 1;
    this.logger = options.logger || consoleLogger;
  }

  /**
   * Called when entering this phase — override in subclass
   */
  abstract onEnter(state: ConversationState<TPhase, TData>): Promise<PhaseResponse<TPhase>>;

  /**
   * Called when user sends a message — override in subclass
   */
  abstract onMessage(state: ConversationState<TPhase, TData>, message: string): Promise<PhaseResponse<TPhase>>;

  /**
   * Called when user clicks a button or triggers an action — override in subclass
   */
  abstract onAction(state: ConversationState<TPhase, TData>, action: string, data?: any): Promise<PhaseResponse<TPhase>>;

  /**
   * Called when exiting this phase
   */
  async onExit(state: ConversationState<TPhase, TData>): Promise<void> {
    this.logger.debug({
      conversationId: state.conversationId,
      phase: this.phase,
    }, 'Exiting phase');
  }

  /**
   * Validate collected data for this phase
   */
  validateData(state: ConversationState<TPhase, TData>): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];
    const missingFields: string[] = [];

    if (this.phaseConfig.requiredFields && this.phaseConfig.requiredFields.length > 0) {
      for (const field of this.phaseConfig.requiredFields) {
        if (!this.hasCollectedField(state, field)) {
          missingFields.push(field);
          errors.push(`Required field missing: ${field}`);
        }
      }
    }

    const customValidation = this.customValidation(state);
    if (customValidation.errors) {
      errors.push(...customValidation.errors);
    }
    if (customValidation.warnings) {
      warnings.push(...customValidation.warnings);
    }
    if (customValidation.missingFields) {
      missingFields.push(...customValidation.missingFields);
    }

    return {
      valid: errors.length === 0 && missingFields.length === 0,
      errors: errors.length > 0 ? errors : undefined,
      warnings: warnings.length > 0 ? warnings : undefined,
      missingFields: missingFields.length > 0 ? missingFields : undefined
    };
  }

  /**
   * Override for custom validation logic
   */
  protected customValidation(_state: ConversationState<TPhase, TData>): ValidationResult {
    return { valid: true };
  }

  /**
   * Check if transition to next phase is allowed
   */
  canTransitionTo(nextPhase: TPhase, state: ConversationState<TPhase, TData>): boolean {
    if (!this.validTransitions.includes(nextPhase)) {
      this.logger.warn({
        conversationId: state.conversationId,
        fromPhase: this.phase,
        toPhase: nextPhase
      }, 'Invalid phase transition attempted');
      return false;
    }

    const validation = this.validateData(state);
    if (!validation.valid && nextPhase > this.phase) {
      this.logger.warn({
        conversationId: state.conversationId,
        fromPhase: this.phase,
        toPhase: nextPhase,
        errors: validation.errors
      }, 'Cannot transition: validation failed');
      return false;
    }

    return true;
  }

  /**
   * Helper: Create a standard response
   */
  protected createResponse(
    message: string,
    options: {
      buttons?: PhaseButton[];
      nextPhase?: TPhase;
      stateUpdate?: Record<string, any>;
      showProgress?: boolean;
      metadata?: Record<string, any>;
      skipMessage?: boolean;
    } = {}
  ): PhaseResponse<TPhase> {
    return {
      message,
      buttons: options.buttons,
      nextPhase: options.nextPhase,
      stateUpdate: options.stateUpdate,
      showProgress: options.showProgress ?? true,
      metadata: options.metadata,
      skipMessage: options.skipMessage
    };
  }

  /**
   * Helper: Create a button
   */
  protected createButton(
    id: string,
    label: string,
    action: string,
    options: {
      style?: 'primary' | 'secondary' | 'success' | 'warning' | 'danger';
      icon?: string;
      disabled?: boolean;
    } = {}
  ): PhaseButton {
    return {
      id,
      label,
      action,
      style: options.style ?? 'primary',
      icon: options.icon,
      disabled: options.disabled ?? false
    };
  }

  /**
   * Helper: Check if field is collected
   */
  protected hasCollectedField(state: ConversationState<TPhase, TData>, field: string): boolean {
    return state.collectedData && (state.collectedData as any)[field] !== undefined;
  }

  /**
   * Helper: Get collected field value
   */
  protected getCollectedField(state: ConversationState<TPhase, TData>, field: string): any {
    if (state.collectedData && (state.collectedData as any)[field] !== undefined) {
      return (state.collectedData as any)[field];
    }
    return undefined;
  }

  /**
   * Helper: Update collected data
   */
  protected updateCollectedData(
    state: ConversationState<TPhase, TData>,
    fields: Record<string, any>
  ): Record<string, any> {
    return {
      collectedData: {
        ...state.collectedData,
        ...fields
      }
    };
  }

  /**
   * Helper: Update phase data (temporary data for current phase)
   */
  protected updatePhaseData(
    state: ConversationState<TPhase, TData>,
    phaseDataUpdate: Record<string, any>
  ): Record<string, any> {
    return {
      phaseData: {
        ...state.phaseData,
        ...phaseDataUpdate
      }
    };
  }

  /**
   * Helper: Check if phase data is complete
   */
  protected isPhaseComplete(state: ConversationState<TPhase, TData>): boolean {
    return this.validateData(state).valid;
  }

  /**
   * Helper: Log phase activity
   */
  protected logActivity(
    state: ConversationState<TPhase, TData>,
    activity: string,
    metadata?: Record<string, any>
  ): void {
    this.logger.info({
      conversationId: state.conversationId,
      sessionId: state.sessionId,
      phase: this.phase,
      activity,
      ...metadata
    }, 'Phase activity');
  }

  /**
   * Helper: Format error message for user
   */
  protected formatErrorMessage(errors: string[]): string {
    if (errors.length === 1) {
      return errors[0];
    }
    return `Multiple issues found:\n${errors.map(e => `- ${e}`).join('\n')}`;
  }

  /**
   * Helper: Format validation result for user
   */
  protected formatValidationMessage(validation: ValidationResult): string {
    const messages: string[] = [];

    if (validation.missingFields && validation.missingFields.length > 0) {
      messages.push('Missing information:');
      messages.push(...validation.missingFields.map(f => `- ${f}`));
    }

    if (validation.warnings && validation.warnings.length > 0) {
      messages.push('\nWarnings:');
      messages.push(...validation.warnings.map(w => `- ${w}`));
    }

    if (validation.errors && validation.errors.length > 0) {
      messages.push('\nErrors:');
      messages.push(...validation.errors.map(e => `- ${e}`));
    }

    return messages.join('\n');
  }

  /**
   * Helper: Create progress indicator text
   */
  protected createProgressText(currentPhase: TPhase): string {
    if (typeof currentPhase === 'number') {
      const progress = Math.round((currentPhase / this.totalPhases) * 100);
      return `Progress: ${progress}% (Phase ${currentPhase}/${this.totalPhases})`;
    }
    return `Current phase: ${currentPhase}`;
  }

  /**
   * Helper: Determine if auto-transition should occur
   */
  protected shouldAutoTransition(): boolean {
    return this.phaseConfig.autoTransition;
  }
}

/**
 * Helper function to create a validation result
 */
export function createValidationResult(
  valid: boolean,
  errors?: string[],
  warnings?: string[],
  missingFields?: string[]
): ValidationResult {
  return {
    valid,
    errors: errors && errors.length > 0 ? errors : undefined,
    warnings: warnings && warnings.length > 0 ? warnings : undefined,
    missingFields: missingFields && missingFields.length > 0 ? missingFields : undefined
  };
}

/**
 * Helper function to merge validation results
 */
export function mergeValidationResults(
  ...results: ValidationResult[]
): ValidationResult {
  const allErrors: string[] = [];
  const allWarnings: string[] = [];
  const allMissingFields: string[] = [];

  for (const result of results) {
    if (result.errors) allErrors.push(...result.errors);
    if (result.warnings) allWarnings.push(...result.warnings);
    if (result.missingFields) allMissingFields.push(...result.missingFields);
  }

  return createValidationResult(
    results.every(r => r.valid),
    allErrors,
    allWarnings,
    allMissingFields
  );
}
