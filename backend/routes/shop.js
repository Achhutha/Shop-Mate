import { Router } from 'express';
import mongoose from 'mongoose';
import { Product, Category, Review, Order, Setting, StockReservation } from '../models/index.js';
import { protect } from '../middleware/auth.js';
import { fail, escapeRegex } from '../utils/index.js';
import { getSettings, findCoupon } from '../services/pricing.js';
import { reserveStock, releaseReservation } from '../services/reservationService.js';

const r = Router();
const CARD = 'name slug price discountPrice finalPrice images stock reservedStock ratingAvg ratingCount featured sold category createdAt';

r.get('/settings', async (req, res) => res.json({ settings: await getSettings() }));
r.get('/categories', async (req, res) => {
  const rows = await Category.find().sort('name').lean();
  const seen = new Set();
  const categories = [];
  for (const c of rows) {
    const key = (c.slug || c.name || '').toLowerCase().trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    categories.push(c);
  }
  res.json({ categories });
});

r.get('/products/home', async (req, res) => {
  const base = { active: true };
  const [featured, latest, bestSellers] = await Promise.all([
    Product.find({ ...base, featured: true }).select(CARD).populate('category', 'name slug').sort('-createdAt').limit(8),
    Product.find(base).select(CARD).populate('category', 'name slug').sort('-createdAt').limit(8),
    Product.find({ ...base, sold: { $gt: 0 } }).select(CARD).populate('category', 'name slug').sort('-sold').limit(8),
  ]);
  res.json({ featured, latest, bestSellers });
});

r.get('/products', async (req, res) => {
  const { q, category, min, max, sort = 'newest', page = 1, limit = 12 } = req.query;
  const f = { active: true };
  if (q) f.name = { $regex: escapeRegex(q), $options: 'i' };
  if (category) {
    const c = await Category.findOne({ slug: String(category) });
    f.category = c ? c._id : null;
  }
  if (min || max) {
    f.finalPrice = {};
    if (min && Number(min) >= 0) f.finalPrice.$gte = Number(min);
    if (max && Number(max) > 0) f.finalPrice.$lte = Number(max);
  }
  const sorts = { newest: { createdAt: -1 }, price_asc: { finalPrice: 1 }, price_desc: { finalPrice: -1 }, popular: { sold: -1, ratingAvg: -1 } };
  const lim = Math.min(48, Math.max(1, Number(limit) || 12));
  const pg = Math.max(1, Number(page) || 1);
  const [products, total] = await Promise.all([
    Product.find(f).select(CARD).populate('category', 'name slug').sort(sorts[sort] || sorts.newest).skip((pg - 1) * lim).limit(lim),
    Product.countDocuments(f),
  ]);
  res.json({ products, total, page: pg, pages: Math.ceil(total / lim) });
});

r.get('/products/:idOrSlug', async (req, res) => {
  const k = req.params.idOrSlug;
  const p = await Product.findOne({ active: true, ...(mongoose.isValidObjectId(k) ? { _id: k } : { slug: k }) }).populate('category', 'name slug');
  if (!p) fail(404, 'Product not found');
  const related = await Product.find({ active: true, category: p.category?._id, _id: { $ne: p._id } }).select(CARD).limit(4);
  res.json({ product: p, related });
});

r.get('/products/:id/reviews', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) fail(400, 'Invalid product');
  res.json({ reviews: await Review.find({ product: req.params.id }).populate('user', 'name').sort('-createdAt').limit(50) });
});

r.post('/products/:id/reviews', protect, async (req, res) => {
  const rating = Number(req.body.rating);
  if (!(rating >= 1 && rating <= 5)) fail(400, 'Rating must be between 1 and 5');
  const bought = await Order.exists({ user: req.user._id, status: { $in: ['DELIVERED', 'Delivered'] }, 'items.product': req.params.id });
  if (!bought) fail(403, 'Only verified purchasers (delivered orders) can review this product');
  await Review.findOneAndUpdate({ product: req.params.id, user: req.user._id },
    { rating, comment: String(req.body.comment || '').slice(0, 1000) }, { upsert: true, runValidators: true });
  const [agg] = await Review.aggregate([{ $match: { product: new mongoose.Types.ObjectId(req.params.id) } }, { $group: { _id: null, avg: { $avg: '$rating' }, n: { $sum: 1 } } }]);
  await Product.updateOne({ _id: req.params.id }, { ratingAvg: Math.round((agg?.avg || 0) * 10) / 10, ratingCount: agg?.n || 0 });
  res.status(201).json({ message: 'Review saved' });
});

r.post('/coupons/validate', async (req, res) => {
  const subtotal = Number(req.body.subtotal) || 0;
  const c = await findCoupon(req.body.code || '', subtotal);
  res.json({ code: c.code, percent: c.percent });
});

r.post('/reservations', protect, async (req, res) => {
  const { items, holdMinutes } = req.body;
  const reservation = await reserveStock(req.user._id, items, holdMinutes);
  res.status(201).json({ reservation });
});

r.post('/reservations/:id/release', protect, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) fail(400, 'Invalid reservation ID');
  const existing = await StockReservation.findOne({ _id: req.params.id, user: req.user._id });
  if (!existing) fail(404, 'Stock reservation not found');
  const reservation = await releaseReservation(req.params.id);
  res.json({ reservation });
});

export default r;
