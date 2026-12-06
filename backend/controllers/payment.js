import Razorpay from 'razorpay';
import crypto from 'crypto';
import { Order } from '../models/index.js';
import { fail } from '../utils/index.js';
import { transitionOrderState } from '../services/orderStateMachine.js';

const razorpay =
  process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
    ? new Razorpay({
        key_id: process.env.RAZORPAY_KEY_ID,
        key_secret: process.env.RAZORPAY_KEY_SECRET,
      })
    : null;

export async function createRazorpayOrder(req, res) {
  if (!razorpay) fail(503, 'Razorpay is not configured');

  const { amount } = req.body;
  const numericAmount = Number(amount);
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    fail(400, 'A valid positive amount is required');
  }

  const amountInPaise = Math.round(numericAmount * 100);
  if (amountInPaise < 100) {
    fail(400, 'Minimum payment amount is ₹1');
  }

  const order = await razorpay.orders.create({
    amount: amountInPaise,
    currency: 'INR',
  });

  res.status(201).json({
    success: true,
    orderId: order.id,
    amount: order.amount,
    currency: order.currency,
    keyId: process.env.RAZORPAY_KEY_ID,
  });
}

export async function verifyRazorpayPayment(req, res) {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) fail(503, 'Razorpay is not configured');

  const { razorpayOrderId, razorpayPaymentId, razorpaySignature, orderId } = req.body;
  if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature || !orderId) {
    fail(400, 'Missing required payment verification fields');
  }

  const order = await Order.findOne({ _id: orderId, user: req.user._id });
  if (!order) fail(404, 'Order not found');

  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expectedSignature);
  const actualBuf = Buffer.from(String(razorpaySignature));
  const isAuthentic =
    expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf);

  if (!isAuthentic) {
    order.paymentStatus = 'Failed';
    await order.save();
    fail(400, 'Payment verification failed');
  }

  const updatedOrder = await transitionOrderState(order._id, 'PAID', {
    reason: 'Razorpay signature verified',
    source: 'payment_controller',
    metadata: {
      razorpayOrderId,
      razorpayPaymentId,
      paidAt: new Date(),
    },
  });

  res.json({
    success: true,
    order: updatedOrder,
  });
}
