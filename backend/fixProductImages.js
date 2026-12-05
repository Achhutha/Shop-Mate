import 'dotenv/config';
import mongoose from 'mongoose';
import connectDB from './config/db.js';
import { Product } from './models/index.js';

const DUMMYJSON_URL = 'https://dummyjson.com/products?limit=200';
const U = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1000&q=80`;

async function fetchDummyMap() {
  const res = await fetch(DUMMYJSON_URL, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`DummyJSON fetch failed: HTTP ${res.status}`);
  const data = await res.json();
  return new Map((data.products || []).map((p) => [p.title.toLowerCase(), p]));
}

function dummyImgs(dummyMap, title) {
  const item = dummyMap.get(title.toLowerCase());
  if (!item) return [];
  const urls = [];
  if (item.thumbnail && /^https:\/\//.test(item.thumbnail)) urls.push(item.thumbnail);
  if (Array.isArray(item.images)) {
    for (const u of item.images) {
      if (typeof u === 'string' && /^https:\/\//.test(u) && !urls.includes(u)) urls.push(u);
    }
  }
  return urls.slice(0, 4);
}

async function isUrlReachable(url) {
  if (typeof url !== 'string' || !/^https:\/\//i.test(url)) return false;
  try {
    let res = await fetch(url, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(8000) });
    if (res.status === 405 || res.status === 403) {
      res = await fetch(url, { method: 'GET', redirect: 'follow', signal: AbortSignal.timeout(8000) });
    }
    return res.ok;
  } catch {
    return false;
  }
}

function buildReplacementMap(dummyMap) {
  return {
    'Wireless Noise-Cancelling Headphones': dummyImgs(dummyMap, 'Apple AirPods Max Silver'),
    'Smart Fitness Watch': dummyImgs(dummyMap, 'Apple Watch Series 4 Gold'),
    'Portable Bluetooth Speaker': dummyImgs(dummyMap, 'Apple HomePod Mini Cosmic Grey'),
    'Mechanical Gaming Keyboard': [U('photo-1587829741301-dc798b83add3')],
    'Classic Denim Jacket': [U('photo-1576995853123-5a10305d93c0')],
    'Running Sneakers': dummyImgs(dummyMap, 'Sports Sneakers Off White & Red'),
    'Leather Wallet': [U('photo-1627123424574-724758594e93')],
    'Non-Stick Cookware Set': [
      ...dummyImgs(dummyMap, 'Pan').slice(0, 1),
      ...dummyImgs(dummyMap, 'Silver Pot With Glass Cap').slice(0, 1),
    ],
    'Electric Kettle 1.8L': [U('photo-1594213114663-d94db9b17125')],
    'Vitamin C Face Serum': [U('photo-1620916566398-39f1143ab7be')],
    'Yoga Mat Pro': [U('photo-1601925260368-ae2f83cf8b7f')],
    'Adjustable Dumbbell Set': [U('photo-1583454110551-21f2fa2afe61')],
    'Atomic Habits (Paperback)': ['https://covers.openlibrary.org/b/isbn/9780735211292-L.jpg'],
    'The Psychology of Money': ['https://covers.openlibrary.org/b/isbn/9780857197689-L.jpg'],
    'Hardcover Dotted Bullet Journal Notebook (A5, 120 GSM)': [U('photo-1531346878377-a5be20888e57')],
    'Fine-Point Gel Pen & Highlighter Study Set (Pack of 12)': [U('photo-1583485088034-697b5bc54ccd')],
  };
}

function needsReplacement(images) {
  if (!Array.isArray(images) || images.length === 0) return true;
  return images.some((u) => typeof u !== 'string' || !/^https:\/\//i.test(u) || u.includes('picsum.photos'));
}

async function run() {
  await connectDB();

  const products = await Product.find().populate('category', 'name').sort('createdAt');
  console.log(`\n=== AUDIT: ${products.length} PRODUCTS IN MONGODB ===`);
  for (const p of products) {
    console.log(`- [${p._id}] ${p.name} (${p.category?.name || 'Uncategorized'}) -> ${JSON.stringify(p.images)}`);
  }

  const dummyMap = await fetchDummyMap();
  const replacements = buildReplacementMap(dummyMap);

  const updates = [];
  for (const p of products) {
    const candidate = replacements[p.name];
    if (!needsReplacement(p.images) && !candidate) continue;
    if (!candidate || candidate.length === 0) continue;

    // Only update if current images are placeholder/invalid or differ from verified replacement
    if (!needsReplacement(p.images)) continue;

    const verified = [];
    for (const url of candidate) {
      if (await isUrlReachable(url)) verified.push(url);
    }
    if (verified.length === 0) {
      console.warn(`! Skipping "${p.name}": no reachable replacement URLs`);
      continue;
    }

    const before = [...p.images];
    p.images = verified;
    await p.save();
    updates.push({ id: String(p._id), name: p.name, category: p.category?.name, before, after: verified });
  }

  console.log(`\n=== UPDATED ${updates.length} PRODUCTS (BEFORE -> AFTER) ===`);
  for (const u of updates) {
    console.log(`\n* ${u.name} [${u.id}] (${u.category})`);
    console.log(`  BEFORE: ${JSON.stringify(u.before)}`);
    console.log(`  AFTER:  ${JSON.stringify(u.after)}`);
  }

  await mongoose.disconnect();
}

run().catch(async (err) => {
  console.error('fixProductImages failed:', err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
