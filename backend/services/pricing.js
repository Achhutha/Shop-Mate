import crypto from 'crypto';
import { Product, Coupon, Setting } from '../models/index.js';
import { fail, round2 } from '../utils/index.js';

export async function getSettings() {
  return (await Setting.findOne({ key: 'store' })) || (await Setting.create({ key: 'store' }));
}

export async function findCoupon(code, subtotal) {
  const c = await Coupon.findOne({ code: String(code).trim().toUpperCase(), active: true });
  if (!c) fail(400, 'Invalid coupon code');
  if (c.expiresAt < new Date()) fail(400, 'Coupon has expired');
  if (c.usageLimit && c.used >= c.usageLimit) fail(400, 'Coupon usage limit reached');
  if (subtotal < c.minOrder) fail(400, `Minimum order of ₹${c.minOrder} required for this coupon`);
  return c;
}

// Server-side price & stock validation. Never trusts prices from the client.
export async function buildOrder(items, couponCode) {
  if (!Array.isArray(items) || !items.length) fail(400, 'Your cart is empty');
  const merged = new Map();
  for (const i of items) {
    const id = String(i.product);
    merged.set(id, (merged.get(id) || 0) + Math.floor(Number(i.qty)));
  }
  const prods = await Product.find({ _id: { $in: [...merged.keys()] }, active: true });
  const lines = [...merged].map(([id, qty]) => {
    const p = prods.find((x) => x.id === id);
    if (!p || !(qty > 0)) fail(400, 'A product in your cart is no longer available');
    if (p.stock < qty) fail(400, p.stock ? `Only ${p.stock} left of ${p.name}` : `${p.name} is out of stock`);
    return { product: p._id, name: p.name, image: p.images[0], price: p.finalPrice, qty };
  });
  const subtotal = round2(lines.reduce((s, l) => s + l.price * l.qty, 0));
  let discount = 0, coupon = null;
  if (couponCode) {
    coupon = await findCoupon(couponCode, subtotal);
    discount = round2((subtotal * coupon.percent) / 100);
  }
  const s = await getSettings();
  const shipping = subtotal - discount >= s.freeShippingAbove ? 0 : s.shippingCharge;
  return { lines, subtotal, discount, shipping, total: round2(subtotal - discount + shipping), coupon };
}

export async function createRazorpayOrder(total, receipt) {
  const { RAZORPAY_KEY_ID: k, RAZORPAY_KEY_SECRET: s } = process.env;
  if (!k || !s) fail(503, 'Online payment is not configured. Please use Cash on Delivery');
  const r = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Basic ' + Buffer.from(`${k}:${s}`).toString('base64') },
    body: JSON.stringify({ amount: Math.round(total * 100), currency: 'INR', receipt: String(receipt) }),
  });
  const d = await r.json();
  if (!r.ok) fail(502, d?.error?.description || 'Payment gateway error');
  return d;
}

export function verifyRazorpaySignature(orderId, paymentId, signature) {
  const expected = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET || '').update(`${orderId}|${paymentId}`).digest('hex');
  const a = Buffer.from(expected), b = Buffer.from(String(signature || ''));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
