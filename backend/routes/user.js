import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { body } from 'express-validator';
import mongoose from 'mongoose';
import { User, Address, Cart, Wishlist, Product } from '../models/index.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { fail } from '../utils/index.js';

const r = Router();
r.use(protect);

r.put('/profile', [body('name').trim().isLength({ min: 2 }).withMessage('Name required'),
  body('phone').matches(/^[0-9+\-\s]{8,15}$/).withMessage('Valid phone required')], validate, async (req, res) => {
  req.user.name = req.body.name; req.user.phone = req.body.phone;
  await req.user.save();
  res.json({ user: { _id: req.user._id, name: req.user.name, email: req.user.email, phone: req.user.phone, role: req.user.role } });
});

r.put('/password', [body('newPassword').isLength({ min: 8 }).withMessage('New password must be at least 8 characters')
  .matches(/\d/).withMessage('New password must contain a number')], validate, async (req, res) => {
  const u = await User.findById(req.user._id).select('+password');
  if (!(await bcrypt.compare(String(req.body.currentPassword || ''), u.password))) fail(400, 'Current password is incorrect');
  u.password = await bcrypt.hash(req.body.newPassword, 12);
  await u.save();
  res.json({ message: 'Password updated' });
});

const pick = (b) => ({ label: b.label, fullName: b.fullName, phone: b.phone, line1: b.line1, line2: b.line2, city: b.city, state: b.state, pincode: b.pincode, isDefault: !!b.isDefault });
const unsetDefaults = (user, keep) => Address.updateMany({ user, _id: { $ne: keep } }, { isDefault: false });

r.get('/addresses', async (req, res) => res.json({ addresses: await Address.find({ user: req.user._id }).sort('-isDefault -createdAt') }));
r.post('/addresses', async (req, res) => {
  const a = await Address.create({ ...pick(req.body), user: req.user._id });
  if (a.isDefault) await unsetDefaults(req.user._id, a._id);
  res.status(201).json({ address: a });
});
r.put('/addresses/:id', async (req, res) => {
  const a = await Address.findOne({ _id: req.params.id, user: req.user._id });
  if (!a) fail(404, 'Address not found');
  Object.assign(a, pick(req.body));
  await a.save();
  if (a.isDefault) await unsetDefaults(req.user._id, a._id);
  res.json({ address: a });
});
r.delete('/addresses/:id', async (req, res) => {
  await Address.deleteOne({ _id: req.params.id, user: req.user._id });
  res.json({ message: 'Address deleted' });
});

// Cart
r.get('/cart', async (req, res) => {
  const c = await Cart.findOne({ user: req.user._id }).populate('items.product', 'name slug price discountPrice finalPrice images stock active');
  res.json({ items: (c?.items || []).filter((i) => i.product && i.product.active) });
});
r.put('/cart', async (req, res) => {
  const items = (Array.isArray(req.body.items) ? req.body.items : []).slice(0, 100)
    .map((i) => ({ product: i.product, qty: Math.min(99, Math.max(1, Math.floor(Number(i.qty)) || 1)) }));
  await Cart.findOneAndUpdate({ user: req.user._id }, { items }, { upsert: true });
  res.json({ message: 'Cart saved' });
});

// Wishlist
r.get('/wishlist', async (req, res) => {
  const w = await Wishlist.findOne({ user: req.user._id }).populate('products', 'name slug price discountPrice finalPrice images stock ratingAvg ratingCount active');
  res.json({ products: (w?.products || []).filter((p) => p && p.active) });
});
r.post('/wishlist/:productId', async (req, res) => {
  const w = (await Wishlist.findOne({ user: req.user._id })) || new Wishlist({ user: req.user._id, products: [] });
  const id = req.params.productId;
  const has = w.products.some((p) => String(p) === id);
  w.products = has ? w.products.filter((p) => String(p) !== id) : [...w.products, id];
  await w.save();
  res.json({ added: !has });
});

// View History
r.post('/history', async (req, res) => {
  const productId = String(req.body.productId || req.body.product || '');
  if (!mongoose.isValidObjectId(productId)) fail(400, 'Invalid product ID');

  const product = await Product.findOne({ _id: productId, active: true }).select('_id category').lean();
  if (!product) fail(404, 'Product not found');

  await User.updateOne(
    { _id: req.user._id },
    { $pull: { recentViews: { product: product._id } } }
  );
  const updated = await User.findByIdAndUpdate(
    req.user._id,
    {
      $push: {
        recentViews: {
          $each: [{ product: product._id, category: product.category, viewedAt: new Date() }],
          $position: 0,
          $slice: 20,
        },
      },
    },
    { new: true, select: 'recentViews' }
  ).lean();

  res.status(201).json({ recentViews: updated?.recentViews || [] });
});

export default r;
