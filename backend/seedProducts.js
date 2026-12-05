import 'dotenv/config';
import mongoose from 'mongoose';
import connectDB from './config/db.js';
import { Category, Product } from './models/index.js';

const DUMMYJSON_URL = 'https://dummyjson.com/products?limit=200';
const USD_TO_INR = 84;

const TARGET_CATEGORIES = [
  'Electronics',
  'Fashion & Footwear',
  'Home & Kitchen',
  'Sports & Fitness',
  'Books & Stationery',
];

const toInr = (usd, fallback) => {
  const n = Number(usd);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.max(199, Math.round((n * USD_TO_INR) / 10) * 10 - 1);
};

async function fetchDummyProducts() {
  const res = await fetch(DUMMYJSON_URL, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`Failed to fetch DummyJSON products: HTTP ${res.status}`);
  const data = await res.json();
  return new Map((data.products || []).map((p) => [p.title.toLowerCase(), p]));
}

function pickDummyImages(item, fallbackSeed) {
  const urls = [];
  if (item?.thumbnail && /^https:\/\//.test(item.thumbnail)) urls.push(item.thumbnail);
  if (Array.isArray(item?.images)) {
    for (const u of item.images) {
      if (typeof u === 'string' && /^https:\/\//.test(u) && !urls.includes(u)) urls.push(u);
    }
  }
  return urls.length ? urls.slice(0, 4) : [`https://picsum.photos/seed/${fallbackSeed}/700/700`];
}

function buildCatalog(dummyMap) {
  const get = (title) => dummyMap.get(title.toLowerCase()) || null;

  return [
    // 1. Electronics (4 products)
    (() => {
      const d = get('Beats Flex Wireless Earphones');
      const price = 2499;
      return {
        name: 'Beats Flex Wireless Neckband Earbuds',
        category: 'Electronics',
        description:
          'Lightweight wireless earbuds featuring magnetic auto-pause earpieces, balanced acoustic drivers, and up to 12 hours of battery life. Ideal for running, gym workouts, daily commuting, and hands-free online classes. Designed for active listeners seeking reliable Bluetooth connectivity under a budget.',
        price,
        discountPrice: 1499,
        stock: d?.stock ?? 45,
        ratingAvg: d?.rating ?? 4.5,
        ratingCount: 128,
        featured: true,
        images: pickDummyImages(d, 'beatsflex'),
        specifications: [
          { key: 'Brand', value: d?.brand || 'Beats' },
          { key: 'Connectivity', value: 'Bluetooth 5.0 Wireless' },
          { key: 'Battery Life', value: '12 hours' },
          { key: 'Use Case', value: 'Running, Workouts, Online Classes' },
          { key: 'Tags', value: 'wireless, earbuds, earphones, running, bluetooth, budget' },
        ],
      };
    })(),
    (() => {
      const d = get('New DELL XPS 13 9300 Laptop');
      const price = 64999;
      return {
        name: 'Dell XPS 13 Ultrabook Laptop (16GB/512GB)',
        category: 'Electronics',
        description:
          'Ultra-slim 13.4-inch InfinityEdge laptop powered by a fast Intel Core processor, 16GB RAM, and 512GB NVMe SSD storage. Built for software programming, creative multitasking, college coursework, and light gaming on the go. Tailored for students, developers, and professionals who value portability.',
        price,
        discountPrice: 57999,
        stock: d?.stock ?? 18,
        ratingAvg: d?.rating ?? 4.7,
        ratingCount: 84,
        featured: true,
        images: pickDummyImages(d, 'dellxps13'),
        specifications: [
          { key: 'Brand', value: d?.brand || 'Dell' },
          { key: 'RAM & Storage', value: '16GB RAM, 512GB SSD' },
          { key: 'Display', value: '13.4-inch FHD+ Anti-Glare' },
          { key: 'Use Case', value: 'Programming, Work, Light Gaming' },
          { key: 'Tags', value: 'laptop, gaming, programming, ultrabook, student, dell' },
        ],
      };
    })(),
    (() => {
      const d = get('Samsung Galaxy S10');
      const price = 21999;
      return {
        name: 'Samsung Galaxy S10 Smartphone (128GB)',
        category: 'Electronics',
        description:
          'Sleek Android smartphone featuring a 6.1-inch Dynamic AMOLED display, triple rear camera array, and all-day adaptive battery management. Great for mobile photography, streaming, video calls, and everyday productivity. Suited for users looking for a dependable flagship-grade phone under ₹20,000.',
        price,
        discountPrice: 18999,
        stock: d?.stock ?? 32,
        ratingAvg: d?.rating ?? 4.6,
        ratingCount: 210,
        featured: true,
        images: pickDummyImages(d, 'galaxys10'),
        specifications: [
          { key: 'Brand', value: d?.brand || 'Samsung' },
          { key: 'Storage', value: '128GB, 8GB RAM' },
          { key: 'Battery', value: '3400mAh Fast Charging, Good Battery Life' },
          { key: 'Display', value: '6.1-inch Dynamic AMOLED' },
          { key: 'Tags', value: 'samsung, smartphone, android, phone, camera, battery' },
        ],
      };
    })(),
    (() => {
      const d = get('Apple AirPods Max Silver');
      const price = 49999;
      return {
        name: 'Apple AirPods Max Over-Ear Wireless Headphones',
        category: 'Electronics',
        description:
          'Studio-grade wireless over-ear headphones with active noise cancellation, spatial audio, and memory foam ear cushions. Engineered for immersive music listening, focused programming sessions, and crystal-clear online meetings. Ideal for audiophiles and remote professionals.',
        price,
        discountPrice: 44999,
        stock: d?.stock ?? 14,
        ratingAvg: d?.rating ?? 4.8,
        ratingCount: 95,
        featured: false,
        images: pickDummyImages(d, 'airpodsmax'),
        specifications: [
          { key: 'Brand', value: d?.brand || 'Apple' },
          { key: 'Type', value: 'Over-Ear Active Noise Cancelling' },
          { key: 'Battery Life', value: '20 hours ANC' },
          { key: 'Use Case', value: 'Music, Online Classes, Work' },
          { key: 'Tags', value: 'headphones, wireless, anc, apple, audio, meetings' },
        ],
      };
    })(),

    // 2. Fashion & Footwear (4 products)
    (() => {
      const d = get('Nike Air Jordan 1 Red And Black');
      const price = toInr(d?.price, 8999);
      return {
        name: 'Nike Air Jordan 1 High-Top Sneakers',
        category: 'Fashion & Footwear',
        description:
          'Iconic high-top leather sneakers with Air-Sole heel cushioning and durable rubber cupsole traction. Built for street style, casual everyday wear, and weekend outings with breathable ankle support. A timeless choice for sneaker enthusiasts and young adults.',
        price,
        discountPrice: Math.round(price * 0.85),
        stock: d?.stock ?? 28,
        ratingAvg: d?.rating ?? 4.7,
        ratingCount: 164,
        featured: true,
        images: pickDummyImages(d, 'jordan1'),
        specifications: [
          { key: 'Brand', value: d?.brand || 'Nike' },
          { key: 'Material', value: 'Genuine & Synthetic Leather' },
          { key: 'Sole', value: 'Cushioned Rubber Cupsole' },
          { key: 'Use Case', value: 'Casual Wear, Streetwear' },
          { key: 'Tags', value: 'shoes, sneakers, nike, footwear, high-top, men' },
        ],
      };
    })(),
    (() => {
      const d = get('Puma Future Rider Trainers');
      const price = toInr(d?.price, 5499);
      return {
        name: 'Puma Future Rider Running Trainers',
        category: 'Fashion & Footwear',
        description:
          'Lightweight retro-inspired running trainers featuring a shock-absorbing Federbein outsole and breathable nylon-suede upper. Perfect for brisk walking, light jogging, college campuses, and all-day travel comfort. Designed for active everyday wearers.',
        price,
        discountPrice: Math.round(price * 0.82),
        stock: d?.stock ?? 40,
        ratingAvg: d?.rating ?? 4.4,
        ratingCount: 73,
        featured: false,
        images: pickDummyImages(d, 'pumarider'),
        specifications: [
          { key: 'Brand', value: d?.brand || 'Puma' },
          { key: 'Upper', value: 'Breathable Nylon & Suede' },
          { key: 'Cushioning', value: 'Rider Foam Midsole' },
          { key: 'Use Case', value: 'Running, Walking, Casual' },
          { key: 'Tags', value: 'shoes, trainers, running, puma, sneakers, footwear' },
        ],
      };
    })(),
    (() => {
      const d = get('Blue & Black Check Shirt');
      const price = toInr(d?.price, 1999);
      return {
        name: 'Classic Blue & Black Cotton Check Shirt',
        category: 'Fashion & Footwear',
        description:
          'Tailored regular-fit casual shirt woven from 100% soft breathable cotton with a button-down collar and chest pocket. Great for smart-casual office days, weekend dinners, and layered winter styling. Crafted for men seeking versatile wardrobe staples.',
        price,
        discountPrice: Math.round(price * 0.8),
        stock: d?.stock ?? 55,
        ratingAvg: d?.rating ?? 4.3,
        ratingCount: 52,
        featured: false,
        images: pickDummyImages(d, 'checkshirt'),
        specifications: [
          { key: 'Brand', value: d?.brand || 'Urban Classic' },
          { key: 'Fabric', value: '100% Combed Cotton' },
          { key: 'Fit', value: 'Regular Fit' },
          { key: 'Use Case', value: 'Office, Casual Outings' },
          { key: 'Tags', value: 'shirt, cotton, check, menswear, fashion, casual' },
        ],
      };
    })(),
    (() => {
      const d = get('White Faux Leather Backpack');
      const price = toInr(d?.price, 2999);
      return {
        name: 'Minimalist Faux Leather Daypack Backpack',
        category: 'Fashion & Footwear',
        description:
          'Water-resistant faux leather backpack with a padded 14-inch laptop sleeve, zippered front organizer, and adjustable shoulder straps. Ideal for college students, daily commuters, and weekend city trips. Combines clean modern aesthetics with practical storage.',
        price,
        discountPrice: Math.round(price * 0.85),
        stock: d?.stock ?? 36,
        ratingAvg: d?.rating ?? 4.5,
        ratingCount: 61,
        featured: false,
        images: pickDummyImages(d, 'leatherbackpack'),
        specifications: [
          { key: 'Brand', value: d?.brand || 'ModaCarry' },
          { key: 'Material', value: 'Water-Resistant Faux Leather' },
          { key: 'Capacity', value: '18 Liters (Fits 14" Laptop)' },
          { key: 'Use Case', value: 'College, Commute, Travel' },
          { key: 'Tags', value: 'backpack, bag, laptop bag, fashion, travel, commute' },
        ],
      };
    })(),

    // 3. Home & Kitchen (4 products)
    (() => {
      const d = get('Microwave Oven');
      const price = 7999;
      return {
        name: 'Compact Solo Microwave Oven 20L',
        category: 'Home & Kitchen',
        description:
          '20-liter countertop microwave oven with 5 power levels, quick defrost mode, and an easy-clean ceramic interior. Ideal for reheating meals, steaming vegetables, and quick bachelor or family cooking. Built for modern Indian kitchens with limited counter space.',
        price,
        discountPrice: 6499,
        stock: d?.stock ?? 22,
        ratingAvg: d?.rating ?? 4.4,
        ratingCount: 89,
        featured: true,
        images: pickDummyImages(d, 'microwave20l'),
        specifications: [
          { key: 'Brand', value: d?.brand || 'KitchenPro' },
          { key: 'Capacity', value: '20 Liters' },
          { key: 'Power', value: '700 W, 5 Power Levels' },
          { key: 'Use Case', value: 'Reheating, Defrosting, Quick Cooking' },
          { key: 'Tags', value: 'microwave, oven, kitchen, appliance, home, cooking' },
        ],
      };
    })(),
    (() => {
      const d = get('Hand Blender');
      const price = 1799;
      return {
        name: 'Stainless Steel Electric Hand Blender',
        category: 'Home & Kitchen',
        description:
          'Ergonomic 300W immersion hand blender with detachable stainless-steel blades and splash-guard bell. Effortlessly blends smoothies, hot soups, lassi, and baby food in seconds. A must-have daily helper for home cooks and busy households.',
        price,
        discountPrice: 1299,
        stock: d?.stock ?? 65,
        ratingAvg: d?.rating ?? 4.5,
        ratingCount: 112,
        featured: false,
        images: pickDummyImages(d, 'handblender'),
        specifications: [
          { key: 'Brand', value: d?.brand || 'HomeChef' },
          { key: 'Motor Power', value: '300 W Low-Noise' },
          { key: 'Blade Material', value: 'Food-Grade Stainless Steel' },
          { key: 'Use Case', value: 'Smoothies, Soups, Purees' },
          { key: 'Tags', value: 'blender, mixer, kitchen, appliance, smoothies, budget' },
        ],
      };
    })(),
    (() => {
      const d = get('Table Lamp');
      const price = 1499;
      return {
        name: 'Warm Ambient Fabric Shade Table Lamp',
        category: 'Home & Kitchen',
        description:
          'Minimalist bedside and study table lamp featuring a linen fabric diffuser and sturdy weighted base. Delivers soft, flicker-free warm illumination for evening reading, bedroom ambiance, and desk setups. Great for students, readers, and home decorators.',
        price,
        discountPrice: 1099,
        stock: d?.stock ?? 48,
        ratingAvg: d?.rating ?? 4.6,
        ratingCount: 47,
        featured: false,
        images: pickDummyImages(d, 'tablelamp'),
        specifications: [
          { key: 'Brand', value: d?.brand || 'LumiHome' },
          { key: 'Bulb Base', value: 'E27 LED Compatible' },
          { key: 'Shade', value: 'Linen Fabric Diffuser' },
          { key: 'Use Case', value: 'Bedroom, Study Desk, Reading' },
          { key: 'Tags', value: 'lamp, lighting, decor, bedroom, study, home' },
        ],
      };
    })(),
    (() => {
      const d = get('Silver Pot With Glass Cap');
      const price = 2199;
      return {
        name: 'Tri-Ply Stainless Steel Cooking Pot with Glass Lid',
        category: 'Home & Kitchen',
        description:
          'Heavy-gauge tri-ply stainless steel stockpot with an induction-compatible base and tempered glass steam-vent lid. Ensures even heat distribution without scorching for curries, pasta, and slow-simmered broths. Suited for everyday home chefs.',
        price,
        discountPrice: 1699,
        stock: d?.stock ?? 34,
        ratingAvg: d?.rating ?? 4.5,
        ratingCount: 58,
        featured: false,
        images: pickDummyImages(d, 'steelpot'),
        specifications: [
          { key: 'Brand', value: d?.brand || 'ChefCraft' },
          { key: 'Material', value: 'Tri-Ply Stainless Steel' },
          { key: 'Compatibility', value: 'Gas & Induction Safe' },
          { key: 'Use Case', value: 'Boiling, Curries, Simmering' },
          { key: 'Tags', value: 'cookware, pot, kitchen, induction, stainless steel' },
        ],
      };
    })(),

    // 4. Sports & Fitness (4 products)
    (() => {
      const d = get('Cricket Bat');
      const price = 2499;
      return {
        name: 'English Willow Practice Cricket Bat (Full Size)',
        category: 'Sports & Fitness',
        description:
          'Well-balanced full-size cricket bat with thick edges, a curved blade profile, and a cushioned Sarawak cane handle. Built for net practice, weekend club matches, and tennis-ball or leather-ball batting. Ideal for amateur and intermediate cricketers.',
        price,
        discountPrice: 1899,
        stock: d?.stock ?? 30,
        ratingAvg: d?.rating ?? 4.6,
        ratingCount: 93,
        featured: true,
        images: pickDummyImages(d, 'cricketbat'),
        specifications: [
          { key: 'Brand', value: d?.brand || 'ProStrike' },
          { key: 'Size', value: 'Full Size (Short Handle)' },
          { key: 'Grip', value: 'Anti-Slip Chevron Rubber' },
          { key: 'Use Case', value: 'Net Practice, Club Matches' },
          { key: 'Tags', value: 'cricket, bat, sports, outdoor, fitness' },
        ],
      };
    })(),
    (() => {
      const d = get('Football');
      const price = 999;
      return {
        name: 'Match-Grade Size 5 Stitched Football',
        category: 'Sports & Fitness',
        description:
          'Durable 32-panel machine-stitched Size 5 football with a textured PU outer casing and butyl bladder for superior air retention. Performs reliably on grass pitches, turf grounds, and school playgrounds. Great for teens, college teams, and weekend players.',
        price,
        discountPrice: 749,
        stock: d?.stock ?? 75,
        ratingAvg: d?.rating ?? 4.4,
        ratingCount: 105,
        featured: false,
        images: pickDummyImages(d, 'football5'),
        specifications: [
          { key: 'Brand', value: d?.brand || 'KickOff' },
          { key: 'Size', value: 'Official Size 5' },
          { key: 'Material', value: 'Textured PU + Butyl Bladder' },
          { key: 'Use Case', value: 'Turf, Grass, Training' },
          { key: 'Tags', value: 'football, soccer, ball, sports, outdoor, budget' },
        ],
      };
    })(),
    (() => {
      const d = get('Tennis Racket');
      const price = 2999;
      return {
        name: 'Lightweight Graphite Composite Tennis Racket',
        category: 'Sports & Fitness',
        description:
          'Pre-strung 27-inch graphite composite tennis racket offering a generous sweet spot and vibration-dampened grip. Engineered for controlled baseline rallies, doubles play, and fitness conditioning. Suitable for beginners and club-level players.',
        price,
        discountPrice: 2399,
        stock: d?.stock ?? 26,
        ratingAvg: d?.rating ?? 4.5,
        ratingCount: 41,
        featured: false,
        images: pickDummyImages(d, 'tennisracket'),
        specifications: [
          { key: 'Brand', value: d?.brand || 'AceCourt' },
          { key: 'Frame', value: 'Graphite Composite (280g)' },
          { key: 'Head Size', value: '100 sq in' },
          { key: 'Use Case', value: 'Court Training, Club Play' },
          { key: 'Tags', value: 'tennis, racket, racquet, sports, fitness' },
        ],
      };
    })(),
    (() => {
      const d = get('Basketball');
      const price = 1199;
      return {
        name: 'All-Surface Rubber Grip Basketball (Size 7)',
        category: 'Sports & Fitness',
        description:
          'Official Size 7 basketball crafted with deep-pebble rubber channels for confident dribbling and shooting control. Built to withstand rough concrete courts as well as indoor wooden floors. Ideal for daily practice and pickup games.',
        price,
        discountPrice: 899,
        stock: d?.stock ?? 60,
        ratingAvg: d?.rating ?? 4.5,
        ratingCount: 68,
        featured: false,
        images: pickDummyImages(d, 'basketball7'),
        specifications: [
          { key: 'Brand', value: d?.brand || 'HoopPro' },
          { key: 'Size', value: 'Official Size 7' },
          { key: 'Surface', value: 'Indoor & Outdoor Concrete' },
          { key: 'Use Case', value: 'Practice, Pickup Games' },
          { key: 'Tags', value: 'basketball, ball, sports, outdoor, fitness' },
        ],
      };
    })(),

    // 5. Books & Stationery (4 products)
    {
      name: 'Clean Code: A Handbook of Agile Software Craftsmanship',
      category: 'Books & Stationery',
      description:
        'Essential software engineering guide by Robert C. Martin covering readable naming, modular functions, refactoring, and unit testing best practices. Helps developers write maintainable production code across any programming language. Ideal for computer science students and working engineers.',
      price: 899,
      discountPrice: 699,
      stock: 80,
      ratingAvg: 4.9,
      ratingCount: 310,
      featured: true,
      images: ['https://covers.openlibrary.org/b/isbn/9780132350884-L.jpg'],
      specifications: [
        { key: 'Author', value: 'Robert C. Martin' },
        { key: 'Format', value: 'Paperback, 464 Pages' },
        { key: 'Subject', value: 'Programming & Software Engineering' },
        { key: 'Use Case', value: 'Programming, Interview Prep, Learning' },
        { key: 'Tags', value: 'book, programming, coding, software, developer' },
      ],
    },
    {
      name: 'Deep Work: Rules for Focused Success in a Distracted World',
      category: 'Books & Stationery',
      description:
        'Bestselling productivity book by Cal Newport offering practical routines to master distraction-free concentration and produce high-value work. Valuable for programmers, researchers, and students preparing for competitive exams. Written in an actionable, research-backed style.',
      price: 599,
      discountPrice: 449,
      stock: 95,
      ratingAvg: 4.7,
      ratingCount: 185,
      featured: false,
      images: ['https://covers.openlibrary.org/b/isbn/9781455586691-L.jpg'],
      specifications: [
        { key: 'Author', value: 'Cal Newport' },
        { key: 'Format', value: 'Paperback, 304 Pages' },
        { key: 'Subject', value: 'Productivity & Focus' },
        { key: 'Use Case', value: 'Study, Focus, Career Growth' },
        { key: 'Tags', value: 'book, productivity, study, focus, self-help' },
      ],
    },
    {
      name: 'Hardcover Dotted Bullet Journal Notebook (A5, 120 GSM)',
      category: 'Books & Stationery',
      description:
        'Lay-flat A5 hardcover notebook with 192 thick 120 GSM acid-free dotted pages that prevent fountain pen and marker bleed-through. Perfect for daily planning, coding architecture sketches, meeting notes, and creative journaling. Designed for students, designers, and professionals.',
      price: 549,
      discountPrice: 399,
      stock: 110,
      ratingAvg: 4.6,
      ratingCount: 74,
      featured: false,
      images: ['https://picsum.photos/seed/dottedjournalA5/700/700'],
      specifications: [
        { key: 'Brand', value: 'PaperCraft' },
        { key: 'Paper Quality', value: '120 GSM Ivory Dotted, 192 Pages' },
        { key: 'Size', value: 'A5 Hardcover Lay-Flat' },
        { key: 'Use Case', value: 'Note-Taking, Planning, Sketching' },
        { key: 'Tags', value: 'notebook, journal, stationery, diary, dotted, budget' },
      ],
    },
    {
      name: 'Fine-Point Gel Pen & Highlighter Study Set (Pack of 12)',
      category: 'Books & Stationery',
      description:
        'Smooth 0.5mm quick-dry black and blue gel pens paired with pastel chisel-tip highlighters for smudge-free note-taking. Ideal for exam preparation, office documentation, and textbook annotation without ink bleeding. A reliable everyday stationery kit for students.',
      price: 399,
      discountPrice: 299,
      stock: 140,
      ratingAvg: 4.5,
      ratingCount: 92,
      featured: false,
      images: ['https://picsum.photos/seed/gelpenstudyset/700/700'],
      specifications: [
        { key: 'Brand', value: 'InkFlow' },
        { key: 'Tip Size', value: '0.5mm Fine Gel + Chisel Highlighters' },
        { key: 'Pack Contents', value: '8 Gel Pens + 4 Pastel Highlighters' },
        { key: 'Use Case', value: 'Exams, Study Notes, Office' },
        { key: 'Tags', value: 'pen, highlighter, stationery, study, office, budget' },
      ],
    },
  ];
}

async function seedProducts() {
  await connectDB();

  console.log('Fetching genuine product data & image URLs from DummyJSON...');
  const dummyMap = await fetchDummyProducts();
  console.log(`Loaded ${dummyMap.size} DummyJSON items.`);

  const categoryDocs = {};
  for (const name of TARGET_CATEGORIES) {
    let cat = await Category.findOne({ name });
    if (!cat) cat = await Category.create({ name });
    categoryDocs[name] = cat;
  }

  const catalog = buildCatalog(dummyMap);
  let created = 0;
  let updated = 0;

  for (const item of catalog) {
    const payload = {
      ...item,
      category: categoryDocs[item.category]._id,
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

  console.log(`Seed complete: ${created} created, ${updated} updated across ${TARGET_CATEGORIES.length} categories (${catalog.length} total).`);
  await mongoose.disconnect();
}

seedProducts().catch(async (err) => {
  console.error('Product seeding failed:', err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
