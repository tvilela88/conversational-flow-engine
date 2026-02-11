/**
 * Phase Handler Registry
 *
 * Central registry for all phase handlers.
 * Manages lifecycle of phase handlers and routing.
 */

import type { PhaseHandler } from './types.js';
import type { Logger } from './logger.js';
import { consoleLogger } from './logger.js';

/**
 * Registry for phase handlers
 */
export class PhaseHandlerRegistry<TPhase extends number | string = number, TData extends Record<string, any> = Record<string, any>> {
  private handlers: Map<TPhase, PhaseHandler<TPhase, TData>>;
  private logger: Logger;

  constructor(logger?: Logger) {
    this.handlers = new Map();
    this.logger = logger || consoleLogger;
  }

  /**
   * Register a phase handler
   */
  register(handler: PhaseHandler<TPhase, TData>): void {
    if (this.handlers.has(handler.phase)) {
      this.logger.warn({
        phase: handler.phase,
        name: handler.name
      }, 'Phase handler already registered, overwriting');
    }

    this.handlers.set(handler.phase, handler);
    this.logger.debug({
      phase: handler.phase,
      name: handler.name
    }, 'Phase handler registered');
  }

  /**
   * Get handler for a specific phase
   */
  getHandler(phase: TPhase): PhaseHandler<TPhase, TData> | undefined {
    return this.handlers.get(phase);
  }

  /**
   * Get handler or throw error
   */
  getHandlerOrThrow(phase: TPhase): PhaseHandler<TPhase, TData> {
    const handler = this.handlers.get(phase);
    if (!handler) {
      throw new Error(`No handler registered for phase: ${phase}`);
    }
    return handler;
  }

  /**
   * Check if handler exists for phase
   */
  hasHandler(phase: TPhase): boolean {
    return this.handlers.has(phase);
  }

  /**
   * Get all registered phases
   */
  getRegisteredPhases(): TPhase[] {
    return Array.from(this.handlers.keys());
  }

  /**
   * Get all registered handlers
   */
  getAllHandlers(): PhaseHandler<TPhase, TData>[] {
    return Array.from(this.handlers.values());
  }

  /**
   * Unregister a handler
   */
  unregister(phase: TPhase): boolean {
    return this.handlers.delete(phase);
  }

  /**
   * Clear all handlers
   */
  clear(): void {
    this.handlers.clear();
  }

  /**
   * Get handler count
   */
  get size(): number {
    return this.handlers.size;
  }
}
