/**
 * Pizza Ordering Example
 *
 * Demonstrates a 5-phase pizza ordering conversation using the flow engine.
 *
 * Prerequisites:
 *   - Redis running on localhost:6379
 *   - npm install ioredis
 *
 * Usage:
 *   npx ts-node examples/pizza-ordering/index.ts
 */

import Redis from 'ioredis';
import {
  ConversationOrchestrator,
  PhaseHandlerRegistry,
} from '../../src/index.js';
import { PizzaPhase, PIZZA_TRANSITIONS, type PizzaOrderData } from './phases.js';
import { WelcomeHandler } from './handlers/welcome.handler.js';
import { SizeHandler } from './handlers/size.handler.js';
import { ConfirmationHandler } from './handlers/confirmation.handler.js';

async function main() {
  const redis = new Redis();

  // Set up handler registry
  const registry = new PhaseHandlerRegistry<PizzaPhase, PizzaOrderData>();
  registry.register(new WelcomeHandler());
  registry.register(new SizeHandler());
  // In a real app you'd also register ToppingsHandler and DeliveryHandler
  registry.register(new ConfirmationHandler());

  // Create orchestrator
  const orchestrator = new ConversationOrchestrator<PizzaPhase, PizzaOrderData>({
    redis,
    handlerRegistry: registry,
    initialPhase: PizzaPhase.WELCOME,
    validTransitions: PIZZA_TRANSITIONS,
    keyPrefix: 'pizza',
    ttlSeconds: 3600,
  });

  // Simulate a conversation
  const sessionId = `session_${Date.now()}`;

  // 1. Start conversation
  console.log('--- Starting conversation ---');
  const start = await orchestrator.startConversation(sessionId);
  console.log('Bot:', start.response.message);
  console.log('Buttons:', start.response.buttons?.map(b => b.label));

  // 2. User clicks "Start Order"
  console.log('\n--- User clicks "Start Order" ---');
  const action1 = await orchestrator.handleAction({
    sessionId,
    action: 'start_order',
  });
  console.log('Bot:', action1.response.message);
  console.log('Transitioned:', action1.transitioned, '-> Phase', action1.newPhase);
  console.log('Buttons:', action1.response.buttons?.map(b => b.label));

  // 3. User selects medium pizza
  console.log('\n--- User clicks "Medium" ---');
  const action2 = await orchestrator.handleAction({
    sessionId,
    action: 'select_size_medium',
  });
  console.log('Bot:', action2.response.message);
  console.log('Transitioned:', action2.transitioned, '-> Phase', action2.newPhase);

  // Check state
  const state = await orchestrator.getState(sessionId);
  console.log('\nCollected data:', state?.collectedData);

  // Cleanup
  await redis.quit();
}

main().catch(console.error);
