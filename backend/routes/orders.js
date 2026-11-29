import { Router } from 'express';
import { Order, Product, Coupon, Cart } from '../models/index.js';
import { protect } from '../middleware/auth.js';
import { fail } from '../utils/index.js';
import { buildOrder, createRazorpayOrder, verifyRazorpaySignature } from '../services/pricing.js';

const r = Router();
const REQUIRED = ['fullName', 'phone', 'line1', 'city', 'state', 'pincode'];

export async function cancelOrder(order) {
  if (order.status === 'Cancelled') return;
  for (const i of order.items) await Product.updateOne({ _id: i.product }, { $inc: { stock: i.qty, sold: -i.qty } });
  if (order.coupon) await Coupon.updateOne({ code: order.coupon, used: { $gt: 0 } }, { $inc: { used: -1 } });
  order.status = 'Cancelled';
  if (order.paymentStatus === 'Paid') order.paymentStatus = 'Refund Pending';
  order.history.push({ status: 'Cancelled' });
  await order.save();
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

  const reserved = [];
  try {
    for (const l of calc.lines) {
      const u = await Product.updateOne({ _id: l.product, stock: { $gte: l.qty } }, { $inc: { stock: -l.qty, sold: l.qty } });
      if (!u.modifiedCount) fail(409, `${l.name} just went out of stock`);
      reserved.push(l);
    }
  } catch (e) {
    for (const l of reserved) await Product.updateOne({ _id: l.product }, { $inc: { stock: l.qty, sold: -l.qty } });
    throw e;
  }

  const a = {}; for (const k of [...REQUIRED, 'line2']) a[k] = String(address[k] || '').slice(0, 200);
  const order = await Order.create({
    user: req.user._id, items: calc.lines, shippingAddress: a,
    subtotal: calc.subtotal, discount: calc.discount, shipping: calc.shipping, total: calc.total,
    coupon: calc.coupon?.code, paymentMethod, history: [{ status: 'Pending' }],
  });
  if (calc.coupon) await Coupon.updateOne({ _id: calc.coupon._id }, { $inc: { used: 1 } });

  if (paymentMethod === 'Razorpay') {
    try {
      const rp = await createRazorpayOrder(order.total, order._id);
      order.razorpayOrderId = rp.id;
      await order.save();
      return res.status(201).json({ order, razorpay: { keyId: process.env.RAZORPAY_KEY_ID, orderId: rp.id, amount: rp.amount } });
    } catch (e) { await cancelOrder(order); throw e; }
  }
  await Cart.updateOne({ user: req.user._id }, { items: [] });
  res.status(201).json({ order });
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
  order.paymentStatus = 'Paid'; order.razorpayPaymentId = pid; order.status = 'Confirmed';
  order.history.push({ status: 'Confirmed' });
  await order.save();
  await Cart.updateOne({ user: req.user._id }, { items: [] });
  res.json({ order });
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
  if (!['Pending', 'Confirmed'].includes(o.status)) fail(400, `Orders that are ${o.status.toLowerCase()} cannot be cancelled`);
  await cancelOrder(o);
  res.json({ order: o });
});

export default r;
