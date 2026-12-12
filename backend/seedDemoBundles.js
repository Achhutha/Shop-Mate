import 'dotenv/config';
import mongoose from 'mongoose';
import { Category, Product } from './models/index.js';
import { slugify } from './utils/index.js';

const DEMO_PRODUCTS = [
  {
    name: 'Keychron K2 Wireless Mechanical Keyboard',
    categoryName: 'Electronics',
    brand: 'Keychron',
    price: 6499,
    originalPrice: 8499,
    rating: 4.8,
    stock: 40,
    tags: ['keyboard', 'mechanical', 'coding', 'wfh', 'desk'],
    description:
      'Compact 75% wireless mechanical keyboard with hot-swappable tactile switches, dual-mode Bluetooth 5.1 & USB-C connectivity, and Mac/Windows keycaps built for coding and WFH setups.',
    image: 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=1000&q=80',
  },
  {
    name: 'Logitech MX Master 3S Wireless Mouse',
    categoryName: 'Electronics',
    brand: 'Logitech',
    price: 2999,
    originalPrice: 3999,
    rating: 4.9,
    stock: 45,
    tags: ['mouse', 'wireless', 'coding', 'wfh', 'ergonomic'],
    description:
      'Ergonomic wireless productivity mouse featuring an 8000 DPI Darkfield sensor, ultra-quiet clicks, MagSpeed electromagnetic scroll wheel, and multi-device Flow support.',
    image: 'https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?auto=format&fit=crop&w=1000&q=80',
  },
  {
    name: 'Sony WH-CH720N Noise Cancelling Headphones',
    categoryName: 'Audio & Wearables',
    brand: 'Sony',
    price: 4999,
    originalPrice: 6999,
    rating: 4.7,
    stock: 35,
    tags: ['headphones', 'anc', 'noise-cancelling', 'audio', 'travel', 'wfh'],
    description:
      'Lightweight over-ear wireless headphones with Integrated Processor V1 Active Noise Cancellation, 35-hour battery life, multipoint Bluetooth, and crystal-clear call quality.',
    image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=1000&q=80',
  },
  {
    name: 'Noise ColorFit Pro 5 AMOLED Smartwatch',
    categoryName: 'Audio & Wearables',
    brand: 'Noise',
    price: 2499,
    originalPrice: 3999,
    rating: 4.6,
    stock: 50,
    tags: ['smartwatch', 'fitness', 'student', 'running', 'wearable'],
    description:
      '1.85-inch AMOLED display smartwatch with Bluetooth calling, 100+ sports modes, 24/7 heart-rate & SpO2 tracking, and 7-day battery life for students and runners.',
    image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=1000&q=80',
  },
  {
    name: 'OnePlus Buds 3 TWS ANC Earbuds',
    categoryName: 'Audio & Wearables',
    brand: 'OnePlus',
    price: 3299,
    originalPrice: 4499,
    rating: 4.8,
    stock: 55,
    tags: ['earbuds', 'tws', 'anc', 'audio', 'student'],
    description:
      'Dual-driver TWS earbuds with 49dB Adaptive Noise Cancellation, LHDC 5.0 Hi-Res audio, IP55 sweat resistance, and up to 44 hours total playback with fast charging.',
    image: 'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=1000&q=80',
  },
  {
    name: 'American Tourister 32L Laptop Backpack',
    categoryName: 'Bags & Luggage',
    brand: 'American Tourister',
    price: 1399,
    originalPrice: 2499,
    rating: 4.6,
    stock: 60,
    tags: ['backpack', 'laptop bag', 'college', 'student', 'travel'],
    description:
      'Durable 32L water-resistant college and travel backpack with a padded 15.6-inch laptop sleeve, 3 spacious compartments, ergonomic mesh back, and side bottle pocket.',
    image: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=1000&q=80',
  },
  {
    name: 'Razer DeathAdder V3 Gaming Mouse',
    categoryName: 'Gaming',
    brand: 'Razer',
    price: 2799,
    originalPrice: 3799,
    rating: 4.8,
    stock: 38,
    tags: ['gaming', 'mouse', 'esports', 'rgb'],
    description:
      'Ultra-lightweight 59g esports gaming mouse with Focus Pro 30K optical sensor, Gen-3 optical switches, and Speedflex cable for zero-drag competitive precision.',
    image: 'https://images.unsplash.com/photo-1615663245857-ac93bb7c39e7?auto=format&fit=crop&w=1000&q=80',
  },
  {
    name: 'HyperX Cloud Stinger 2 Gaming Headset',
    categoryName: 'Gaming',
    brand: 'HyperX',
    price: 3499,
    originalPrice: 4999,
    rating: 4.7,
    stock: 32,
    tags: ['gaming', 'headset', 'headphones', 'mic', 'esports'],
    description:
      'Comfortable memory-foam gaming headset featuring DTS Headphone:X Spatial Audio, 50mm directional drivers, and a swivel-to-mute noise-cancelling boom mic.',
    image: 'https://images.unsplash.com/photo-1599669454699-248893623440?auto=format&fit=crop&w=1000&q=80',
  },
  {
    name: 'SteelSeries QcK XXL RGB Desk Mat',
    categoryName: 'Gaming',
    brand: 'SteelSeries',
    price: 1299,
    originalPrice: 1999,
    rating: 4.7,
    stock: 48,
    tags: ['mousepad', 'desk mat', 'gaming', 'desk', 'rgb'],
    description:
      'Extra-large 900x400mm micro-woven cloth gaming desk mat with 2-zone RGB illumination, non-slip rubber base, and pinpoint tracking for optical and laser mice.',
    image: 'https://images.unsplash.com/photo-1616588589676-62b3bd4ff6d2?auto=format&fit=crop&w=1000&q=80',
  },
  {
    name: 'boAt Rockerz 255 Pro+ Bluetooth Neckband',
    categoryName: 'Audio & Wearables',
    brand: 'boAt',
    price: 1199,
    originalPrice: 1999,
    rating: 4.5,
    stock: 65,
    tags: ['neckband', 'earphones', 'running', 'fitness', 'workout'],
    description:
      'Sporty Bluetooth v5.2 neckband earphones with ASAP Fast Charge (10 mins = 10 hrs), IPX7 sweat & water resistance, magnetic earbuds, and punchy 10mm drivers.',
    image: 'https://images.unsplash.com/photo-1546435770-a3e426bf472b?auto=format&fit=crop&w=1000&q=80',
  },
  {
    name: 'Boldfit Stainless Steel Insulated Sipper Bottle 1L',
    categoryName: 'Sports & Fitness',
    brand: 'Boldfit',
    price: 599,
    originalPrice: 999,
    rating: 4.6,
    stock: 80,
    tags: ['bottle', 'sipper', 'fitness', 'gym', 'running'],
    description:
      'Double-wall vacuum insulated 1L stainless steel gym & running bottle that keeps water icy cold for 24 hours, leak-proof cap, and sweat-free matte finish.',
    image: 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?auto=format&fit=crop&w=1000&q=80',
  },
  {
    name: 'Anker 20000mAh 22.5W Fast Charging Power Bank',
    categoryName: 'Electronics',
    brand: 'Anker',
    price: 2199,
    originalPrice: 3299,
    rating: 4.8,
    stock: 42,
    tags: ['power bank', 'charger', 'travel', 'battery'],
    description:
      'High-capacity 20000mAh portable charger with 22.5W USB-C Power Delivery, dual USB-A outputs, ActiveShield temperature safety, and airline-approved travel design.',
    image: 'https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?auto=format&fit=crop&w=1000&q=80',
  },
  {
    name: 'DailyObjects Waterproof Tech & Cable Organizer Pouch',
    categoryName: 'Bags & Luggage',
    brand: 'DailyObjects',
    price: 899,
    originalPrice: 1499,
    rating: 4.7,
    stock: 50,
    tags: ['organizer', 'pouch', 'travel', 'cable', 'tech'],
    description:
      'Compact waterproof tech organizer pouch with elastic cable loops, mesh SSD/power-bank pockets, and smooth YKK zippers to keep chargers and dongles tangle-free.',
    image: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=1000&q=80',
  },
  {
    name: 'Portronics Hydra 10 Mini Bluetooth Speaker',
    categoryName: 'Audio & Wearables',
    brand: 'Portronics',
    price: 1499,
    originalPrice: 2299,
    rating: 4.6,
    stock: 46,
    tags: ['speaker', 'bluetooth', 'gift', 'audio'],
    description:
      'Portable 10W RGB Bluetooth 5.3 speaker with deep bass passive radiator, IPX5 splash resistance, TWS stereo pairing, and 8-hour battery life—great for gifting.',
    image: 'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?auto=format&fit=crop&w=1000&q=80',
  },
  {
    name: 'Mi Smart LED Desk Lamp Pro',
    categoryName: 'Electronics',
    brand: 'Xiaomi',
    price: 1899,
    originalPrice: 2699,
    rating: 4.7,
    stock: 36,
    tags: ['lamp', 'desk', 'study', 'wfh', 'gift'],
    description:
      'Flicker-free adjustable LED desk lamp with stepless color temperature (2700K–6500K), Ra90 high color accuracy, app/voice control, and eye-care reading mode.',
    image: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=1000&q=80',
  },
];

async function run() {
  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI is missing in backend/.env');
  }
  await mongoose.connect(process.env.MONGO_URI);
  console.log('Connected to MongoDB');

  const categoryCache = new Map();
  for (const item of DEMO_PRODUCTS) {
    let cat = categoryCache.get(item.categoryName);
    if (!cat) {
      const catSlug = slugify(item.categoryName);
      cat = await Category.findOne({ $or: [{ slug: catSlug }, { name: item.categoryName }] });
      if (!cat) {
        cat = await Category.create({ name: item.categoryName });
      }
      categoryCache.set(item.categoryName, cat);
    }

    const slug = slugify(item.name);
    const existing = await Product.findOne({ $or: [{ slug }, { name: item.name }] });

    const payload = {
      name: item.name,
      description: item.description,
      price: item.originalPrice,
      discountPrice: item.price,
      finalPrice: item.price,
      stock: item.stock,
      images: [item.image],
      category: cat._id,
      active: true,
      featured: true,
      ratingAvg: item.rating,
      ratingCount: 42,
      specifications: [
        { key: 'Brand', value: item.brand },
        { key: 'Tags', value: item.tags.join(', ') },
      ],
    };

    if (existing) {
      Object.assign(existing, payload);
      await existing.save();
      console.log(`Updated: ${existing.name} (stock=${existing.stock}, finalPrice=${existing.finalPrice})`);
    } else {
      const created = await Product.create(payload);
      console.log(`Inserted: ${created.name} (stock=${created.stock}, finalPrice=${created.finalPrice})`);
    }
  }

  // Verify all 15 products in MongoDB
  const names = DEMO_PRODUCTS.map((p) => p.name);
  const saved = await Product.find({ name: { $in: names } }).select('name stock finalPrice images');
  console.log(`\nVerified ${saved.length}/${DEMO_PRODUCTS.length} demo products in MongoDB.`);
  const lowStock = saved.filter((p) => p.stock < 25);
  if (lowStock.length) {
    throw new Error(`Found products with stock < 25: ${lowStock.map((p) => p.name).join(', ')}`);
  }
  console.log('All 15 products have stock >= 25.');

  // Verify image URLs return HTTP 200
  const results = await Promise.all(
    saved.map(async (p) => {
      const url = p.images?.[0];
      try {
        const res = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(8000) });
        return { name: p.name, status: res.status };
      } catch (err) {
        return { name: p.name, status: `ERR: ${err.message}` };
      }
    })
  );
  const broken = results.filter((r) => r.status !== 200);
  console.log(`Image URL check: ${results.length - broken.length}/${results.length} returned HTTP 200.`);
  if (broken.length) {
    console.warn('Non-200 image URLs:', broken);
  }

  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
