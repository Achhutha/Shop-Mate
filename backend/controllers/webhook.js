import crypto from 'crypto';
import { Order, WebhookEvent } from '../models/index.js';
import { transitionOrderState, ALLOWED_TRANSITIONS } from '../services/orderStateMachine.js';

function verifyWebhookSignature(rawBody, signature, secret) {
  if (!signature || !rawBody) return false;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(rawBody)
    .digest('hex');
  const expectedBuf = Buffer.from(expected);
  const actualBuf = Buffer.from(String(signature));
  return expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export async function handleRazorpayWebhook(req, res) {
  const rawBody = Buffer.isBuffer(req.body)
    ? req.body
    : Buffer.from(typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {}));

  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (secret) {
    const signature = req.headers['x-razorpay-signature'];
    if (!verifyWebhookSignature(rawBody, signature, secret)) {
      return res.status(400).json({ message: 'Invalid webhook signature' });
    }
  } else {
    if (process.env.NODE_ENV === 'production') {
      return res.status(500).json({ message: 'RAZORPAY_WEBHOOK_SECRET is not configured' });
    }
    console.warn('[Webhook] RAZORPAY_WEBHOOK_SECRET is not set; skipping signature check in non-production mode');
  }

  let payload;
  try {
    payload = JSON.parse(rawBody.toString('utf8'));
  } catch {
    return res.status(400).json({ message: 'Invalid JSON webhook payload' });
  }

  const eventType = String(payload?.event || '');
  const eventId = String(
    req.headers['x-razorpay-event-id'] ||
    payload?.id ||
    ''
  ).trim();

  if (!eventId || !eventType) {
    return res.status(400).json({ message: 'Missing webhook event ID or event type' });
  }

  let eventDoc;
  try {
    eventDoc = await WebhookEvent.create({
      eventId,
      provider: 'razorpay',
      eventType,
      status: 'PROCESSING',
    });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(200).json({ received: true, duplicate: true, eventId });
    }
    throw err;
  }

  try {
    const paymentEntity = payload?.payload?.payment?.entity;
    const orderEntity = payload?.payload?.order?.entity;
    const refundEntity = payload?.payload?.refund?.entity;

    if (eventType === 'payment.captured' || eventType === 'order.paid') {
      const razorpayOrderId = paymentEntity?.order_id || orderEntity?.id;
      const razorpayPaymentId = paymentEntity?.id;
      if (razorpayOrderId) {
        const order = await Order.findOne({ razorpayOrderId });
        if (order && order.status === 'PENDING_PAYMENT') {
          await transitionOrderState(order._id, 'PAID', {
            reason: `Webhook ${eventType}`,
            source: 'webhook',
            metadata: {
              razorpayOrderId,
              ...(razorpayPaymentId ? { razorpayPaymentId } : {}),
              paidAt: new Date(),
            },
          });
        }
      }
    } else if (eventType === 'payment.failed') {
      const razorpayOrderId = paymentEntity?.order_id;
      if (razorpayOrderId) {
        const order = await Order.findOne({ razorpayOrderId });
        if (order && order.status === 'PENDING_PAYMENT') {
          order.paymentStatus = 'Failed';
          await order.save();
        }
      }
    } else if (eventType === 'refund.processed') {
      const razorpayPaymentId = refundEntity?.payment_id || paymentEntity?.id;
      if (razorpayPaymentId) {
        const order = await Order.findOne({ razorpayPaymentId });
        if (order && ALLOWED_TRANSITIONS[order.status]?.includes('REFUNDED')) {
          await transitionOrderState(order._id, 'REFUNDED', {
            reason: 'Webhook refund.processed',
            source: 'webhook',
          });
        }
      }
    }

    eventDoc.status = 'PROCESSED';
    eventDoc.processedAt = new Date();
    await eventDoc.save();

    return res.status(200).json({ received: true, eventId, eventType });
  } catch (err) {
    eventDoc.status = 'FAILED';
    eventDoc.error = String(err?.message || 'Webhook processing failed').slice(0, 500);
    await eventDoc.save();
    throw err;
  }
}
