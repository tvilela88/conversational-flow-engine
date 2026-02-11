/**
 * Redis State Manager
 *
 * Simplified Redis-only state manager for conversation state persistence.
 * Stores conversation state with configurable TTL and provides
 * atomic state transitions.
 */

import type { Redis } from 'ioredis';
import type {
  ConversationState,
  TransitionType,
  PhaseTransitionLog,
} from './types.js';
import { ConversationStatus } from './types.js';
import type { Logger } from './logger.js';
import { consoleLogger } from './logger.js';

export interface StateManagerOptions<TPhase extends number | string> {
  redis: Redis;
  keyPrefix?: string;
  ttlSeconds?: number;
  initialPhase: TPhase;
  logger?: Logger;
}

/**
 * Redis-only conversation state manager
 */
export class ConversationStateManager<
  TPhase extends number | string = number,
  TData extends Record<string, any> = Record<string, any>
> {
  private redis: Redis;
  private keyPrefix: string;
  private ttlSeconds: number;
  private initialPhase: TPhase;
  private logger: Logger;

  constructor(options: StateManagerOptions<TPhase>) {
    this.redis = options.redis;
    this.keyPrefix = options.keyPrefix || 'conversation';
    this.ttlSeconds = options.ttlSeconds || 7200; // 2 hours default
    this.initialPhase = options.initialPhase;
    this.logger = options.logger || consoleLogger;
  }

  private stateKey(sessionId: string): string {
    return `${this.keyPrefix}:state:${sessionId}`;
  }

  private transitionsKey(conversationId: string): string {
    return `${this.keyPrefix}:transitions:${conversationId}`;
  }

  /**
   * Create a new conversation
   */
  async createConversation(
    sessionId: string,
    metadata?: Record<string, any>
  ): Promise<ConversationState<TPhase, TData>> {
    const now = new Date();
    const conversationId = `conv_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    const state: ConversationState<TPhase, TData> = {
      conversationId,
      sessionId,
      currentPhase: this.initialPhase,
      phaseData: {},
      collectedData: {} as TData,
      startedAt: now,
      lastActivityAt: now,
      phaseStartedAt: now,
      status: ConversationStatus.ACTIVE,
      metadata,
    };

    await this.saveState(sessionId, state);

    this.logger.info({
      conversationId,
      sessionId,
    }, 'Conversation created');

    return state;
  }

  /**
   * Get conversation state
   */
  async getState(sessionId: string): Promise<ConversationState<TPhase, TData> | null> {
    const raw = await this.redis.get(this.stateKey(sessionId));
    if (!raw) return null;

    const state = JSON.parse(raw);
    // Restore Date objects
    state.startedAt = new Date(state.startedAt);
    state.lastActivityAt = new Date(state.lastActivityAt);
    state.phaseStartedAt = new Date(state.phaseStartedAt);
    if (state.completedAt) state.completedAt = new Date(state.completedAt);
    if (state.abandonedAt) state.abandonedAt = new Date(state.abandonedAt);

    return state;
  }

  /**
   * Update conversation state (partial)
   */
  async updateState(
    sessionId: string,
    update: Partial<ConversationState<TPhase, TData>>
  ): Promise<ConversationState<TPhase, TData>> {
    const state = await this.getState(sessionId);
    if (!state) {
      throw new Error(`Conversation not found: ${sessionId}`);
    }

    const updatedState: ConversationState<TPhase, TData> = {
      ...state,
      ...update,
      lastActivityAt: new Date(),
      // Deep merge collectedData
      collectedData: {
        ...state.collectedData,
        ...(update.collectedData || {}),
      } as TData,
      // Deep merge phaseData
      phaseData: {
        ...state.phaseData,
        ...(update.phaseData || {}),
      },
    };

    await this.saveState(sessionId, updatedState);
    return updatedState;
  }

  /**
   * Transition to a new phase
   */
  async transitionPhase(
    sessionId: string,
    toPhase: TPhase,
    transitionType: TransitionType,
    userMessage?: string,
    botResponse?: string,
    collectedFields?: Record<string, any>,
    buttonClicked?: string
  ): Promise<ConversationState<TPhase, TData>> {
    const state = await this.getState(sessionId);
    if (!state) {
      throw new Error(`Conversation not found: ${sessionId}`);
    }

    const fromPhase = state.currentPhase;
    const now = new Date();

    // Calculate phase duration
    const durationSeconds = Math.round(
      (now.getTime() - state.phaseStartedAt.getTime()) / 1000
    );

    // Log transition
    const transitionLog: PhaseTransitionLog<TPhase> = {
      id: `tr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      conversationId: state.conversationId,
      fromPhase,
      toPhase,
      transitionType,
      userMessage,
      botResponse,
      collectedFields,
      buttonClicked,
      durationSeconds,
      transitionedAt: now,
    };

    // Save transition log
    await this.redis.rpush(
      this.transitionsKey(state.conversationId),
      JSON.stringify(transitionLog)
    );
    await this.redis.expire(
      this.transitionsKey(state.conversationId),
      this.ttlSeconds
    );

    // Update state
    const updatedState = await this.updateState(sessionId, {
      currentPhase: toPhase,
      phaseData: {}, // Reset phase-level temporary data
      phaseStartedAt: now,
    } as Partial<ConversationState<TPhase, TData>>);

    this.logger.info({
      conversationId: state.conversationId,
      fromPhase,
      toPhase,
      transitionType,
      durationSeconds,
    }, 'Phase transition completed');

    return updatedState;
  }

  /**
   * Complete a conversation
   */
  async completeConversation(sessionId: string): Promise<ConversationState<TPhase, TData>> {
    return this.updateState(sessionId, {
      status: ConversationStatus.COMPLETED,
      completedAt: new Date(),
    } as Partial<ConversationState<TPhase, TData>>);
  }

  /**
   * Abandon a conversation
   */
  async abandonConversation(
    sessionId: string,
    reason?: string
  ): Promise<ConversationState<TPhase, TData>> {
    const update: any = {
      status: ConversationStatus.ABANDONED,
      abandonedAt: new Date(),
    };

    if (reason) {
      update.metadata = { abandonReason: reason };
    }

    return this.updateState(sessionId, update);
  }

  /**
   * Update collected data (convenience method)
   */
  async updateCollectedData(
    sessionId: string,
    data: Partial<TData>
  ): Promise<ConversationState<TPhase, TData>> {
    const state = await this.getState(sessionId);
    if (!state) {
      throw new Error(`Conversation not found: ${sessionId}`);
    }

    return this.updateState(sessionId, {
      collectedData: {
        ...state.collectedData,
        ...data,
      },
    } as Partial<ConversationState<TPhase, TData>>);
  }

  /**
   * Get phase transition history
   */
  async getPhaseTransitions(conversationId: string): Promise<PhaseTransitionLog<TPhase>[]> {
    const raw = await this.redis.lrange(this.transitionsKey(conversationId), 0, -1);
    return raw.map(entry => JSON.parse(entry));
  }

  /**
   * Delete conversation state
   */
  async deleteConversation(sessionId: string): Promise<void> {
    const state = await this.getState(sessionId);
    await this.redis.del(this.stateKey(sessionId));
    if (state) {
      await this.redis.del(this.transitionsKey(state.conversationId));
    }
  }

  private async saveState(
    sessionId: string,
    state: ConversationState<TPhase, TData>
  ): Promise<void> {
    await this.redis.set(
      this.stateKey(sessionId),
      JSON.stringify(state),
      'EX',
      this.ttlSeconds
    );
  }
}
