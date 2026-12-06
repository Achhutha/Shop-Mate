import mongoose from 'mongoose';
import { slugify } from '../utils/index.js';

const { Schema, model } = mongoose;
const T = { timestamps: true };
const ref = (m, extra = {}) => ({ type: Schema.Types.ObjectId, ref: m, ...extra });

export const User = model('User', new Schema({
  name: { type: String, required: [true, 'Name is required'], trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  phone: { type: String, required: true, trim: true },
  password: { type: String, required: true, select: false },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  isVerified: { type: Boolean, default: false },
  isBlocked: { type: Boolean, default: false },
  recentViews: [{
    product: ref('Product'),
    category: ref('Category'),
    viewedAt: { type: Date, default: Date.now },
    _id: false,
  }],
}, T));

export const Address = model('Address', new Schema({
  user: ref('User', { required: true, index: true }),
  label: { type: String, default: 'Home' },
  fullName: { type: String, required: [true, 'Full name is required'] },
  phone: { type: String, required: [true, 'Phone is required'] },
  line1: { type: String, required: [true, 'Address line is required'] },
  line2: String,
  city: { type: String, required: [true, 'City is required'] },
  state: { type: String, required: [true, 'State is required'] },
  pincode: { type: String, required: [true, 'Pincode is required'] },
  isDefault: { type: Boolean, default: false },
}, T));

const otpSchema = new Schema({
  email: { type: String, required: true, lowercase: true },
  purpose: { type: String, enum: ['verify', 'reset'], required: true },
  otpHash: { type: String, required: true },
  expiresAt: { type: Date, required: true },
  attempts: { type: Number, default: 0 },
  lastSentAt: { type: Date, default: Date.now },
}, T);
otpSchema.index({ email: 1, purpose: 1 }, { unique: true });
otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const OTP = model('OTPVerification', otpSchema);

const categorySchema = new Schema({
  name: { type: String, required: [true, 'Category name is required'], unique: true, trim: true },
  slug: { type: String, unique: true },
  image: String,
}, T);
categorySchema.pre('validate', function (next) { if (this.name) this.slug = slugify(this.name); next(); });
export const Category = model('Category', categorySchema);

const productSchema = new Schema({
  name: { type: String, required: [true, 'Product name is required'], trim: true },
  slug: { type: String, unique: true, index: true },
  description: { type: String, required: [true, 'Description is required'] },
  specifications: [{ key: String, value: String, _id: false }],
  price: { type: Number, required: [true, 'Price is required'], min: [0, 'Price cannot be negative'] },
  discountPrice: { type: Number, default: 0, min: 0 },
  finalPrice: { type: Number, index: true },
  stock: { type: Number, required: true, min: [0, 'Stock cannot be negative'], default: 0 },
  reservedStock: { type: Number, default: 0, min: 0 },
  images: {
    type: [String],
    validate: {
      validator: (arr) =>
        Array.isArray(arr) &&
        arr.every((u) => typeof u === 'string' && !u.startsWith('data:') && (/^https:\/\//i.test(u) || /^\/uploads\//.test(u))),
      message: 'Product images must be valid https:// URLs (base64 data URIs are not allowed)',
    },
  },
  category: ref('Category', { required: [true, 'Category is required'], index: true }),
  featured: { type: Boolean, default: false },
  active: { type: Boolean, default: true },
  sold: { type: Number, default: 0 },
  ratingAvg: { type: Number, default: 0 },
  ratingCount: { type: Number, default: 0 },
}, T);
productSchema.pre('validate', async function (next) {
  if (this.discountPrice && this.discountPrice >= this.price) this.invalidate('discountPrice', 'Discount price must be lower than price');
  this.finalPrice = this.discountPrice > 0 && this.discountPrice < this.price ? this.discountPrice : this.price;
  if (this.isNew || this.isModified('name')) {
    const base = slugify(this.name) || 'product';
    let slug = base, n = 1;
    while (await mongoose.models.Product.exists({ slug, _id: { $ne: this._id } })) slug = `${base}-${++n}`;
    this.slug = slug;
  }
  next();
});
productSchema.index({ createdAt: -1 });
export const Product = model('Product', productSchema);

export const Cart = model('Cart', new Schema({
  user: ref('User', { required: true, unique: true }),
  items: [{ product: ref('Product'), qty: { type: Number, min: 1, default: 1 }, _id: false }],
}, T));

export const Wishlist = model('Wishlist', new Schema({
  user: ref('User', { required: true, unique: true }),
  products: [ref('Product')],
}, T));

export const ORDER_STATUSES = [
  'PENDING_PAYMENT',
  'PAID',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
  'EXPIRED',
  'REFUNDED',
];
export const STATUSES = ORDER_STATUSES;

const orderSchema = new Schema({
  user: ref('User', { required: true, index: true }),
  items: [{ product: ref('Product'), name: String, image: String, price: Number, qty: Number, _id: false }],
  shippingAddress: { fullName: String, phone: String, line1: String, line2: String, city: String, state: String, pincode: String },
  subtotal: Number, discount: { type: Number, default: 0 }, shipping: { type: Number, default: 0 }, total: Number,
  coupon: String,
  paymentMethod: { type: String, enum: ['COD', 'Razorpay'], default: 'COD' },
  paymentStatus: { type: String, enum: ['Pending', 'Paid', 'Failed', 'Refund Pending', 'Refunded'], default: 'Pending' },
  razorpayOrderId: { type: String, index: true },
  razorpayPaymentId: { type: String, index: true },
  paidAt: Date,
  reservation: ref('StockReservation', { index: true }),
  status: { type: String, enum: ORDER_STATUSES, default: 'PENDING_PAYMENT', index: true },
  trackingNote: String,
  history: [{ status: String, at: { type: Date, default: Date.now }, _id: false }],
  stateHistory: {
    type: [{
      from: { type: String, default: null },
      to: { type: String, required: true },
      reason: String,
      source: { type: String, default: 'system' },
      changedAt: { type: Date, default: Date.now },
      _id: false,
    }],
    default: [],
  },
}, T);
orderSchema.index({ createdAt: -1 });
export const Order = model('Order', orderSchema);

const webhookEventSchema = new Schema({
  eventId: { type: String, required: true, unique: true, index: true },
  provider: { type: String, required: true, default: 'razorpay' },
  eventType: { type: String, required: true },
  processedAt: { type: Date, default: Date.now },
  status: { type: String, enum: ['PROCESSING', 'PROCESSED', 'FAILED'], default: 'PROCESSING' },
  error: String,
}, T);
export const WebhookEvent = model('WebhookEvent', webhookEventSchema);

const auditLogSchema = new Schema({
  user: ref('User', { index: true }),
  action: { type: String, required: true, index: true },
  resource: { type: String, required: true, index: true },
  resourceId: { type: String, index: true },
  details: {
    before: Schema.Types.Mixed,
    after: Schema.Types.Mixed,
    meta: Schema.Types.Mixed,
  },
  ipAddress: String,
  userAgent: String,
  timestamp: { type: Date, default: Date.now, index: true },
}, T);
auditLogSchema.index({ resource: 1, timestamp: -1 });
auditLogSchema.index({ action: 1, timestamp: -1 });
export const AuditLog = model('AuditLog', auditLogSchema);

const stockReservationSchema = new Schema({
  user: ref('User', { required: true, index: true }),
  order: ref('Order'),
  items: [{ product: ref('Product'), qty: Number, _id: false }],
  status: { type: String, enum: ['ACTIVE', 'CONSUMED', 'RELEASED', 'EXPIRED'], default: 'ACTIVE', index: true },
  expiresAt: { type: Date, required: true, index: true },
}, T);
export const StockReservation = model('StockReservation', stockReservationSchema);

const reviewSchema = new Schema({
  product: ref('Product', { required: true, index: true }),
  user: ref('User', { required: true }),
  rating: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, trim: true, maxlength: 1000 },
}, T);
reviewSchema.index({ product: 1, user: 1 }, { unique: true });
export const Review = model('Review', reviewSchema);

export const Coupon = model('Coupon', new Schema({
  code: { type: String, required: [true, 'Coupon code is required'], unique: true, uppercase: true, trim: true },
  percent: { type: Number, required: true, min: [1, 'Percent must be 1-90'], max: [90, 'Percent must be 1-90'] },
  minOrder: { type: Number, default: 0 },
  expiresAt: { type: Date, required: [true, 'Expiry date is required'] },
  usageLimit: { type: Number, default: 0 },
  used: { type: Number, default: 0 },
  active: { type: Boolean, default: true },
}, T));

export const Setting = model('Setting', new Schema({
  key: { type: String, default: 'store', unique: true },
  storeName: { type: String, default: 'Shopmate' },
  tagline: { type: String, default: 'Everything you love, delivered.' },
  email: { type: String, default: 'support@shopmate.example' },
  phone: { type: String, default: '+91 90000 00000' },
  address: { type: String, default: 'Bengaluru, India' },
  shippingCharge: { type: Number, default: 49 },
  freeShippingAbove: { type: Number, default: 999 },
  promoText: { type: String, default: 'Free shipping on orders above ₹999' },
  banners: [{ title: String, subtitle: String, image: String, link: String }],
}, T));
