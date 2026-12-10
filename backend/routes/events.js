import { Router } from 'express';
import { protect, protectSse, adminOnly } from '../middleware/auth.js';
import { getRecentStoreEvents, storeEventBus } from '../services/eventBus.js';

const router = Router();

router.get('/recent', protect, adminOnly, (req, res) => {
  const limit = Math.min(60, Math.max(1, Number(req.query.limit) || 30));
  res.json({ events: getRecentStoreEvents(limit) });
});

router.get('/stream', protectSse, adminOnly, (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof res.flushHeaders === 'function') res.flushHeaders();

  const sendEvent = (eventName, data) => {
    if (res.writableEnded) return;
    res.write(`event: ${eventName}\n`);
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  // Initial connected handshake + replay recent events
  sendEvent('connected', {
    ok: true,
    timestamp: new Date().toISOString(),
    recent: getRecentStoreEvents(20),
  });

  const onStoreEvent = (ev) => {
    sendEvent('store_event', ev);
  };

  storeEventBus.on('store_event', onStoreEvent);

  const heartbeat = setInterval(() => {
    if (!res.writableEnded) {
      res.write(': ping\n\n');
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    storeEventBus.off('store_event', onStoreEvent);
    if (!res.writableEnded) res.end();
  });
});

export default router;
