import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import multer from 'multer';
import { fileURLToPath } from 'url';
import { User, Product, Category, Order, Review, Coupon, Setting, STATUSES } from '../models/index.js';
import { protect, adminOnly } from '../middleware/auth.js';
import { fail, escapeRegex } from '../utils/index.js';
import { transitionOrderState } from '../services/orderStateMachine.js';
import { logAudit, getAuditLogs } from '../services/auditService.js';
import { getAdminAnalytics } from '../services/analyticsService.js';
import { emitStoreEvent } from '../services/eventBus.js';

const r = Router();
r.use(protect, adminOnly);

const uploadDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'uploads');
fs.mkdirSync(uploadDir, { recursive: true });
const upload = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    filename: (req, f, cb) => cb(null, crypto.randomBytes(12).toString('hex') + path.extname(f.originalname).toLowerCase()),
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 8 },
  fileFilter: (req, f, cb) => (/^image\/(jpeg|png|webp|gif)$/.test(f.mimetype) ? cb(null, true) : cb(new Error('Only JPG, PNG, WEBP or GIF images are allowed'))),
});

r.post('/upload', upload.array('images', 8), (req, res) => res.json({ urls: req.files.map((f) => `/uploads/${f.filename}`) }));

r.get('/analytics', async (req, res) => {
  const analytics = await getAdminAnalytics(req.query);
  res.json(analytics);
});

r.get('/audit-logs', async (req, res) => {
  const result = await getAuditLogs(req.query);
  res.json(result);
});

// ---- Dashboard ----
r.get('/stats', async (req, res) => {
  const since = new Date(); since.setMonth(since.getMonth() - 11, 1); since.setHours(0, 0, 0, 0);
  const live = { status: { $nin: ['CANCELLED', 'EXPIRED', 'REFUNDED'] } };
  const [users, products, orders, rev, pending, delivered, lowStock, recent, monthly] = await Promise.all([
    User.countDocuments({ role: 'user' }), Product.countDocuments(), Order.countDocuments(),
    Order.aggregate([{ $match: live }, { $group: { _id: null, t: { $sum: '$total' } } }]),
    Order.countDocuments({ status: 'PENDING_PAYMENT' }), Order.countDocuments({ status: 'DELIVERED' }),
    Product.find({ stock: { $lte: 5 } }).select('name stock images').sort('stock').limit(10),
    Order.find().sort('-createdAt').limit(8).populate('user', 'name'),
    Order.aggregate([{ $match: { ...live, createdAt: { $gte: since } } },
      { $group: { _id: { y: { $year: '$createdAt' }, m: { $month: '$createdAt' } }, revenue: { $sum: '$total' }, orders: { $sum: 1 } } },
      { $sort: { '_id.y': 1, '_id.m': 1 } }]),
  ]);
  res.json({ users, products, orders, revenue: rev[0]?.t || 0, pending, delivered, lowStock, recent,
    monthly: monthly.map((m) => ({ label: `${m._id.y}-${String(m._id.m).padStart(2, '0')}`, revenue: m.revenue, orders: m.orders })) });
});

r.get('/reports/sales.csv', async (req, res) => {
  const f = { status: { $nin: ['CANCELLED', 'EXPIRED', 'REFUNDED'] } };
  if (req.query.from) f.createdAt = { ...(f.createdAt || {}), $gte: new Date(req.query.from) };
  if (req.query.to) f.createdAt = { ...(f.createdAt || {}), $lte: new Date(req.query.to) };
  const orders = await Order.find(f).populate('user', 'name email').sort('createdAt');
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [['Order ID', 'Date', 'Customer', 'Email', 'Items', 'Subtotal', 'Discount', 'Shipping', 'Total', 'Payment', 'Payment Status', 'Status'].join(',')]
    .concat(orders.map((o) => [o._id, o.createdAt.toISOString(), o.user?.name, o.user?.email, o.items.reduce((s, i) => s + i.qty, 0),
      o.subtotal, o.discount, o.shipping, o.total, o.paymentMethod, o.paymentStatus, o.status].map(q).join(',')));
  res.type('text/csv').attachment('sales-report.csv').send(rows.join('\n'));
});

// ---- Products ----
const isAllowedImageUrl = (u) => typeof u === 'string' && !u.startsWith('data:') && (/^https:\/\//i.test(u.trim()) || /^\/uploads\//.test(u.trim()));

const productBody = (b) => {
  const rawImages = Array.isArray(b.images) ? b.images.filter((u) => typeof u === 'string').map((u) => u.trim()).filter(Boolean).slice(0, 10) : [];
  if (rawImages.some((u) => !isAllowedImageUrl(u))) fail(400, 'Product images must be valid https:// URLs (base64 data URIs are not allowed)');
  return {
    name: b.name, description: b.description, category: b.category, price: Number(b.price), discountPrice: Number(b.discountPrice) || 0,
    stock: Math.floor(Number(b.stock)), featured: !!b.featured, active: b.active !== false,
    images: rawImages,
    specifications: (Array.isArray(b.specifications) ? b.specifications : []).filter((s) => s.key && s.value).map((s) => ({ key: s.key, value: s.value })),
  };
};
r.get('/products', async (req, res) => {
  const f = {};
  if (req.query.q) f.name = { $regex: escapeRegex(req.query.q), $options: 'i' };
  if (req.query.category) f.category = req.query.category;
  if (req.query.stock === 'low') f.stock = { $lte: 5 };
  res.json({ products: await Product.find(f).populate('category', 'name').sort('-createdAt').limit(300) });
});
r.get('/products/:id', async (req, res) => {
  const p = await Product.findById(req.params.id);
  if (!p) fail(404, 'Product not found');
  res.json({ product: p });
});
r.post('/products', async (req, res) => {
  const product = await Product.create(productBody(req.body));
  logAudit({
    action: 'PRODUCT_CREATED',
    resource: 'Product',
    resourceId: product._id,
    after: { name: product.name, price: product.price, stock: product.stock },
    req,
  });
  res.status(201).json({ product });
});
r.put('/products/:id', async (req, res) => {
  const p = await Product.findById(req.params.id);
  if (!p) fail(404, 'Product not found');
  const before = { name: p.name, price: p.price, discountPrice: p.discountPrice, stock: p.stock, active: p.active, featured: p.featured };
  Object.assign(p, productBody(req.body));
  await p.save();
  logAudit({
    action: before.stock !== p.stock ? 'PRODUCT_STOCK_ADJUSTED' : 'PRODUCT_UPDATED',
    resource: 'Product',
    resourceId: p._id,
    before,
    after: { name: p.name, price: p.price, discountPrice: p.discountPrice, stock: p.stock, active: p.active, featured: p.featured },
    req,
  });
  const availableStock = Math.max(0, Number(p.stock || 0) - Number(p.reservedStock || 0));
  if (availableStock <= 5) {
    emitStoreEvent({
      type: 'stock.low',
      severity: availableStock === 0 ? 'critical' : 'warning',
      title: availableStock === 0 ? `Out of stock: ${p.name}` : `Low stock: ${p.name}`,
      message: `${availableStock} available (${p.stock} total, ${p.reservedStock || 0} reserved)`,
      resource: 'Product',
      resourceId: p._id,
      meta: { availableStock, stock: p.stock, reservedStock: p.reservedStock || 0 },
    });
  }
  res.json({ product: p });
});
r.delete('/products/:id', async (req, res) => {
  const existing = await Product.findById(req.params.id).lean();
  await Product.deleteOne({ _id: req.params.id });
  if (existing) {
    logAudit({
      action: 'PRODUCT_DELETED',
      resource: 'Product',
      resourceId: req.params.id,
      before: { name: existing.name, stock: existing.stock },
      req,
    });
  }
  res.json({ message: 'Product deleted' });
});

// ---- Categories ----
r.get('/categories', async (req, res) => {
  const cats = await Category.find().sort('name').lean();
  const counts = await Product.aggregate([{ $group: { _id: '$category', n: { $sum: 1 } } }]);
  res.json({ categories: cats.map((c) => ({ ...c, productCount: counts.find((x) => String(x._id) === String(c._id))?.n || 0 })) });
});
r.post('/categories', async (req, res) => res.status(201).json({ category: await Category.create({ name: req.body.name, image: req.body.image }) }));
r.put('/categories/:id', async (req, res) => {
  const c = await Category.findById(req.params.id);
  if (!c) fail(404, 'Category not found');
  c.name = req.body.name; c.image = req.body.image;
  await c.save();
  res.json({ category: c });
});
r.delete('/categories/:id', async (req, res) => {
  if (await Product.exists({ category: req.params.id })) fail(400, 'Move or delete this category’s products first');
  await Category.deleteOne({ _id: req.params.id });
  res.json({ message: 'Category deleted' });
});

// ---- Users (role can never be changed here) ----
r.get('/users', async (req, res) => {
  const f = {};
  if (req.query.q) { const re = { $regex: escapeRegex(req.query.q), $options: 'i' }; f.$or = [{ name: re }, { email: re }, { phone: re }]; }
  res.json({ users: await User.find(f).sort('-createdAt').limit(300) });
});
r.get('/users/:id', async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) fail(404, 'User not found');
  res.json({ user, orders: await Order.find({ user: user._id }).sort('-createdAt').limit(50) });
});
const guardSelf = (req) => { if (String(req.params.id) === String(req.user._id)) fail(400, 'You cannot perform this action on your own account'); };
r.put('/users/:id', async (req, res) => {
  const u = await User.findById(req.params.id);
  if (!u) fail(404, 'User not found');
  if (u.role === 'admin' && String(u._id) !== String(req.user._id)) fail(403, 'Other administrators cannot be edited here');
  if (req.body.name) u.name = String(req.body.name).slice(0, 80);
  if (req.body.phone) u.phone = String(req.body.phone).slice(0, 20);
  await u.save();
  res.json({ user: u });
});
r.patch('/users/:id/block', async (req, res) => {
  guardSelf(req);
  const u = await User.findById(req.params.id);
  if (!u) fail(404, 'User not found');
  if (u.role === 'admin') fail(403, 'Administrators cannot be blocked here');
  const prevBlocked = u.isBlocked;
  u.isBlocked = !!req.body.blocked;
  await u.save();
  logAudit({
    action: 'USER_BLOCK_CHANGED',
    resource: 'User',
    resourceId: u._id,
    before: { isBlocked: prevBlocked },
    after: { isBlocked: u.isBlocked },
    req,
  });
  res.json({ user: u });
});
r.delete('/users/:id', async (req, res) => {
  guardSelf(req);
  const u = await User.findById(req.params.id);
  if (!u) fail(404, 'User not found');
  if (u.role === 'admin') fail(403, 'Administrators cannot be deleted here');
  if (await Order.exists({ user: u._id, status: { $in: ['PENDING_PAYMENT', 'PAID', 'PROCESSING', 'SHIPPED'] } }))
    fail(400, 'User has open orders. Block the account instead, or finish the orders first');
  u.isBlocked = true; // deactivate, keep order history intact
  await u.save();
  logAudit({
    action: 'USER_DEACTIVATED',
    resource: 'User',
    resourceId: u._id,
    after: { isBlocked: true },
    req,
  });
  res.json({ message: 'Account deactivated (blocked). Order history retained' });
});

// ---- Orders ----
r.get('/orders', async (req, res) => {
  const f = {};
  if (req.query.status && STATUSES.includes(req.query.status)) f.status = req.query.status;
  if (req.query.payment) f.paymentStatus = String(req.query.payment);
  if (req.query.q) {
    const re = { $regex: escapeRegex(req.query.q), $options: 'i' };
    const us = await User.find({ $or: [{ name: re }, { email: re }] }).select('_id');
    f.$or = [{ user: { $in: us.map((u) => u._id) } }, { 'shippingAddress.fullName': re }, { 'shippingAddress.phone': re }];
    if (/^[a-f0-9]{24}$/i.test(req.query.q)) f.$or.push({ _id: req.query.q });
  }
  res.json({ orders: await Order.find(f).populate('user', 'name email').sort('-createdAt').limit(300) });
});
r.get('/orders/:id', async (req, res) => {
  const o = await Order.findById(req.params.id).populate('user', 'name email phone');
  if (!o) fail(404, 'Order not found');
  res.json({ order: o });
});
r.put('/orders/:id', async (req, res) => {
  let o = await Order.findById(req.params.id);
  if (!o) fail(404, 'Order not found');
  const { status, trackingNote, shippingAddress, reason } = req.body;
  if (trackingNote !== undefined) o.trackingNote = String(trackingNote).slice(0, 300);
  if (shippingAddress) for (const k of ['fullName', 'phone', 'line1', 'line2', 'city', 'state', 'pincode']) if (shippingAddress[k] !== undefined) o.shippingAddress[k] = String(shippingAddress[k]).slice(0, 200);
  if (trackingNote !== undefined || shippingAddress) await o.save();

  if (status && status !== o.status) {
    o = await transitionOrderState(o._id, status, {
      reason: reason || 'Updated by admin',
      source: 'admin',
      userId: req.user._id,
      req,
    });
  }
  res.json({ order: o });
});

// ---- Coupons ----
const couponBody = (b) => ({ code: b.code, percent: Number(b.percent), minOrder: Number(b.minOrder) || 0, expiresAt: b.expiresAt, usageLimit: Number(b.usageLimit) || 0, active: b.active !== false });
r.get('/coupons', async (req, res) => res.json({ coupons: await Coupon.find().sort('-createdAt') }));
r.post('/coupons', async (req, res) => res.status(201).json({ coupon: await Coupon.create(couponBody(req.body)) }));
r.put('/coupons/:id', async (req, res) => {
  const c = await Coupon.findById(req.params.id);
  if (!c) fail(404, 'Coupon not found');
  Object.assign(c, couponBody(req.body));
  await c.save();
  res.json({ coupon: c });
});
r.delete('/coupons/:id', async (req, res) => { await Coupon.deleteOne({ _id: req.params.id }); res.json({ message: 'Coupon deleted' }); });

// ---- Reviews ----
r.get('/reviews', async (req, res) => res.json({ reviews: await Review.find().populate('user', 'name email').populate('product', 'name').sort('-createdAt').limit(300) }));
r.delete('/reviews/:id', async (req, res) => {
  const rv = await Review.findByIdAndDelete(req.params.id);
  if (rv) {
    const [agg] = await Review.aggregate([{ $match: { product: rv.product } }, { $group: { _id: null, avg: { $avg: '$rating' }, n: { $sum: 1 } } }]);
    await Product.updateOne({ _id: rv.product }, { ratingAvg: Math.round((agg?.avg || 0) * 10) / 10, ratingCount: agg?.n || 0 });
  }
  res.json({ message: 'Review deleted' });
});

// ---- Settings ----
r.put('/settings', async (req, res) => {
  const b = req.body;
  const data = {
    storeName: b.storeName, tagline: b.tagline, email: b.email, phone: b.phone, address: b.address, promoText: b.promoText,
    shippingCharge: Math.max(0, Number(b.shippingCharge) || 0), freeShippingAbove: Math.max(0, Number(b.freeShippingAbove) || 0),
    banners: (Array.isArray(b.banners) ? b.banners : []).slice(0, 6).map((x) => ({ title: x.title, subtitle: x.subtitle, image: x.image, link: x.link })),
  };
  const settings = await Setting.findOneAndUpdate({ key: 'store' }, data, { upsert: true, new: true, setDefaultsOnInsert: true });
  emitStoreEvent({
    type: 'settings.updated',
    severity: 'info',
    title: 'Store settings updated',
    message: `Free shipping ≥ ₹${settings.freeShippingAbove} · Shipping ₹${settings.shippingCharge}`,
    resource: 'Setting',
    resourceId: settings._id,
    meta: { freeShippingAbove: settings.freeShippingAbove, shippingCharge: settings.shippingCharge },
  });
  res.json({ settings });
});

export default r;
