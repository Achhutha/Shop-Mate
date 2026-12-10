import { EventEmitter } from 'events';
import crypto from 'crypto';

export const STORE_EVENT_TYPES = [
  'order.created',
  'order.status_changed',
  'stock.low',
  'coupon.used',
  'settings.updated',
  'audit.logged',
  'ai.alert',
];

const MAX_BUFFER_SIZE = 60;
const recentEvents = [];

class StoreEventBus extends EventEmitter {
  constructor() {
    super();
    this.setMaxListeners(100);
  }
}

export const storeEventBus = new StoreEventBus();

/**
 * Emit a structured store telemetry event and append it to the 60-item ring buffer.
 */
export function emitStoreEvent({
  type = 'ai.alert',
  severity = 'info',
  title = '',
  message = '',
  resource = null,
  resourceId = null,
  meta = undefined,
} = {}) {
  const normalizedType = STORE_EVENT_TYPES.includes(type) ? type : 'ai.alert';
  const normalizedSeverity = ['info', 'success', 'warning', 'critical'].includes(severity)
    ? severity
    : 'info';

  const event = {
    id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
    type: normalizedType,
    severity: normalizedSeverity,
    title: String(title || normalizedType).slice(0, 120),
    message: String(message || '').slice(0, 320),
    resource: resource ? String(resource) : null,
    resourceId: resourceId != null ? String(resourceId) : null,
    meta: meta ?? null,
    timestamp: new Date().toISOString(),
  };

  recentEvents.push(event);
  if (recentEvents.length > MAX_BUFFER_SIZE) {
    recentEvents.splice(0, recentEvents.length - MAX_BUFFER_SIZE);
  }

  storeEventBus.emit('store_event', event);
  return event;
}

export function getRecentStoreEvents(limit = 30) {
  const n = Math.min(MAX_BUFFER_SIZE, Math.max(1, Number(limit) || 30));
  return recentEvents.slice(-n).reverse();
}
