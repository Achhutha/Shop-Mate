import { Router } from 'express';
import { Order, Coupon, Cart } from '../models/index.js';
import { protect } from '../middleware/auth.js';
import { fail } from '../utils/index.js';
import { buildOrder, createRazorpayOrder, verifyRazorpaySignature } from '../services/pricing.js';
import { reserveStock } from '../services/reservationService.js';
import { transitionOrderState } from '../services/orderStateMachine.js';

const r = Router();
const REQUIRED = ['fullName', 'phone', 'line1', 'city', 'state', 'pincode'];

export async function cancelOrder(order, reason = 'Order cancelled', source = 'system') {
  if (order.status === 'CANCELLED') return order;
  return transitionOrderState(order._id, 'CANCELLED', { reason, source });
}

// Public price preview (cart / checkout summary). No side effects.
r.post('/preview', async (req, res) => {
  const { lines, subtotal, discount, shipping, total } = await buildOrder(req.body.items, req.body.couponCode);
  res.json({ lines, subtotal, discount, shipping, total });
});

r.use(protect);

r.post('/', async (req, res) => {
  const { items, couponCode, address, paymentMethod = 'COD' } = req.body;
  if (!['COD', 'Razorpay'].includes(paymentMethod)) fail(400, 'Invalid payment method');
  for (const k of REQUIRED) if (!address?.[k]) fail(400, 'Please complete the shipping address');
  const calc = await buildOrder(items, couponCode);

  const reservation = await reserveStock(req.user._id, calc.lines);

  const a = {}; for (const k of [...REQUIRED, 'line2']) a[k] = String(address[k] || '').slice(0, 200);
  let order;
  try {
    order = await Order.create({
      user: req.user._id, items: calc.lines, shippingAddress: a,
      subtotal: calc.subtotal, discount: calc.discount, shipping: calc.shipping, total: calc.total,
      coupon: calc.coupon?.code, paymentMethod,
      reservation: reservation._id,
      status: 'PENDING_PAYMENT',
      history: [{ status: 'PENDING_PAYMENT' }],
      stateHistory: [{ from: null, to: 'PENDING_PAYMENT', reason: 'Order created', source: 'checkout' }],
    });
    if (calc.coupon) await Coupon.updateOne({ _id: calc.coupon._id }, { $inc: { used: 1 } });
  } catch (e) {
    await transitionOrderState(order._id, 'CANCELLED', { reason: 'Order creation failed', source: 'checkout' }).catch(() => {});
    throw e;
  }

  if (paymentMethod === 'Razorpay') {
    try {
      const rp = await createRazorpayOrder(order.total, order._id);
      order.razorpayOrderId = rp.id;
      await order.save();
      return res.status(201).json({ order, razorpay: { keyId: process.env.RAZORPAY_KEY_ID, orderId: rp.id, amount: rp.amount } });
    } catch (e) {
      await cancelOrder(order, 'Payment gateway initiation failed', 'checkout');
      throw e;
    }
  }
  const confirmedOrder = await transitionOrderState(order._id, 'PROCESSING', {
    reason: 'COD order placed',
    source: 'checkout',
  });
  await Cart.updateOne({ user: req.user._id }, { items: [] });
  res.status(201).json({ order: confirmedOrder });
});

// Payment status is decided ONLY by verifying Razorpay's signature on the server.
r.post('/:id/verify-payment', async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
  if (!order || order.paymentMethod !== 'Razorpay') fail(404, 'Order not found');
  const { razorpay_order_id: oid, razorpay_payment_id: pid, razorpay_signature: sig } = req.body;
  if (oid !== order.razorpayOrderId || !verifyRazorpaySignature(oid, pid, sig)) {
    order.paymentStatus = 'Failed'; await order.save();
    fail(400, 'Payment verification failed');
  }
  const updatedOrder = await transitionOrderState(order._id, 'PAID', {
    reason: 'Client payment signature verified',
    source: 'checkout',
    metadata: { razorpayPaymentId: pid, paidAt: new Date() },
  });
  await Cart.updateOne({ user: req.user._id }, { items: [] });
  res.json({ order: updatedOrder });
});

r.get('/mine', async (req, res) => res.json({ orders: await Order.find({ user: req.user._id }).sort('-createdAt') }));

r.get('/:id', async (req, res) => {
  const o = await Order.findOne({ _id: req.params.id, ...(req.user.role === 'admin' ? {} : { user: req.user._id }) });
  if (!o) fail(404, 'Order not found');
  res.json({ order: o });
});

r.post('/:id/cancel', async (req, res) => {
  const o = await Order.findOne({ _id: req.params.id, user: req.user._id });
  if (!o) fail(404, 'Order not found');
  if (!['PENDING_PAYMENT', 'PAID', 'PROCESSING'].includes(o.status)) {
    fail(400, `Orders with status ${o.status} cannot be cancelled`);
  }
  const cancelled = await cancelOrder(o, 'Cancelled by customer', 'user');
  res.json({ order: cancelled });
});

export default r;
