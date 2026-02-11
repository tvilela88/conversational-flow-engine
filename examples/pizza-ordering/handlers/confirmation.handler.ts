/**
 * Confirmation Phase Handler
 *
 * Reviews the order and confirms it.
 */

import {
  BasePhaseHandler,
  type ConversationState,
  type PhaseResponse,
} from '../../../src/index.js';
import { PizzaPhase, PIZZA_PHASE_CONFIG, PIZZA_TRANSITIONS, type PizzaOrderData } from '../phases.js';

export class ConfirmationHandler extends BasePhaseHandler<PizzaPhase, PizzaOrderData> {
  constructor() {
    super({
      config: PIZZA_PHASE_CONFIG[PizzaPhase.CONFIRMATION],
      validTransitions: PIZZA_TRANSITIONS.get(PizzaPhase.CONFIRMATION) || [],
      totalPhases: 5,
    });
  }

  async onEnter(state: ConversationState<PizzaPhase, PizzaOrderData>): Promise<PhaseResponse<PizzaPhase>> {
    const { size, toppings, deliveryAddress, customerName } = state.collectedData;

    const summary = [
      `Order Summary for ${customerName}:`,
      `- Size: ${size}`,
      `- Toppings: ${(toppings || []).join(', ')}`,
      `- Delivery to: ${deliveryAddress}`,
    ].join('\n');

    return this.createResponse(summary, {
      buttons: [
        this.createButton('confirm', 'Confirm Order', 'confirm', { style: 'success' }),
        this.createButton('back', 'Go Back', 'go_back', { style: 'secondary' }),
      ],
    });
  }

  async onMessage(
    _state: ConversationState<PizzaPhase, PizzaOrderData>,
    message: string
  ): Promise<PhaseResponse<PizzaPhase>> {
    const normalized = message.toLowerCase().trim();
    if (['yes', 'confirm', 'ok', 'sure'].includes(normalized)) {
      return this.createResponse('Order confirmed! Your pizza is on its way!', {
        stateUpdate: { collectedData: { confirmed: true } },
      });
    }

    return this.createResponse('Would you like to confirm your order?', {
      buttons: [
        this.createButton('confirm', 'Confirm Order', 'confirm', { style: 'success' }),
        this.createButton('back', 'Go Back', 'go_back', { style: 'secondary' }),
      ],
    });
  }

  async onAction(
    _state: ConversationState<PizzaPhase, PizzaOrderData>,
    action: string
  ): Promise<PhaseResponse<PizzaPhase>> {
    if (action === 'confirm') {
      return this.createResponse('Order confirmed! Your pizza is on its way!', {
        stateUpdate: { collectedData: { confirmed: true } },
      });
    }

    if (action === 'go_back') {
      return this.createResponse('Let\'s update your order.', {
        nextPhase: PizzaPhase.DELIVERY,
      });
    }

    return this.createResponse('Please confirm or go back to edit your order.');
  }
}
