/**
 * Conversation Orchestrator
 *
 * Orchestrates the entire phase-based conversation flow:
 * - Manages state transitions between phases
 * - Routes messages and actions to the appropriate phase handler
 * - Handles auto-transitions and chained transitions
 * - Validates transitions before executing them
 */

import type { Redis } from 'ioredis';
import type {
  ConversationState,
  PhaseResponse,
  MessageInput,
  ActionInput,
  OrchestratorResponse,
} from './types.js';
import { TransitionType, ConversationStatus } from './types.js';
import { ConversationStateManager } from './state-manager.js';
import type { PhaseHandlerRegistry } from './handler-registry.js';
import type { Logger } from './logger.js';
import { consoleLogger } from './logger.js';

/**
 * Orchestrator options
 */
export interface ConversationOrchestratorOptions<TPhase extends number | string> {
  redis: Redis;
  handlerRegistry: PhaseHandlerRegistry<TPhase, any>;
  initialPhase: TPhase;
  validTransitions: Map<TPhase, TPhase[]>;
  keyPrefix?: string;
  ttlSeconds?: number;
  logger?: Logger;
}

/**
 * Phase-based conversation orchestrator
 */
export class ConversationOrchestrator<
  TPhase extends number | string = number,
  TData extends Record<string, any> = Record<string, any>
> {
  private stateManager: ConversationStateManager<TPhase, TData>;
  private handlerRegistry: PhaseHandlerRegistry<TPhase, TData>;
  private validTransitions: Map<TPhase, TPhase[]>;
  private initialPhase: TPhase;
  private logger: Logger;

  constructor(options: ConversationOrchestratorOptions<TPhase>) {
    this.stateManager = new ConversationStateManager<TPhase, TData>({
      redis: options.redis,
      keyPrefix: options.keyPrefix,
      ttlSeconds: options.ttlSeconds,
      initialPhase: options.initialPhase,
      logger: options.logger,
    });
    this.handlerRegistry = options.handlerRegistry;
    this.validTransitions = options.validTransitions;
    this.initialPhase = options.initialPhase;
    this.logger = options.logger || consoleLogger;
  }

  /**
   * Start a new conversation
   */
  async startConversation(
    sessionId: string,
    metadata?: Record<string, any>
  ): Promise<OrchestratorResponse<TPhase, TData>> {
    this.logger.info({
      sessionId,
    }, 'Starting new conversation');

    const state = await this.stateManager.createConversation(sessionId, metadata);

    const handler = this.handlerRegistry.getHandlerOrThrow(this.initialPhase);
    const response = await handler.onEnter(state);

    let updatedState = state;
    if (response.stateUpdate) {
      updatedState = await this.stateManager.updateState(
        sessionId,
        response.stateUpdate as Partial<ConversationState<TPhase, TData>>
      );
    }

    if (response.nextPhase) {
      return this.transitionToPhase(
        sessionId,
        response.nextPhase,
        TransitionType.FORWARD,
        undefined,
        response.message
      );
    }

    return {
      state: updatedState,
      response,
      transitioned: false
    };
  }

  /**
   * Handle user message
   */
  async handleMessage(input: MessageInput): Promise<OrchestratorResponse<TPhase, TData>> {
    const { sessionId, message } = input;

    const state = await this.stateManager.getState(sessionId);
    if (!state) {
      throw new Error(`Conversation not found: ${sessionId}`);
    }

    if (state.status !== ConversationStatus.ACTIVE) {
      throw new Error(`Conversation is not active: ${state.status}`);
    }

    this.logger.debug({
      conversationId: state.conversationId,
      sessionId,
      currentPhase: state.currentPhase,
      messageLength: message.length
    }, 'Handling message');

    const handler = this.handlerRegistry.getHandlerOrThrow(state.currentPhase);
    const response = await handler.onMessage(state, message);

    let updatedState = state;
    if (response.stateUpdate) {
      updatedState = await this.stateManager.updateState(
        sessionId,
        response.stateUpdate as Partial<ConversationState<TPhase, TData>>
      );
    }

    if (response.nextPhase) {
      return this.transitionToPhase(
        sessionId,
        response.nextPhase,
        TransitionType.FORWARD,
        message,
        response.message
      );
    }

    return {
      state: updatedState,
      response,
      transitioned: false
    };
  }

  /**
   * Handle user action (button click, etc.)
   */
  async handleAction(input: ActionInput): Promise<OrchestratorResponse<TPhase, TData>> {
    const { sessionId, action, data } = input;

    const state = await this.stateManager.getState(sessionId);
    if (!state) {
      throw new Error(`Conversation not found: ${sessionId}`);
    }

    if (state.status !== ConversationStatus.ACTIVE) {
      throw new Error(`Conversation is not active: ${state.status}`);
    }

    this.logger.debug({
      conversationId: state.conversationId,
      sessionId,
      currentPhase: state.currentPhase,
      action
    }, 'Handling action');

    const handler = this.handlerRegistry.getHandlerOrThrow(state.currentPhase);
    const response = await handler.onAction(state, action, data);

    let updatedState = state;
    if (response.stateUpdate) {
      updatedState = await this.stateManager.updateState(
        sessionId,
        response.stateUpdate as Partial<ConversationState<TPhase, TData>>
      );
    }

    if (response.nextPhase) {
      return this.transitionToPhase(
        sessionId,
        response.nextPhase,
        TransitionType.FORWARD,
        undefined,
        response.message,
        undefined,
        action
      );
    }

    return {
      state: updatedState,
      response,
      transitioned: false
    };
  }

  /**
   * Transition to a specific phase
   */
  async transitionToPhase(
    sessionId: string,
    toPhase: TPhase,
    transitionType: TransitionType,
    userMessage?: string,
    botResponse?: string,
    collectedFields?: Record<string, any>,
    buttonClicked?: string
  ): Promise<OrchestratorResponse<TPhase, TData>> {
    const state = await this.stateManager.getState(sessionId);
    if (!state) {
      throw new Error(`Conversation not found: ${sessionId}`);
    }

    const fromPhase = state.currentPhase;

    this.logger.info({
      conversationId: state.conversationId,
      sessionId,
      fromPhase,
      toPhase,
      transitionType
    }, 'Phase transition requested');

    // Validate transition
    if (!this.isValidTransition(fromPhase, toPhase)) {
      throw new Error(
        `Invalid transition from ${fromPhase} to ${toPhase}`
      );
    }

    // Exit current phase
    const currentHandler = this.handlerRegistry.getHandlerOrThrow(fromPhase);
    await currentHandler.onExit(state);

    // Execute transition
    const updatedState = await this.stateManager.transitionPhase(
      sessionId,
      toPhase,
      transitionType,
      userMessage,
      botResponse,
      collectedFields,
      buttonClicked
    );

    // Enter new phase
    const newHandler = this.handlerRegistry.getHandlerOrThrow(toPhase);
    const response = await newHandler.onEnter(updatedState);

    let finalState = updatedState;
    if (response.stateUpdate) {
      finalState = await this.stateManager.updateState(
        sessionId,
        response.stateUpdate as Partial<ConversationState<TPhase, TData>>
      );
    }

    // Chained auto-transition
    if (response.nextPhase && response.nextPhase !== toPhase) {
      this.logger.debug({
        conversationId: state.conversationId,
        currentPhase: toPhase,
        nextPhase: response.nextPhase
      }, 'Chained auto-transition detected');

      return this.transitionToPhase(
        sessionId,
        response.nextPhase,
        TransitionType.FORWARD,
        undefined,
        response.message
      );
    }

    return {
      state: finalState,
      response,
      transitioned: true,
      newPhase: toPhase
    };
  }

  /**
   * Get conversation state
   */
  async getState(sessionId: string): Promise<ConversationState<TPhase, TData> | null> {
    return this.stateManager.getState(sessionId);
  }

  /**
   * Complete conversation
   */
  async completeConversation(sessionId: string): Promise<ConversationState<TPhase, TData>> {
    this.logger.info({ sessionId }, 'Completing conversation');
    return this.stateManager.completeConversation(sessionId);
  }

  /**
   * Abandon conversation
   */
  async abandonConversation(
    sessionId: string,
    reason?: string
  ): Promise<ConversationState<TPhase, TData>> {
    this.logger.info({ sessionId, reason }, 'Abandoning conversation');
    return this.stateManager.abandonConversation(sessionId, reason);
  }

  /**
   * Update collected data
   */
  async updateCollectedData(
    sessionId: string,
    data: Partial<TData>
  ): Promise<ConversationState<TPhase, TData>> {
    return this.stateManager.updateCollectedData(sessionId, data);
  }

  /**
   * Get phase transition history
   */
  async getTransitionHistory(conversationId: string) {
    return this.stateManager.getPhaseTransitions(conversationId);
  }

  private isValidTransition(from: TPhase, to: TPhase): boolean {
    const validNext = this.validTransitions.get(from) || [];
    return validNext.includes(to);
  }
}
