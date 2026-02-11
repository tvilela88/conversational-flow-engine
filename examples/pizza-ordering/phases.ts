/**
 * Pizza Ordering Flow — Phase Definitions
 *
 * Defines the 5-phase pizza ordering conversation:
 * 1. Welcome — greet the customer
 * 2. Size — choose pizza size
 * 3. Toppings — select toppings
 * 4. Delivery — collect delivery address
 * 5. Confirmation — review and confirm order
 */

import type { PhaseConfig } from '../../src/index.js';

export enum PizzaPhase {
  WELCOME = 1,
  SIZE = 2,
  TOPPINGS = 3,
  DELIVERY = 4,
  CONFIRMATION = 5,
}

export interface PizzaOrderData {
  size?: 'small' | 'medium' | 'large';
  toppings?: string[];
  deliveryAddress?: string;
  customerName?: string;
  confirmed?: boolean;
}

export const PIZZA_PHASE_CONFIG: Record<PizzaPhase, PhaseConfig<PizzaPhase>> = {
  [PizzaPhase.WELCOME]: {
    phase: PizzaPhase.WELCOME,
    name: 'Welcome',
    description: 'Greet the customer and start the order',
    required: true,
    canSkip: false,
    canGoBack: false,
    autoTransition: false,
  },
  [PizzaPhase.SIZE]: {
    phase: PizzaPhase.SIZE,
    name: 'Pizza Size',
    description: 'Choose the pizza size',
    required: true,
    canSkip: false,
    canGoBack: false,
    autoTransition: false,
    requiredFields: ['size'],
  },
  [PizzaPhase.TOPPINGS]: {
    phase: PizzaPhase.TOPPINGS,
    name: 'Toppings',
    description: 'Select pizza toppings',
    required: true,
    canSkip: false,
    canGoBack: true,
    autoTransition: false,
    requiredFields: ['toppings'],
  },
  [PizzaPhase.DELIVERY]: {
    phase: PizzaPhase.DELIVERY,
    name: 'Delivery',
    description: 'Collect delivery address',
    required: true,
    canSkip: false,
    canGoBack: true,
    autoTransition: false,
    requiredFields: ['deliveryAddress', 'customerName'],
  },
  [PizzaPhase.CONFIRMATION]: {
    phase: PizzaPhase.CONFIRMATION,
    name: 'Confirmation',
    description: 'Review and confirm the order',
    required: true,
    canSkip: false,
    canGoBack: true,
    autoTransition: false,
  },
};

export const PIZZA_TRANSITIONS = new Map<PizzaPhase, PizzaPhase[]>([
  [PizzaPhase.WELCOME, [PizzaPhase.SIZE]],
  [PizzaPhase.SIZE, [PizzaPhase.TOPPINGS]],
  [PizzaPhase.TOPPINGS, [PizzaPhase.DELIVERY, PizzaPhase.SIZE]],
  [PizzaPhase.DELIVERY, [PizzaPhase.CONFIRMATION, PizzaPhase.TOPPINGS]],
  [PizzaPhase.CONFIRMATION, []],
]);
