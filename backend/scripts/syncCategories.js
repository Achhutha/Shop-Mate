import 'dotenv/config';
import mongoose from 'mongoose';
import connectDB from '../config/db.js';
import { Category, Product, Setting } from '../models/index.js';

const DUMMYJSON_URL = 'https://dummyjson.com/products?limit=200';
const U = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1000&q=80`;

const MERGE_MAP = [
  { from: 'Books', to: 'Books & Stationery' },
  { from: 'Fashion', to: 'Fashion & Footwear' },
];

const ALL_CATEGORIES = [
  'Electronics',
  'Fashion & Footwear',
  'Home & Kitchen',
  'Beauty',
  'Sports & Fitness',
  'Books & Stationery',
  'Mobiles & Accessories',
  'Laptops & Computers',
  'Audio & Wearables',
  'Gaming',
  'Grocery & Essentials',
  'Bags & Luggage',
];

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

function buildNewCategoryProducts(dummyMap) {
  return [
    // Mobiles & Accessories
    {
      name: 'Apple iPhone 13 Pro (256GB)',
      category: 'Mobiles & Accessories',
      description: '6.1-inch Super Retina XDR ProMotion display with A15 Bionic chip and pro triple-camera system. Built for mobile photography, 5G streaming, and smooth multitasking.',
      price: 74999,
      discountPrice: 64999,
      stock: 16,
      ratingAvg: 4.8,
      ratingCount: 142,
      featured: true,
      images: dummyImgs(dummyMap, 'iPhone 13 Pro'),
      specifications: [
        { key: 'Brand', value: 'Apple' },
        { key: 'Storage', value: '256GB' },
        { key: 'Display', value: '6.1-inch Super Retina XDR' },
        { key: 'Tags', value: 'mobile, smartphone, iphone, 5g, camera' },
      ],
    },
    {
      name: 'Apple MagSafe Wireless Battery Pack',
      category: 'Mobiles & Accessories',
      description: 'Compact snap-on magnetic wireless power bank that charges compatible smartphones effortlessly on the go. Slim pocketable design ideal for travel and college commutes.',
      price: 5999,
      discountPrice: 4499,
      stock: 40,
      ratingAvg: 4.5,
      ratingCount: 64,
      featured: false,
      images: dummyImgs(dummyMap, 'Apple MagSafe Battery Pack'),
      specifications: [
        { key: 'Brand', value: 'Apple' },
        { key: 'Type', value: 'Magnetic Wireless Power Bank' },
        { key: 'Tags', value: 'charger, powerbank, magsafe, mobile accessory' },
      ],
    },
    {
      name: 'Oppo F19 Pro Plus 5G Smartphone',
      category: 'Mobiles & Accessories',
      description: 'Slim 5G smartphone with AMOLED display, 48MP AI quad camera, and 50W fast-charging battery. Great value for everyday streaming, gaming, and social media.',
      price: 21999,
      discountPrice: 17999,
      stock: 28,
      ratingAvg: 4.4,
      ratingCount: 87,
      featured: false,
      images: dummyImgs(dummyMap, 'Oppo F19 Pro Plus'),
      specifications: [
        { key: 'Brand', value: 'Oppo' },
        { key: 'Storage', value: '128GB, 8GB RAM' },
        { key: 'Battery', value: '4310mAh with 50W Flash Charge' },
        { key: 'Tags', value: 'mobile, smartphone, 5g, android, budget' },
      ],
    },

    // Laptops & Computers
    {
      name: 'Apple MacBook Pro 14-Inch Space Grey',
      category: 'Laptops & Computers',
      description: 'Pro-grade 14-inch Liquid Retina XDR laptop with high-speed unified memory and all-day battery life. Engineered for software development, video editing, and heavy multitasking.',
      price: 149999,
      discountPrice: 134999,
      stock: 10,
      ratingAvg: 4.9,
      ratingCount: 76,
      featured: true,
      images: dummyImgs(dummyMap, 'Apple MacBook Pro 14 Inch Space Grey'),
      specifications: [
        { key: 'Brand', value: 'Apple' },
        { key: 'Display', value: '14.2-inch Liquid Retina XDR' },
        { key: 'RAM & Storage', value: '16GB Unified, 512GB SSD' },
        { key: 'Tags', value: 'laptop, macbook, programming, computer, pro' },
      ],
    },
    {
      name: 'Asus Zenbook Pro Dual-Screen Laptop',
      category: 'Laptops & Computers',
      description: 'Innovative dual-screen creator laptop with secondary ScreenPad Plus touchscreen for timelines, code editors, and reference windows. Built for developers and designers.',
      price: 109999,
      discountPrice: 94999,
      stock: 12,
      ratingAvg: 4.7,
      ratingCount: 49,
      featured: false,
      images: dummyImgs(dummyMap, 'Asus Zenbook Pro Dual Screen Laptop'),
      specifications: [
        { key: 'Brand', value: 'Asus' },
        { key: 'Display', value: 'Dual 4K OLED Touch' },
        { key: 'RAM & Storage', value: '16GB RAM, 1TB SSD' },
        { key: 'Tags', value: 'laptop, asus, dual screen, programming, creator' },
      ],
    },

    // Audio & Wearables
    {
      name: 'Apple AirPods True Wireless Earbuds',
      category: 'Audio & Wearables',
      description: 'True wireless earbuds with effortless pairing, crisp voice pickup for online classes, and compact charging case delivering 24 hours of listening.',
      price: 12999,
      discountPrice: 9999,
      stock: 35,
      ratingAvg: 4.7,
      ratingCount: 194,
      featured: true,
      images: dummyImgs(dummyMap, 'Apple Airpods'),
      specifications: [
        { key: 'Brand', value: 'Apple' },
        { key: 'Connectivity', value: 'Bluetooth True Wireless' },
        { key: 'Battery', value: '24 hours with Charging Case' },
        { key: 'Tags', value: 'earbuds, audio, wireless, airpods, calling' },
      ],
    },
    {
      name: 'Amazon Echo Plus Smart Speaker',
      category: 'Audio & Wearables',
      description: '360-degree room-filling smart speaker with built-in Zigbee smart home hub and far-field voice recognition. Ideal for music, alarms, and hands-free room control.',
      price: 8999,
      discountPrice: 6999,
      stock: 25,
      ratingAvg: 4.5,
      ratingCount: 110,
      featured: false,
      images: dummyImgs(dummyMap, 'Amazon Echo Plus'),
      specifications: [
        { key: 'Brand', value: 'Amazon' },
        { key: 'Audio', value: '360° Dolby Processing' },
        { key: 'Tags', value: 'speaker, smart speaker, audio, alexa' },
      ],
    },
    {
      name: 'Classic Brown Leather Strap Analog Watch',
      category: 'Audio & Wearables',
      description: 'Minimalist stainless-steel dial wristwatch paired with a stitched genuine brown leather strap. Suitable for office wear, formal events, and everyday styling.',
      price: 3499,
      discountPrice: 2499,
      stock: 42,
      ratingAvg: 4.4,
      ratingCount: 53,
      featured: false,
      images: dummyImgs(dummyMap, 'Brown Leather Belt Watch'),
      specifications: [
        { key: 'Strap', value: 'Genuine Brown Leather' },
        { key: 'Movement', value: 'Precision Quartz' },
        { key: 'Tags', value: 'watch, wearable, analog, leather' },
      ],
    },

    // Gaming
    {
      name: 'Ergonomic RGB Wireless Gaming Mouse',
      category: 'Gaming',
      description: 'Lightweight 16,000 DPI optical gaming mouse with programmable side buttons, low-latency 2.4GHz wireless receiver, and subtle RGB underglow.',
      price: 2499,
      discountPrice: 1799,
      stock: 45,
      ratingAvg: 4.6,
      ratingCount: 118,
      featured: true,
      images: [U('photo-1527814050087-3793815479db')],
      specifications: [
        { key: 'Brand', value: 'HyperClick' },
        { key: 'Sensor', value: '16,000 DPI Optical' },
        { key: 'Connectivity', value: '2.4GHz Wireless & USB-C' },
        { key: 'Tags', value: 'gaming, mouse, wireless, rgb, esports' },
      ],
    },
    {
      name: '24-Inch 144Hz Full HD Gaming Monitor',
      category: 'Gaming',
      description: 'Fast 144Hz IPS gaming monitor with 1ms response time, Adaptive-Sync support, and ultra-thin bezels for smooth competitive gameplay and coding setups.',
      price: 13999,
      discountPrice: 11499,
      stock: 19,
      ratingAvg: 4.7,
      ratingCount: 81,
      featured: false,
      images: [U('photo-1593305841991-05c297ba4575')],
      specifications: [
        { key: 'Display', value: '24-inch FHD IPS 144Hz' },
        { key: 'Response Time', value: '1ms MPRT' },
        { key: 'Tags', value: 'gaming, monitor, 144hz, display, setup' },
      ],
    },

    // Grocery & Essentials
    {
      name: 'Nescafe Classic Instant Coffee Jar (200g)',
      category: 'Grocery & Essentials',
      description: 'Rich medium-dark roast instant coffee crafted from handpicked Robusta beans. Perfect for morning fuel, late-night study sessions, and home office breaks.',
      price: 599,
      discountPrice: 499,
      stock: 90,
      ratingAvg: 4.7,
      ratingCount: 215,
      featured: false,
      images: dummyImgs(dummyMap, 'Nescafe Coffee'),
      specifications: [
        { key: 'Brand', value: 'Nescafe' },
        { key: 'Weight', value: '200 g' },
        { key: 'Tags', value: 'coffee, grocery, essentials, pantry' },
      ],
    },
    {
      name: 'Pure Raw Multiflora Honey Jar (500g)',
      category: 'Grocery & Essentials',
      description: 'Unprocessed natural multiflora honey packed in an airtight glass jar with zero added sugar. Ideal for tea, breakfast oats, and healthy daily nutrition.',
      price: 449,
      discountPrice: 349,
      stock: 70,
      ratingAvg: 4.6,
      ratingCount: 94,
      featured: false,
      images: dummyImgs(dummyMap, 'Honey Jar'),
      specifications: [
        { key: 'Weight', value: '500 g' },
        { key: 'Type', value: 'Pure Raw Multiflora' },
        { key: 'Tags', value: 'honey, grocery, organic, essentials' },
      ],
    },
    {
      name: 'Whey Isolate Protein Powder (1kg)',
      category: 'Grocery & Essentials',
      description: 'Fast-absorbing 24g protein-per-scoop whey isolate blend with BCAAs for post-workout recovery and daily fitness nutrition.',
      price: 2499,
      discountPrice: 1999,
      stock: 35,
      ratingAvg: 4.5,
      ratingCount: 130,
      featured: false,
      images: dummyImgs(dummyMap, 'Protein Powder'),
      specifications: [
        { key: 'Weight', value: '1 kg' },
        { key: 'Protein', value: '24g per serving' },
        { key: 'Tags', value: 'protein, fitness, nutrition, grocery' },
      ],
    },

    // Bags & Luggage
    {
      name: 'Structured Leather Tote Handbag',
      category: 'Bags & Luggage',
      description: 'Spacious structured leather handbag with reinforced top handles, zippered main compartment, and interior pockets for daily office or weekend essentials.',
      price: 3999,
      discountPrice: 2999,
      stock: 24,
      ratingAvg: 4.6,
      ratingCount: 68,
      featured: false,
      images: dummyImgs(dummyMap, "Heshe Women's Leather Bag"),
      specifications: [
        { key: 'Brand', value: 'Heshe' },
        { key: 'Material', value: 'Split Cow Leather' },
        { key: 'Tags', value: 'bag, handbag, tote, luggage, travel' },
      ],
    },
    {
      name: 'Classic Blue Everyday Shoulder Bag',
      category: 'Bags & Luggage',
      description: 'Lightweight everyday shoulder bag with smooth zipper closure and detachable crossbody strap. Designed for effortless organization during travel and city errands.',
      price: 2499,
      discountPrice: 1899,
      stock: 30,
      ratingAvg: 4.4,
      ratingCount: 44,
      featured: false,
      images: dummyImgs(dummyMap, "Blue Women's Handbag"),
      specifications: [
        { key: 'Color', value: 'Classic Blue' },
        { key: 'Style', value: 'Shoulder & Crossbody' },
        { key: 'Tags', value: 'bag, shoulder bag, travel, luggage' },
      ],
    },
  ];
}

async function syncCategories() {
  await connectDB();

  // 1. Ensure all target categories exist
  const catDocs = {};
  for (const name of ALL_CATEGORIES) {
    let cat = await Category.findOne({ name });
    if (!cat) cat = await Category.create({ name });
    catDocs[name] = cat;
  }

  // 2. Merge duplicate categories (Books -> Books & Stationery, Fashion -> Fashion & Footwear)
  for (const { from, to } of MERGE_MAP) {
    const oldCat = await Category.findOne({ name: from });
    const targetCat = catDocs[to];
    if (oldCat && targetCat && String(oldCat._id) !== String(targetCat._id)) {
      const moved = await Product.updateMany({ category: oldCat._id }, { $set: { category: targetCat._id } });
      await Category.deleteOne({ _id: oldCat._id });
      console.log(`Merged "${from}" -> "${to}": moved ${moved.modifiedCount} product(s) and deleted "${from}".`);
    }
  }

  // Update banner links if pointing to /products?category=fashion
  const settings = await Setting.findOne({ key: 'store' });
  if (settings?.banners?.length) {
    let changed = false;
    for (const b of settings.banners) {
      if (b.link === '/products?category=fashion') {
        b.link = '/products?category=fashion-footwear';
        changed = true;
      }
    }
    if (changed) await settings.save();
  }

  // 3. Seed realistic products for the newly added categories
  const dummyMap = await fetchDummyMap();
  const newProducts = buildNewCategoryProducts(dummyMap);
  let created = 0;
  let updated = 0;

  for (const item of newProducts) {
    const payload = {
      ...item,
      category: catDocs[item.category]._id,
      active: true,
    };
    const existing = await Product.findOne({ name: item.name });
    if (existing) {
      Object.assign(existing, payload);
      await existing.save();
      updated += 1;
    } else {
      await Product.create(payload);
      created += 1;
    }
  }

  console.log(`Synced ${ALL_CATEGORIES.length} categories; products for new categories: ${created} created, ${updated} updated.`);

  const finalCats = await Category.find().sort('name').lean();
  for (const c of finalCats) {
    const n = await Product.countDocuments({ category: c._id, active: true });
    console.log(`- ${c.name} (${c.slug}): ${n} products`);
  }

  await mongoose.disconnect();
}

syncCategories().catch(async (err) => {
  console.error('syncCategories failed:', err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
