/**
 * Size Phase Handler
 *
 * Lets the customer pick a pizza size.
 */

import {
  BasePhaseHandler,
  type ConversationState,
  type PhaseResponse,
} from '../../../src/index.js';
import { PizzaPhase, PIZZA_PHASE_CONFIG, PIZZA_TRANSITIONS, type PizzaOrderData } from '../phases.js';

export class SizeHandler extends BasePhaseHandler<PizzaPhase, PizzaOrderData> {
  constructor() {
    super({
      config: PIZZA_PHASE_CONFIG[PizzaPhase.SIZE],
      validTransitions: PIZZA_TRANSITIONS.get(PizzaPhase.SIZE) || [],
      totalPhases: 5,
    });
  }

  async onEnter(_state: ConversationState<PizzaPhase, PizzaOrderData>): Promise<PhaseResponse<PizzaPhase>> {
    return this.createResponse('What size pizza would you like?', {
      buttons: [
        this.createButton('small', 'Small (10")', 'select_size_small'),
        this.createButton('medium', 'Medium (12")', 'select_size_medium', { style: 'primary' }),
        this.createButton('large', 'Large (14")', 'select_size_large'),
      ],
    });
  }

  async onMessage(
    state: ConversationState<PizzaPhase, PizzaOrderData>,
    message: string
  ): Promise<PhaseResponse<PizzaPhase>> {
    const normalized = message.toLowerCase().trim();
    const sizeMap: Record<string, PizzaOrderData['size']> = {
      small: 'small',
      medium: 'medium',
      large: 'large',
    };

    const size = sizeMap[normalized];
    if (size) {
      return this.createResponse(`${size.charAt(0).toUpperCase() + size.slice(1)} pizza it is! Now let's add toppings.`, {
        nextPhase: PizzaPhase.TOPPINGS,
        stateUpdate: this.updateCollectedData(state, { size }),
      });
    }

    return this.createResponse('Please choose small, medium, or large.', {
      buttons: [
        this.createButton('small', 'Small (10")', 'select_size_small'),
        this.createButton('medium', 'Medium (12")', 'select_size_medium', { style: 'primary' }),
        this.createButton('large', 'Large (14")', 'select_size_large'),
      ],
    });
  }

  async onAction(
    state: ConversationState<PizzaPhase, PizzaOrderData>,
    action: string
  ): Promise<PhaseResponse<PizzaPhase>> {
    const sizeMap: Record<string, PizzaOrderData['size']> = {
      select_size_small: 'small',
      select_size_medium: 'medium',
      select_size_large: 'large',
    };

    const size = sizeMap[action];
    if (size) {
      return this.createResponse(`${size.charAt(0).toUpperCase() + size.slice(1)} pizza! Now let's add toppings.`, {
        nextPhase: PizzaPhase.TOPPINGS,
        stateUpdate: this.updateCollectedData(state, { size }),
      });
    }

    return this.createResponse('Please select a size.');
  }
}
