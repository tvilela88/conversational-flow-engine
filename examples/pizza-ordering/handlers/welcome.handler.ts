/**
 * Welcome Phase Handler
 *
 * Greets the customer and kicks off the ordering flow.
 */

import {
  BasePhaseHandler,
  type ConversationState,
  type PhaseResponse,
} from '../../../src/index.js';
import { PizzaPhase, PIZZA_PHASE_CONFIG, PIZZA_TRANSITIONS, type PizzaOrderData } from '../phases.js';

export class WelcomeHandler extends BasePhaseHandler<PizzaPhase, PizzaOrderData> {
  constructor() {
    super({
      config: PIZZA_PHASE_CONFIG[PizzaPhase.WELCOME],
      validTransitions: PIZZA_TRANSITIONS.get(PizzaPhase.WELCOME) || [],
      totalPhases: 5,
    });
  }

  async onEnter(_state: ConversationState<PizzaPhase, PizzaOrderData>): Promise<PhaseResponse<PizzaPhase>> {
    return this.createResponse(
      'Welcome to Pizza Palace! Ready to build your perfect pizza?',
      {
        buttons: [
          this.createButton('start', 'Start Order', 'start_order', { style: 'primary' }),
        ],
      }
    );
  }

  async onMessage(
    _state: ConversationState<PizzaPhase, PizzaOrderData>,
    _message: string
  ): Promise<PhaseResponse<PizzaPhase>> {
    return this.createResponse(
      'Tap "Start Order" to begin!',
      {
        buttons: [
          this.createButton('start', 'Start Order', 'start_order', { style: 'primary' }),
        ],
      }
    );
  }

  async onAction(
    _state: ConversationState<PizzaPhase, PizzaOrderData>,
    action: string
  ): Promise<PhaseResponse<PizzaPhase>> {
    if (action === 'start_order') {
      return this.createResponse('Great choice! Let\'s pick your pizza size.', {
        nextPhase: PizzaPhase.SIZE,
      });
    }

    return this.createResponse('Tap "Start Order" to begin!');
  }
}
