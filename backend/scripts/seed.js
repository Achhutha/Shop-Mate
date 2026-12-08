import 'dotenv/config';
import mongoose from 'mongoose';
import connectDB from '../config/db.js';
import { Category, Product, Coupon, Setting } from '../models/index.js';

await connectDB();
const cats = ['Electronics', 'Fashion & Footwear', 'Home & Kitchen', 'Beauty', 'Sports & Fitness', 'Books & Stationery'];
const catDocs = {};
for (const name of cats) catDocs[name] = (await Category.findOne({ name })) || (await Category.create({ name }));

const img = (s) => `https://picsum.photos/seed/${s}/700/700`;
const P = (name, cat, price, disc, stock, featured, desc, specs) => ({ name, category: cat, price, discountPrice: disc, stock, featured, description: desc, specifications: specs.map(([key, value]) => ({ key, value })), images: [img(name.replace(/\W+/g, '')), img(name.replace(/\W+/g, '') + '2')] });
const products = [
  P('Wireless Noise-Cancelling Headphones', 'Electronics', 7999, 5999, 40, true, 'Over-ear Bluetooth headphones with active noise cancellation and 30-hour battery life.', [['Battery', '30 hours'], ['Connectivity', 'Bluetooth 5.3'], ['Weight', '250 g']]),
  P('Smart Fitness Watch', 'Electronics', 4999, 3499, 60, true, 'AMOLED display, heart-rate tracking, GPS and 7-day battery.', [['Display', '1.4" AMOLED'], ['Water resistance', '5 ATM']]),
  P('Portable Bluetooth Speaker', 'Electronics', 2499, 1799, 80, false, 'Waterproof speaker with deep bass and 12-hour playtime.', [['Playtime', '12 hours'], ['Rating', 'IPX7']]),
  P('Mechanical Gaming Keyboard', 'Electronics', 3999, 0, 25, false, 'Hot-swappable mechanical keyboard with RGB lighting.', [['Switches', 'Red linear'], ['Layout', '87-key']]),
  P('Classic Denim Jacket', 'Fashion & Footwear', 2999, 1999, 35, true, 'Timeless medium-wash denim jacket with a comfortable relaxed fit.', [['Material', '100% cotton'], ['Fit', 'Regular']]),
  P('Running Sneakers', 'Fashion & Footwear', 3499, 2799, 50, true, 'Lightweight breathable sneakers with cushioned soles.', [['Upper', 'Mesh'], ['Sole', 'EVA foam']]),
  P('Leather Wallet', 'Fashion & Footwear', 1299, 0, 100, false, 'Slim genuine-leather wallet with RFID protection.', [['Material', 'Genuine leather'], ['Card slots', '8']]),
  P('Non-Stick Cookware Set', 'Home & Kitchen', 3999, 2999, 30, true, '5-piece induction-friendly non-stick cookware set.', [['Pieces', '5'], ['Coating', 'PFOA-free']]),
  P('Electric Kettle 1.8L', 'Home & Kitchen', 1499, 999, 70, false, 'Stainless-steel kettle with auto shut-off and boil-dry protection.', [['Capacity', '1.8 L'], ['Power', '1500 W']]),
  P('Vitamin C Face Serum', 'Beauty', 799, 599, 90, false, 'Brightening serum with 15% Vitamin C and hyaluronic acid.', [['Volume', '30 ml'], ['Skin type', 'All']]),
  P('Yoga Mat Pro', 'Sports & Fitness', 1499, 1099, 4, true, 'Extra-thick 6mm anti-slip yoga mat with carry strap.', [['Thickness', '6 mm'], ['Size', '183 x 61 cm']]),
  P('Adjustable Dumbbell Set', 'Sports & Fitness', 5999, 4999, 15, false, 'Adjustable 2–20 kg dumbbell pair for home workouts.', [['Range', '2–20 kg'], ['Material', 'Cast iron + rubber']]),
  P('Atomic Habits (Paperback)', 'Books & Stationery', 699, 499, 120, true, 'A practical guide to building good habits and breaking bad ones.', [['Author', 'James Clear'], ['Pages', '320']]),
  P('The Psychology of Money', 'Books & Stationery', 499, 399, 110, false, 'Timeless lessons on wealth, greed and happiness.', [['Author', 'Morgan Housel'], ['Pages', '256']]),
];
for (const p of products) {
  const cat = catDocs[p.category];
  const ex = await Product.findOne({ name: p.name });
  if (ex) continue;
  await Product.create({ ...p, category: cat._id });
}
const exp = new Date(); exp.setFullYear(exp.getFullYear() + 1);
if (!(await Coupon.exists({ code: 'WELCOME10' }))) await Coupon.create({ code: 'WELCOME10', percent: 10, minOrder: 500, expiresAt: exp, usageLimit: 0 });
const s = (await Setting.findOne({ key: 'store' })) || (await Setting.create({ key: 'store' }));
if (!s.banners.length) {
  s.banners = [
    { title: 'Big Savings on Electronics', subtitle: 'Up to 30% off top gadgets', image: img('banner1') + '?blur=0', link: '/products?category=electronics' },
    { title: 'New Season Fashion', subtitle: 'Fresh styles for every day', image: img('banner2'), link: '/products?category=fashion-footwear' },
  ];
  await s.save();
}
console.log(`Seeded ${cats.length} categories, ${products.length} products, coupon WELCOME10 (10% off, min ₹500)`);
await mongoose.disconnect();
