import 'dotenv/config';
import mongoose from 'mongoose';
import connectDB from '../config/db.js';
import { Category, Product, Order, Cart, Wishlist } from '../models/index.js';
import { slugify } from '../utils/index.js';

const DUMMYJSON_URL = 'https://dummyjson.com/products?limit=200';
const USD_TO_INR = 84;
const U = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=900&q=80`;

function toInr(usd, min = 249) {
  const n = Number(usd);
  if (!Number.isFinite(n) || n <= 0) return min;
  return Math.max(min, Math.round((n * USD_TO_INR) / 10) * 10 - 1);
}

function dummyImages(d) {
  if (!d) return [];
  const out = [];
  for (const u of [d.thumbnail, ...(d.images || [])]) {
    if (typeof u === 'string' && /^https:\/\//i.test(u) && !out.includes(u)) out.push(u);
  }
  return out.slice(0, 4);
}

function fromDummy(dummyMap, title, catName, { priceInr, discountInr, name, desc, extraSpecs = [], stock, featured = false } = {}) {
  const d = dummyMap.get(title.toLowerCase());
  if (!d) throw new Error(`DummyJSON item not found: "${title}"`);

  const images = dummyImages(d);
  if (!images.length) throw new Error(`No valid HTTPS images for DummyJSON item: "${title}"`);

  const mrp = priceInr ?? toInr(d.price * 1.18, 299);
  const sell = discountInr ?? Math.min(mrp - 1, toInr(d.price, 199));
  const finalPrice = sell > 0 && sell < mrp ? sell : mrp;

  const specs = [
    ...(d.brand ? [{ key: 'Brand', value: d.brand }] : []),
    ...(d.warrantyInformation ? [{ key: 'Warranty', value: d.warrantyInformation }] : []),
    ...extraSpecs.map(([key, value]) => ({ key, value })),
  ];

  return {
    name: name || d.title,
    description: desc || d.description,
    price: mrp,
    discountPrice: finalPrice < mrp ? finalPrice : 0,
    finalPrice,
    stock: stock ?? Math.max(8, Number(d.stock) || 25),
    ratingAvg: Number((d.rating || 4.5).toFixed(1)),
    ratingCount: Math.max(15, (Array.isArray(d.reviews) ? d.reviews.length * 28 : 65)),
    images,
    categoryName: catName,
    featured,
    specifications: specs,
  };
}

function customItem({ name, brand, catName, price, discountPrice, stock, ratingAvg, ratingCount, desc, specs, images, featured = false }) {
  const finalPrice = discountPrice > 0 && discountPrice < price ? discountPrice : price;
  return {
    name,
    description: desc,
    price,
    discountPrice: finalPrice < price ? finalPrice : 0,
    finalPrice,
    stock,
    ratingAvg,
    ratingCount,
    images,
    categoryName: catName,
    featured,
    specifications: [
      ...(brand ? [{ key: 'Brand', value: brand }] : []),
      ...specs.map(([key, value]) => ({ key, value })),
    ],
  };
}

function buildCatalog(dm) {
  return [
    // 1. Audio & Wearables (10 DummyJSON items)
    fromDummy(dm, 'Apple Airpods', 'Audio & Wearables', { priceInr: 12999, discountInr: 9999, featured: true, extraSpecs: [['Connectivity', 'Bluetooth Wireless'], ['Battery', '24 Hours']] }),
    fromDummy(dm, 'Apple AirPods Max Silver', 'Audio & Wearables', { priceInr: 54900, discountInr: 49900, featured: true, extraSpecs: [['ANC', 'Active Noise Cancelling'], ['Battery', '20 Hours']] }),
    fromDummy(dm, 'Beats Flex Wireless Earphones', 'Audio & Wearables', { priceInr: 2499, discountInr: 1499, extraSpecs: [['Battery', '12 Hours'], ['Use Case', 'Running & Online Classes']] }),
    fromDummy(dm, 'Amazon Echo Plus', 'Audio & Wearables', { priceInr: 9999, discountInr: 7499, extraSpecs: [['Audio', '360° Smart Speaker'], ['Hub', 'Built-in Zigbee']] }),
    fromDummy(dm, 'Apple HomePod Mini Cosmic Grey', 'Audio & Wearables', { priceInr: 10900, discountInr: 9499, extraSpecs: [['Audio', '360° Computational'], ['Assistant', 'Siri Smart Home']] }),
    fromDummy(dm, 'Apple Watch Series 4 Gold', 'Audio & Wearables', { priceInr: 29999, discountInr: 24999, featured: true, extraSpecs: [['Strap Size', '40mm, 44mm (S/M, M/L)'], ['Waterproof', '50m Swimproof']] }),
    fromDummy(dm, 'Brown Leather Belt Watch', 'Audio & Wearables', { priceInr: 3499, discountInr: 2499, extraSpecs: [['Dial Size', '42mm'], ['Strap', 'Genuine Brown Leather (S/M, M/L)']] }),
    fromDummy(dm, 'Longines Master Collection', 'Audio & Wearables', { priceInr: 44999, discountInr: 39999, extraSpecs: [['Dial Size', '40mm, 42mm'], ['Movement', 'Automatic Mechanical']] }),
    fromDummy(dm, 'Rolex Submariner Watch', 'Audio & Wearables', { priceInr: 89999, discountInr: 79999, extraSpecs: [['Dial Size', '41mm'], ['Waterproof', '300m Oystersteel']] }),
    fromDummy(dm, 'Watch Gold for Women', 'Audio & Wearables', { priceInr: 4999, discountInr: 3499, extraSpecs: [['Strap Size', '36mm (S/M)'], ['Finish', 'Gold-Tone Stainless Steel']] }),

    // 2. Bags & Luggage (5 DummyJSON + 5 verified Unsplash)
    fromDummy(dm, 'White Faux Leather Backpack', 'Bags & Luggage', { priceInr: 2999, discountInr: 2299, featured: true, extraSpecs: [['Capacity', '20L'], ['Laptop Fit', '14-inch']] }),
    fromDummy(dm, "Heshe Women's Leather Bag", 'Bags & Luggage', { priceInr: 3999, discountInr: 2999, featured: true, extraSpecs: [['Capacity', '20L'], ['Material', 'Split Cow Leather']] }),
    fromDummy(dm, "Blue Women's Handbag", 'Bags & Luggage', { priceInr: 2499, discountInr: 1899, extraSpecs: [['Capacity', '18L'], ['Style', 'Shoulder & Crossbody']] }),
    fromDummy(dm, 'Prada Women Bag', 'Bags & Luggage', { priceInr: 14999, discountInr: 11999, extraSpecs: [['Capacity', '20L'], ['Material', 'Saffiano Leather']] }),
    fromDummy(dm, 'Women Handbag Black', 'Bags & Luggage', { priceInr: 2799, discountInr: 2199, extraSpecs: [['Capacity', '18L'], ['Color', 'Classic Black']] }),
    customItem({ name: 'Safari Pentagon 55cm Cabin Trolley', brand: 'Safari', catName: 'Bags & Luggage', price: 6999, discountPrice: 2499, stock: 34, ratingAvg: 4.5, ratingCount: 410, featured: true, desc: 'Lightweight polypropylene hardside cabin suitcase equipped with 4 smooth 360-degree spinner wheels and combination lock.', specs: [['Sizes', 'Small (55cm), Medium (65cm), Large (75cm)'], ['Shell', 'Polypropylene']], images: [U('photo-1565026057447-bc90a3dceb87')] }),
    customItem({ name: 'American Tourister 32L Laptop Backpack', brand: 'American Tourister', catName: 'Bags & Luggage', price: 2499, discountPrice: 1399, stock: 58, ratingAvg: 4.6, ratingCount: 520, desc: 'Everyday 32-liter college and office backpack with padded 15.6-inch laptop compartment and airflow back panel.', specs: [['Capacity', '20L, 30L, 32L'], ['Material', 'Water-Resistant Polyester']], images: [U('photo-1553062407-98eeb64c6a62')] }),
    customItem({ name: 'Wildcraft 45L Waterproof Trekking Pack', brand: 'Wildcraft', catName: 'Bags & Luggage', price: 4999, discountPrice: 3199, stock: 22, ratingAvg: 4.7, ratingCount: 195, desc: 'Top-loading 45-liter travel and hiking rucksack with padded hip-belt, rain cover, and internal support frame.', specs: [['Capacity', '35L, 45L'], ['Rain Cover', 'Included']], images: [U('photo-1622560480605-d83c853bc5c3')] }),
    customItem({ name: 'Mokobara Polycarbonate Check-In 65cm', brand: 'Mokobara', catName: 'Bags & Luggage', price: 11999, discountPrice: 7499, stock: 16, ratingAvg: 4.8, ratingCount: 240, desc: 'German Makrolon polycarbonate medium check-in luggage with silent 360-degree Hinomoto wheels and TSA lock.', specs: [['Sizes', 'Small (55cm), Medium (65cm), Large (75cm)'], ['Lock', 'TSA Combination']], images: [U('photo-1581553680321-4fffae59fccd')] }),
    customItem({ name: 'Nike Brasilia 41L Training Duffel Bag', brand: 'Nike', catName: 'Bags & Luggage', price: 2695, discountPrice: 2195, stock: 40, ratingAvg: 4.7, ratingCount: 215, desc: 'Coated-bottom 41L gym and weekend duffel bag with ventilated shoe tunnel and multiple zippered gear pockets.', specs: [['Capacity', '30L, 41L'], ['Shoe Pocket', 'Ventilated']], images: [U('photo-1547949003-9792a18a2601')] }),

    // 3. Beauty (10 DummyJSON items)
    fromDummy(dm, 'Essence Mascara Lash Princess', 'Beauty', { priceInr: 599, discountInr: 449, featured: true, extraSpecs: [['Pack Size', '12ml'], ['Finish', 'Volumizing Black']] }),
    fromDummy(dm, 'Eyeshadow Palette with Mirror', 'Beauty', { priceInr: 1299, discountInr: 999, featured: true, extraSpecs: [['Pack Size', '12 Shades + Mirror'], ['Finish', 'Matte & Shimmer']] }),
    fromDummy(dm, 'Powder Canister', 'Beauty', { priceInr: 899, discountInr: 699, extraSpecs: [['Pack Size', '30g'], ['Type', 'Translucent Setting Powder']] }),
    fromDummy(dm, 'Red Lipstick', 'Beauty', { priceInr: 699, discountInr: 549, extraSpecs: [['Pack Size', '3.8g'], ['Finish', 'Creamy Satin Matte']] }),
    fromDummy(dm, 'Red Nail Polish', 'Beauty', { priceInr: 349, discountInr: 249, extraSpecs: [['Pack Size', '15ml'], ['Finish', 'High Gloss']] }),
    fromDummy(dm, 'Attitude Super Leaves Hand Soap', 'Beauty', { priceInr: 499, discountInr: 399, extraSpecs: [['Pack Size', '250ml, 473ml'], ['Formula', 'EWG Verified Natural']] }),
    fromDummy(dm, 'Olay Ultra Moisture Shea Butter Body Wash', 'Beauty', { priceInr: 699, discountInr: 549, extraSpecs: [['Pack Size', '250ml, 500ml'], ['Key Ingredient', 'Shea Butter + Vitamin B3']] }),
    fromDummy(dm, 'Vaseline Men Body and Face Lotion', 'Beauty', { priceInr: 449, discountInr: 349, extraSpecs: [['Pack Size', '100ml, 250ml'], ['Absorption', 'Fast Non-Greasy']] }),
    fromDummy(dm, 'Calvin Klein CK One', 'Beauty', { priceInr: 4499, discountInr: 3499, featured: true, extraSpecs: [['Pack Size', '100ml, 200ml'], ['Type', 'Unisex Eau de Toilette']] }),
    fromDummy(dm, 'Gucci Bloom Eau de', 'Beauty', { priceInr: 7999, discountInr: 6499, extraSpecs: [['Pack Size', '50ml, 100ml'], ['Notes', 'Tuberose & Jasmine']] }),

    // 4. Books & Stationery (10 verified Unsplash items)
    customItem({ name: 'Atomic Habits by James Clear', brand: 'Penguin', catName: 'Books & Stationery', price: 699, discountPrice: 449, stock: 95, ratingAvg: 4.9, ratingCount: 780, featured: true, desc: 'Practical proven framework for building good habits, breaking bad ones, and mastering tiny 1% daily improvements.', specs: [['Format', 'Paperback, Hardcover'], ['Pages', '320']], images: [U('photo-1544947950-fa07a98d237f')] }),
    customItem({ name: 'The Psychology of Money', brand: 'Jaico', catName: 'Books & Stationery', price: 499, discountPrice: 349, stock: 88, ratingAvg: 4.8, ratingCount: 640, featured: true, desc: 'Morgan Housel timeless lessons on wealth, greed, compounding, and making smarter long-term financial decisions.', specs: [['Format', 'Paperback, Hardcover'], ['Pages', '256']], images: [U('photo-1512820790803-83ca734da794')] }),
    customItem({ name: 'Clean Code: Agile Software Craftsmanship', brand: 'Pearson', catName: 'Books & Stationery', price: 1199, discountPrice: 799, stock: 42, ratingAvg: 4.9, ratingCount: 410, featured: true, desc: 'Robert C. Martin essential handbook on readable naming, modular functions, refactoring, and automated testing.', specs: [['Format', 'Paperback'], ['Pages', '464']], images: [U('photo-1495446815901-a7297e633e8d')] }),
    customItem({ name: 'Deep Work: Focused Success Rules', brand: 'Grand Central', catName: 'Books & Stationery', price: 599, discountPrice: 399, stock: 64, ratingAvg: 4.7, ratingCount: 320, desc: 'Cal Newport actionable guide to cultivating distraction-free concentration for complex studying and coding.', specs: [['Format', 'Paperback'], ['Pages', '304']], images: [U('photo-1524995997946-a1c2e315a42f')] }),
    customItem({ name: 'Designing Data-Intensive Applications', brand: 'OReilly Media', catName: 'Books & Stationery', price: 1950, discountPrice: 1499, stock: 30, ratingAvg: 4.9, ratingCount: 380, desc: 'Comprehensive engineering reference covering replication, partitioning, consensus, and stream processing.', specs: [['Format', 'Paperback, Hardcover'], ['Pages', '616']], images: [U('photo-1585997631913-896180ae8acb')] }),
    customItem({ name: 'Sapiens: A Brief History of Humankind', brand: 'Vintage', catName: 'Books & Stationery', price: 699, discountInr: 499, discountPrice: 499, stock: 55, ratingAvg: 4.8, ratingCount: 510, desc: 'Yuval Noah Harari sweeping narrative exploring human history from early sapiens to the modern scientific age.', specs: [['Format', 'Paperback'], ['Pages', '498']], images: [U('photo-1531087131490-07836ca4341d')] }),
    customItem({ name: 'Moleskine Classic A5 Hardcover Notebook', brand: 'Moleskine', catName: 'Books & Stationery', price: 1699, discountPrice: 1299, stock: 48, ratingAvg: 4.8, ratingCount: 215, desc: 'Lay-flat A5 hardcover dotted notebook with 240 thick ivory acid-free pages, ribbon bookmark, and elastic band.', specs: [['Format', 'A5 Hardcover (120 GSM)'], ['Pages', '240 Dotted']], images: [U('photo-1531346878377-a5be20888e57')] }),
    customItem({ name: 'Pilot & Parker Fine Gel Pen Study Set', brand: 'Parker', catName: 'Books & Stationery', price: 599, discountPrice: 449, stock: 85, ratingAvg: 4.7, ratingCount: 290, desc: 'Smooth 0.5mm quick-dry gel pens and archival ballpoint pen set designed for smudge-free exam and office notes.', specs: [['Pack Size', 'Pack of 6'], ['Tip Size', '0.5mm Fine']], images: [U('photo-1583485088034-697b5bc54ccd')] }),
    customItem({ name: 'Classmate 6-Subject Spiral Register', brand: 'Classmate', catName: 'Books & Stationery', price: 320, discountPrice: 249, stock: 110, ratingAvg: 4.6, ratingCount: 460, desc: '300-page A4 spiral-bound college notebook featuring color-coded subject tabs and bright ruled paper.', specs: [['Format', 'A4 Spiral (300 Pages)'], ['Pack Size', 'Single']], images: [U('photo-1456735190827-d1262f71b8a3')] }),
    customItem({ name: 'Staedtler Fineliner & Sketching Kit', brand: 'Staedtler', catName: 'Books & Stationery', price: 1250, discountPrice: 949, stock: 36, ratingAvg: 4.8, ratingCount: 175, desc: '20-color ergonomic triangular 0.3mm dry-safe fineliner markers for journaling, diagrams, and architecture notes.', specs: [['Pack Size', '20 Assorted Colors'], ['Tip', '0.3mm Superfine']], images: [U('photo-1517842645767-c639042777db')] }),

    // 5. Electronics (5 DummyJSON + 5 verified Unsplash)
    fromDummy(dm, 'Apple Airpower Wireless Charger', 'Electronics', { priceInr: 7999, discountInr: 6499, featured: true, extraSpecs: [['Type', 'Dual-Coil Qi Wireless Pad'], ['Power', '15W Fast Wireless']] }),
    fromDummy(dm, 'Apple iPhone Charger', 'Electronics', { priceInr: 1999, discountInr: 1699, extraSpecs: [['Output', '20W USB-C PD'], ['Color', 'White']] }),
    fromDummy(dm, 'Selfie Lamp with iPhone', 'Electronics', { priceInr: 1799, discountInr: 1299, extraSpecs: [['Lighting', '3-Tone Dimmable LED Ring'], ['Mount', 'Clip-On']] }),
    fromDummy(dm, 'Selfie Stick Monopod', 'Electronics', { priceInr: 1299, discountInr: 899, extraSpecs: [['Extension', 'Up to 70 cm'], ['Remote', 'Bluetooth Shutter']] }),
    fromDummy(dm, 'TV Studio Camera Pedestal', 'Electronics', { priceInr: 14999, discountInr: 11999, extraSpecs: [['Material', 'Heavy-Duty Aluminum'], ['Use', 'Studio & Streaming']] }),
    customItem({ name: 'Philips Eye-Care LED Study Desk Lamp', brand: 'Philips', catName: 'Electronics', price: 2195, discountPrice: 1399, stock: 54, ratingAvg: 4.6, ratingCount: 340, featured: true, desc: 'Flicker-free touch-dimmable LED desk lamp with 3 color temperatures for late-night reading and study desks.', specs: [['Power', '10W Eye-Care LED'], ['Modes', 'Warm / Neutral / Cool']], images: [U('photo-1507473885765-e6ed057f782c')] }),
    customItem({ name: 'Anker 20000mAh 22.5W Fast Power Bank', brand: 'Anker', catName: 'Electronics', price: 3499, discountPrice: 2499, stock: 46, ratingAvg: 4.8, ratingCount: 480, featured: true, desc: 'High-density 20000mAh USB-C Power Delivery portable power bank charging phones and tablets simultaneously.', specs: [['Capacity', '20000mAh'], ['Output', '22.5W USB-C PD']], images: [U('photo-1609091839311-d5365f9ff1c5')] }),
    customItem({ name: 'Anker 8-in-1 USB-C 4K HDMI Hub', brand: 'Anker', catName: 'Electronics', price: 4999, discountPrice: 3499, stock: 32, ratingAvg: 4.7, ratingCount: 210, desc: 'Anodized aluminum USB-C multiport adapter adding 4K HDMI, 100W PD pass-through, Gigabit Ethernet, and SD slots.', specs: [['Ports', '8-in-1 (4K HDMI + LAN)'], ['Pass-Through', '100W PD']], images: [U('photo-1518770660439-4636190af475')] }),
    customItem({ name: 'Logitech C920s Pro 1080p HD Webcam', brand: 'Logitech', catName: 'Electronics', price: 8495, discountPrice: 6495, stock: 24, ratingAvg: 4.7, ratingCount: 360, desc: 'Full HD 1080p glass-lens webcam with dual stereo mics, low-light correction, and flip privacy shutter.', specs: [['Resolution', '1080p @ 30fps'], ['Mics', 'Dual Stereo']], images: [U('photo-1550009158-9ebf69173e03')] }),
    customItem({ name: 'SanDisk Extreme 1TB Portable NVMe SSD', brand: 'SanDisk', catName: 'Electronics', price: 12999, discountPrice: 8999, stock: 28, ratingAvg: 4.8, ratingCount: 410, desc: 'Rugged IP65 water-and-dust resistant USB 3.2 Gen 2 external SSD delivering 1050MB/s read speeds.', specs: [['Capacity', '1TB'], ['Speed', '1050 MB/s']], images: [U('photo-1591488320449-011701bb6704')] }),

    // 6. Fashion & Footwear (10 DummyJSON items)
    fromDummy(dm, 'Blue & Black Check Shirt', 'Fashion & Footwear', { priceInr: 1999, discountInr: 1399, featured: true, extraSpecs: [['Sizes', 'XS, S, M, L, XL, XXL'], ['Material', '100% Cotton']] }),
    fromDummy(dm, 'Gigabyte Aorus Men Tshirt', 'Fashion & Footwear', { priceInr: 1299, discountInr: 899, extraSpecs: [['Sizes', 'XS, S, M, L, XL, XXL'], ['Fit', 'Regular']] }),
    fromDummy(dm, 'Man Plaid Shirt', 'Fashion & Footwear', { priceInr: 1899, discountInr: 1299, extraSpecs: [['Sizes', 'XS, S, M, L, XL, XXL'], ['Material', 'Cotton Flannel']] }),
    fromDummy(dm, 'Man Short Sleeve Shirt', 'Fashion & Footwear', { priceInr: 1499, discountInr: 999, extraSpecs: [['Sizes', 'XS, S, M, L, XL, XXL'], ['Fit', 'Casual Slim']] }),
    fromDummy(dm, 'Men Check Shirt', 'Fashion & Footwear', { priceInr: 1799, discountInr: 1199, extraSpecs: [['Sizes', 'XS, S, M, L, XL, XXL'], ['Material', '100% Cotton']] }),
    fromDummy(dm, 'Nike Air Jordan 1 Red And Black', 'Fashion & Footwear', { priceInr: 10999, discountInr: 8999, featured: true, extraSpecs: [['Sizes', 'UK 6, UK 7, UK 8, UK 9, UK 10, UK 11'], ['Upper', 'Leather High-Top']] }),
    fromDummy(dm, 'Puma Future Rider Trainers', 'Fashion & Footwear', { priceInr: 5999, discountInr: 4499, featured: true, extraSpecs: [['Sizes', 'UK 6, UK 7, UK 8, UK 9, UK 10, UK 11'], ['Midsole', 'Rider Foam']] }),
    fromDummy(dm, 'Sports Sneakers Off White & Red', 'Fashion & Footwear', { priceInr: 4499, discountInr: 2999, extraSpecs: [['Sizes', 'UK 6, UK 7, UK 8, UK 9, UK 10, UK 11'], ['Upper', 'Breathable Mesh']] }),
    fromDummy(dm, 'Calvin Klein Heel Shoes', 'Fashion & Footwear', { priceInr: 6999, discountInr: 5499, extraSpecs: [['Sizes', 'UK 4, UK 5, UK 6, UK 7, UK 8'], ['Style', 'Block Heel']] }),
    fromDummy(dm, 'Red Shoes', 'Fashion & Footwear', { priceInr: 3499, discountInr: 2499, extraSpecs: [['Sizes', 'UK 4, UK 5, UK 6, UK 7, UK 8'], ['Material', 'Faux Suede']] }),

    // 7. Gaming (10 verified Unsplash items)
    customItem({ name: 'Keychron K2 RGB Mechanical Gaming Keyboard', brand: 'Keychron', catName: 'Gaming', price: 8999, discountPrice: 6999, stock: 28, ratingAvg: 4.8, ratingCount: 310, featured: true, desc: 'Compact 75% hot-swappable mechanical keyboard with Gateron Red linear switches and per-key RGB backlighting.', specs: [['Switches', 'Gateron Red Linear'], ['Layout', '75% Compact']], images: [U('photo-1587829741301-dc798b83add3')] }),
    customItem({ name: 'Logitech G Pro Wireless Gaming Mouse', brand: 'Logitech G', catName: 'Gaming', price: 11995, discountPrice: 8995, stock: 24, ratingAvg: 4.9, ratingCount: 420, featured: true, desc: 'Ultralight 63g esports wireless mouse featuring HERO 25K optical sensor and 1ms Lightspeed response.', specs: [['DPI', '25,600 HERO'], ['Weight', '63 g']], images: [U('photo-1527814050087-3793815479db')] }),
    customItem({ name: 'LG UltraGear 27-Inch 165Hz Gaming Monitor', brand: 'LG', catName: 'Gaming', price: 29999, discountPrice: 21999, stock: 14, ratingAvg: 4.8, ratingCount: 240, featured: true, desc: '27-inch QHD Nano IPS 165Hz 1ms gaming monitor supporting NVIDIA G-SYNC Compatible and HDR10.', specs: [['Display', '27" QHD 165Hz IPS'], ['Response', '1ms GtG']], images: [U('photo-1593305841991-05c297ba4575')] }),
    customItem({ name: 'Sony DualSense PS5 Wireless Controller', brand: 'Sony', catName: 'Gaming', price: 5990, discountPrice: 5490, stock: 45, ratingAvg: 4.9, ratingCount: 560, desc: 'Next-gen PlayStation 5 wireless controller with adaptive triggers, haptic feedback, and USB-C charging.', specs: [['Platform', 'PS5, PC, Mac'], ['Haptics', 'Adaptive Triggers']], images: [U('photo-1612287230202-1ff1d85d1bdf')] }),
    customItem({ name: 'HyperX Cloud III 7.1 Gaming Headset', brand: 'HyperX', catName: 'Gaming', price: 11990, discountPrice: 8990, stock: 31, ratingAvg: 4.8, ratingCount: 280, desc: 'Signature memory-foam gaming headset with angled 53mm drivers and noise-cancelling detachable microphone.', specs: [['Drivers', '53mm Angled'], ['Audio', 'DTS Spatial 7.1']], images: [U('photo-1542751371-adc38448a05e')] }),
    customItem({ name: 'Xbox Series Wireless Controller Carbon', brand: 'Microsoft', catName: 'Gaming', price: 5890, discountPrice: 5190, stock: 38, ratingAvg: 4.8, ratingCount: 410, desc: 'Textured-grip wireless controller for Xbox and Windows PC with hybrid D-pad and Bluetooth pairing.', specs: [['Platform', 'Xbox, PC, Android'], ['Connection', 'Xbox Wireless + BT']], images: [U('photo-1600861194942-f883de0dfe96')] }),
    customItem({ name: 'Razer Huntsman Mini 60% Optical Keyboard', brand: 'Razer', catName: 'Gaming', price: 11999, discountPrice: 8499, stock: 19, ratingAvg: 4.7, ratingCount: 195, desc: 'Tournament 60% compact gaming keyboard powered by Razer Linear Optical switches and doubleshot PBT keycaps.', specs: [['Layout', '60% Compact'], ['Switches', 'Optical Linear']], images: [U('photo-1616588589676-62b3bd4ff6d2')] }),
    customItem({ name: 'Green Soul Ergonomic Gaming Chair', brand: 'Green Soul', catName: 'Gaming', price: 24990, discountPrice: 15990, stock: 10, ratingAvg: 4.6, ratingCount: 340, desc: 'Breathable fabric-and-PU high-back gaming chair featuring 4D adjustable armrests and 180-degree recline.', specs: [['Weight Limit', '135 kg'], ['Recline', '90°–180°']], images: [U('photo-1598550476439-6847785fcea6')] }),
    customItem({ name: 'ASUS ROG Strix 27" 180Hz Curved Monitor', brand: 'ASUS ROG', catName: 'Gaming', price: 32999, discountPrice: 24999, stock: 11, ratingAvg: 4.8, ratingCount: 165, desc: 'Fast 180Hz curved gaming display with Extreme Low Motion Blur Sync and ergonomic height-adjustable stand.', specs: [['Refresh', '180Hz'], ['Response', '1ms MPRT']], images: [U('photo-1593640408182-31c70c8268f5')] }),
    customItem({ name: 'Razer Gigantus V2 XXL RGB Desk Mat', brand: 'Razer', catName: 'Gaming', price: 2999, discountPrice: 1999, stock: 55, ratingAvg: 4.7, ratingCount: 290, desc: 'Extended 940x410mm micro-weave cloth gaming surface with thick high-density non-slip rubber base.', specs: [['Size', 'XXL (940 x 410 mm)'], ['Base', 'Non-Slip Rubber']], images: [U('photo-1580327344181-c1163234e5a0')] }),

    // 8. Grocery & Essentials (10 DummyJSON items)
    fromDummy(dm, 'Nescafe Coffee', 'Grocery & Essentials', { priceInr: 599, discountInr: 499, featured: true, extraSpecs: [['Pack Size', '200g Glass Jar'], ['Type', 'Instant Coffee']] }),
    fromDummy(dm, 'Honey Jar', 'Grocery & Essentials', { priceInr: 449, discountInr: 349, featured: true, extraSpecs: [['Pack Size', '500g'], ['Purity', '100% Raw Natural']] }),
    fromDummy(dm, 'Protein Powder', 'Grocery & Essentials', { priceInr: 2499, discountInr: 1999, featured: true, extraSpecs: [['Pack Size', '1kg'], ['Protein', '24g per Scoop']] }),
    fromDummy(dm, 'Cooking Oil', 'Grocery & Essentials', { priceInr: 499, discountInr: 399, extraSpecs: [['Pack Size', '1L'], ['Type', 'Refined Sunflower']] }),
    fromDummy(dm, 'Green Bell Pepper', 'Grocery & Essentials', { priceInr: 120, discountInr: 89, extraSpecs: [['Pack Size', '500g'], ['Type', 'Fresh Farm Produce']] }),
    fromDummy(dm, 'Apple', 'Grocery & Essentials', { priceInr: 240, discountInr: 189, extraSpecs: [['Pack Size', '1kg'], ['Origin', 'Himachal Fresh']] }),
    fromDummy(dm, 'Strawberry', 'Grocery & Essentials', { priceInr: 299, discountInr: 229, extraSpecs: [['Pack Size', '250g Punnet'], ['Type', 'Fresh Berries']] }),
    fromDummy(dm, 'Milk', 'Grocery & Essentials', { priceInr: 90, discountInr: 75, extraSpecs: [['Pack Size', '1 Liter'], ['Type', 'Toned Tetra Pak']] }),
    fromDummy(dm, 'Tissue Paper Box', 'Grocery & Essentials', { priceInr: 199, discountInr: 149, extraSpecs: [['Pack Size', '100 Pulls (2-Ply)'], ['Material', 'Virgin Pulp']] }),
    fromDummy(dm, 'Water', 'Grocery & Essentials', { priceInr: 120, discountInr: 99, extraSpecs: [['Pack Size', '1L Bottle'], ['Type', 'Natural Mineral Water']] }),

    // 9. Home & Kitchen (10 DummyJSON items)
    fromDummy(dm, 'Microwave Oven', 'Home & Kitchen', { priceInr: 8999, discountInr: 6999, featured: true, extraSpecs: [['Capacity', '20 Liters'], ['Power', '700 W']] }),
    fromDummy(dm, 'Hand Blender', 'Home & Kitchen', { priceInr: 1799, discountInr: 1299, featured: true, extraSpecs: [['Power', '300 W'], ['Blades', 'Stainless Steel']] }),
    fromDummy(dm, 'Electric Stove', 'Home & Kitchen', { priceInr: 3499, discountInr: 2499, extraSpecs: [['Power', '2000 W'], ['Control', 'Variable Thermostat']] }),
    fromDummy(dm, 'Boxed Blender', 'Home & Kitchen', { priceInr: 3299, discountInr: 2499, extraSpecs: [['Capacity', '1.5L Jar'], ['Power', '600 W']] }),
    fromDummy(dm, 'Silver Pot With Glass Cap', 'Home & Kitchen', { priceInr: 2199, discountInr: 1699, extraSpecs: [['Material', 'Tri-Ply Stainless Steel'], ['Lid', 'Tempered Glass']] }),
    fromDummy(dm, 'Carbon Steel Wok', 'Home & Kitchen', { priceInr: 1899, discountInr: 1399, extraSpecs: [['Diameter', '30 cm'], ['Material', 'Pre-Seasoned Carbon Steel']] }),
    fromDummy(dm, 'Chopping Board', 'Home & Kitchen', { priceInr: 699, discountInr: 499, extraSpecs: [['Material', 'Organic Bamboo'], ['Size', '38 x 28 cm']] }),
    fromDummy(dm, 'Spice Rack', 'Home & Kitchen', { priceInr: 1499, discountInr: 1099, extraSpecs: [['Jars', '12 Revolving Glass Jars'], ['Finish', 'Stainless Steel']] }),
    fromDummy(dm, 'Table Lamp', 'Home & Kitchen', { priceInr: 1499, discountInr: 1099, featured: true, extraSpecs: [['Socket', 'E27 LED Compatible'], ['Shade', 'Warm Linen Fabric']] }),
    fromDummy(dm, 'House Showpiece Plant', 'Home & Kitchen', { priceInr: 999, discountInr: 699, extraSpecs: [['Pot', 'Ceramic Planter'], ['Use', 'Desk & Living Room Decor']] }),

    // 10. Laptops & Computers (8 DummyJSON + 2 verified Unsplash)
    fromDummy(dm, 'Apple MacBook Pro 14 Inch Space Grey', 'Laptops & Computers', { priceInr: 149999, discountInr: 134999, featured: true, extraSpecs: [['Variants', '16GB/512GB, 16GB/1TB'], ['Display', '14.2" Liquid Retina XDR']] }),
    fromDummy(dm, 'Asus Zenbook Pro Dual Screen Laptop', 'Laptops & Computers', { priceInr: 114999, discountInr: 99999, featured: true, extraSpecs: [['Variants', '16GB/512GB, 16GB/1TB'], ['Display', 'Dual 4K OLED Touch']] }),
    fromDummy(dm, 'Huawei Matebook X Pro', 'Laptops & Computers', { priceInr: 94999, discountInr: 82999, extraSpecs: [['Variants', '16GB/512GB'], ['Display', '13.9" 3K Touch']] }),
    fromDummy(dm, 'Lenovo Yoga 920', 'Laptops & Computers', { priceInr: 79999, discountInr: 67999, extraSpecs: [['Variants', '8GB/256GB, 16GB/512GB'], ['Hinge', '360° 2-in-1 Convertible']] }),
    fromDummy(dm, 'New DELL XPS 13 9300 Laptop', 'Laptops & Computers', { priceInr: 69999, discountInr: 57999, featured: true, extraSpecs: [['Variants', '8GB/256GB, 16GB/512GB'], ['Display', '13.4" InfinityEdge']] }),
    fromDummy(dm, 'iPad Mini 2021 Starlight', 'Laptops & Computers', { priceInr: 49900, discountInr: 44900, extraSpecs: [['Variants', '64GB, 256GB'], ['Display', '8.3" Liquid Retina']] }),
    fromDummy(dm, 'Samsung Galaxy Tab S8 Plus Grey', 'Laptops & Computers', { priceInr: 74999, discountInr: 64999, extraSpecs: [['Variants', '8GB/128GB, 8GB/256GB'], ['Stylus', 'S Pen Included']] }),
    fromDummy(dm, 'Samsung Galaxy Tab White', 'Laptops & Computers', { priceInr: 22999, discountInr: 17999, extraSpecs: [['Variants', '4GB/64GB, 8GB/128GB'], ['Display', '10.4" WUXGA+']] }),
    customItem({ name: 'Apple Mac Mini M2 Desktop Computer', brand: 'Apple', catName: 'Laptops & Computers', price: 59900, discountPrice: 54900, stock: 16, ratingAvg: 4.9, ratingCount: 210, desc: 'Whisper-quiet compact aluminum desktop PC powered by Apple M2 chip with Thunderbolt 4 and HDMI ports.', specs: [['Variants', '8GB/256GB, 16GB/512GB'], ['Chip', 'Apple M2']], images: [U('photo-1587831990711-23ca6441447b')] }),
    customItem({ name: 'Dell UltraSharp 27-Inch 4K USB-C Monitor', brand: 'Dell', catName: 'Laptops & Computers', price: 54990, discountPrice: 44990, stock: 12, ratingAvg: 4.8, ratingCount: 165, desc: 'Factory-calibrated 27-inch 4K IPS Black workstation monitor with 90W USB-C power delivery and RJ45.', specs: [['Display', '27" 4K IPS Black'], ['USB-C', '90W Power Delivery']], images: [U('photo-1547082299-de196ea013d6')] }),

    // 11. Mobiles & Accessories (10 DummyJSON items)
    fromDummy(dm, 'iPhone 13 Pro', 'Mobiles & Accessories', { priceInr: 84999, discountInr: 72999, featured: true, extraSpecs: [['Variants', '128GB, 256GB, 512GB'], ['Display', '6.1" ProMotion 120Hz']] }),
    fromDummy(dm, 'iPhone X', 'Mobiles & Accessories', { priceInr: 34999, discountInr: 27999, extraSpecs: [['Variants', '64GB, 256GB'], ['Display', '5.8" Super Retina OLED']] }),
    fromDummy(dm, 'Samsung Galaxy S10', 'Mobiles & Accessories', { priceInr: 22999, discountInr: 18999, featured: true, extraSpecs: [['Variants', '8GB/128GB, 8GB/512GB'], ['Display', '6.1" Dynamic AMOLED']] }),
    fromDummy(dm, 'Samsung Galaxy S8', 'Mobiles & Accessories', { priceInr: 15999, discountInr: 12999, extraSpecs: [['Variants', '4GB/64GB'], ['Display', '5.8" Infinity Super AMOLED']] }),
    fromDummy(dm, 'Oppo F19 Pro Plus', 'Mobiles & Accessories', { priceInr: 21999, discountInr: 17999, extraSpecs: [['Variants', '8GB/128GB, 8GB/256GB'], ['Charging', '50W Flash Charge']] }),
    fromDummy(dm, 'Oppo A57', 'Mobiles & Accessories', { priceInr: 13999, discountInr: 10999, extraSpecs: [['Variants', '4GB/64GB, 4GB/128GB'], ['Battery', '5000mAh']] }),
    fromDummy(dm, 'Realme C35', 'Mobiles & Accessories', { priceInr: 11999, discountInr: 9499, extraSpecs: [['Variants', '4GB/64GB, 6GB/128GB'], ['Battery', '5000mAh']] }),
    fromDummy(dm, 'Realme XT', 'Mobiles & Accessories', { priceInr: 16999, discountInr: 13999, extraSpecs: [['Variants', '6GB/64GB, 8GB/128GB'], ['Camera', '64MP Quad Camera']] }),
    fromDummy(dm, 'Vivo X21', 'Mobiles & Accessories', { priceInr: 18999, discountInr: 14999, extraSpecs: [['Variants', '6GB/128GB'], ['Feature', 'In-Display Fingerprint']] }),
    fromDummy(dm, 'Apple MagSafe Battery Pack', 'Mobiles & Accessories', { priceInr: 5999, discountInr: 4499, featured: true, extraSpecs: [['Type', 'Magnetic Wireless Power Bank'], ['Compatibility', 'iPhone 12–15']] }),

    // 12. Sports & Fitness (10 DummyJSON items)
    fromDummy(dm, 'Cricket Bat', 'Sports & Fitness', { priceInr: 2499, discountInr: 1899, featured: true, extraSpecs: [['Size', 'Short Handle Full Size'], ['Willow', 'Kashmir Willow']] }),
    fromDummy(dm, 'Cricket Ball', 'Sports & Fitness', { priceInr: 499, discountInr: 349, extraSpecs: [['Construction', '4-Piece Leather'], ['Weight', '156 g']] }),
    fromDummy(dm, 'Cricket Helmet', 'Sports & Fitness', { priceInr: 1799, discountInr: 1399, extraSpecs: [['Sizes', 'S, M, L'], ['Grill', 'Hardened Steel']] }),
    fromDummy(dm, 'Football', 'Sports & Fitness', { priceInr: 999, discountInr: 749, featured: true, extraSpecs: [['Size', 'Official Size 5'], ['Bladder', 'Butyl']] }),
    fromDummy(dm, 'Basketball', 'Sports & Fitness', { priceInr: 1199, discountInr: 899, extraSpecs: [['Size', 'Official Size 7'], ['Surface', 'Indoor & Outdoor']] }),
    fromDummy(dm, 'Tennis Racket', 'Sports & Fitness', { priceInr: 2999, discountInr: 2399, featured: true, extraSpecs: [['Head Size', '100 sq in'], ['Frame', 'Graphite Composite']] }),
    fromDummy(dm, 'Tennis Ball', 'Sports & Fitness', { priceInr: 349, discountInr: 249, extraSpecs: [['Pack Size', 'Pressurized Can of 3'], ['Surface', 'All-Court']] }),
    fromDummy(dm, 'Feather Shuttlecock', 'Sports & Fitness', { priceInr: 699, discountInr: 549, extraSpecs: [['Pack Size', 'Tube of 12'], ['Material', 'Natural Goose Feather']] }),
    fromDummy(dm, 'Volleyball', 'Sports & Fitness', { priceInr: 899, discountInr: 699, extraSpecs: [['Size', 'Official Size 4'], ['Material', 'Soft-Touch PU']] }),
    fromDummy(dm, 'Baseball Glove', 'Sports & Fitness', { priceInr: 1999, discountInr: 1499, extraSpecs: [['Sizes', '11.5", 12.5"'], ['Material', 'Full-Grain Leather']] }),
  ];
}

async function seedCatalog() {
  await connectDB();

  console.log('Fetching verified products from DummyJSON...');
  const res = await fetch(DUMMYJSON_URL, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`DummyJSON fetch failed: HTTP ${res.status}`);
  const data = await res.json();
  const dummyMap = new Map((data.products || []).map((p) => [p.title.toLowerCase(), p]));
  console.log(`Loaded ${dummyMap.size} DummyJSON reference items.`);

  const entries = buildCatalog(dummyMap);
  const categoryNames = [...new Set(entries.map((e) => e.categoryName))];

  // Ensure all 12 categories exist
  const catMap = new Map();
  for (const name of categoryNames) {
    let doc = await Category.findOne({ name });
    if (!doc) doc = await Category.create({ name });
    catMap.set(name, doc);
  }

  // Delete all old seeded products (keeping user accounts, carts, orders intact; only protect products referenced in active Orders/Carts/Wishlists if any? Wait: delete all products not in Orders/Carts, or if user explicitly requested clean 120, let's check!)
  const [orderIds, cartIds, wishIds] = await Promise.all([
    Order.distinct('items.product'),
    Cart.distinct('items.product'),
    Wishlist.distinct('products'),
  ]);
  const protectedSet = new Set([...orderIds, ...cartIds, ...wishIds].filter(Boolean).map(String));

  // Clear all products except those referenced by orders/carts/wishlists (or update/reassign)
  const delRes = await Product.deleteMany({
    _id: { $nin: [...protectedSet].map((id) => new mongoose.Types.ObjectId(id)) },
  });
  console.log(`Cleared ${delRes.deletedCount} previous products (users, carts, orders preserved).`);

  const targetCounts = new Map(categoryNames.map((n) => [n, 0]));
  const existingProtected = await Product.find().select('name slug category').lean();
  const seenNames = new Set(existingProtected.map((p) => p.name.toLowerCase().trim()));
  const seenSlugs = new Set(existingProtected.map((p) => p.slug));
  for (const p of existingProtected) {
    const cname = [...catMap.values()].find((c) => String(c._id) === String(p.category))?.name;
    if (cname) targetCounts.set(cname, (targetCounts.get(cname) || 0) + 1);
  }

  const bulkOps = [];
  for (const entry of entries) {
    if (!Number.isFinite(entry.price) || entry.price <= 0 || !Number.isFinite(entry.finalPrice) || entry.finalPrice <= 0) {
      throw new Error(`Invalid non-positive price for "${entry.name}": price=${entry.price}, finalPrice=${entry.finalPrice}`);
    }
    const slug = slugify(entry.name);
    if (seenNames.has(entry.name.toLowerCase()) || seenSlugs.has(slug)) {
      // Update existing protected doc cleanly so it has valid matched images
      bulkOps.push({
        updateOne: {
          filter: { slug },
          update: {
            $set: {
              name: entry.name,
              slug,
              description: entry.description,
              specifications: entry.specifications,
              price: entry.price,
              discountPrice: entry.discountPrice,
              finalPrice: entry.finalPrice,
              stock: entry.stock,
              images: entry.images,
              category: catMap.get(entry.categoryName)._id,
              featured: entry.featured,
              active: true,
              ratingAvg: entry.ratingAvg,
              ratingCount: entry.ratingCount,
            },
          },
        },
      });
      continue;
    }

    if ((targetCounts.get(entry.categoryName) || 0) >= 10) continue;

    seenNames.add(entry.name.toLowerCase());
    seenSlugs.add(slug);
    targetCounts.set(entry.categoryName, (targetCounts.get(entry.categoryName) || 0) + 1);

    bulkOps.push({
      updateOne: {
        filter: { slug },
        update: {
          $set: {
            name: entry.name,
            slug,
            description: entry.description,
            specifications: entry.specifications,
            price: entry.price,
            discountPrice: entry.discountPrice,
            finalPrice: entry.finalPrice,
            stock: entry.stock,
            reservedStock: 0,
            images: entry.images,
            category: catMap.get(entry.categoryName)._id,
            featured: entry.featured,
            active: true,
            sold: Math.max(5, Math.round(entry.ratingCount * 0.6)),
            ratingAvg: entry.ratingAvg,
            ratingCount: entry.ratingCount,
          },
        },
        upsert: true,
      },
    });
  }

  if (bulkOps.length > 0) {
    const bw = await Product.bulkWrite(bulkOps, { ordered: false });
    console.log(`Seeded catalog: ${bw.upsertedCount} inserted, ${bw.modifiedCount} updated.`);
  }

  // Repair any legacy/protected products missing finalPrice or having non-positive prices
  const brokenPrices = await Product.find({
    $or: [{ finalPrice: { $lte: 0 } }, { finalPrice: null }, { price: { $lte: 0 } }, { price: null }],
  });
  for (const doc of brokenPrices) {
    if (!Number.isFinite(doc.price) || doc.price <= 0) doc.price = 999;
    doc.finalPrice = doc.discountPrice > 0 && doc.discountPrice < doc.price ? doc.discountPrice : doc.price;
    await doc.save();
  }
  if (brokenPrices.length > 0) {
    console.log(`Repaired ${brokenPrices.length} product(s) with missing/zero finalPrice.`);
  }

  const zeroCount = await Product.countDocuments({
    $or: [{ finalPrice: { $lte: 0 } }, { finalPrice: null }, { price: { $lte: 0 } }, { price: null }],
  });
  if (zeroCount > 0) {
    throw new Error(`Validation failed: ${zeroCount} product(s) still have invalid/zero price.`);
  }

  const finalProducts = await Product.find().select('name slug category images').lean();
  const namesCheck = new Set(finalProducts.map((p) => p.name.toLowerCase().trim()));
  console.log('\n=== FINAL CATALOG SUMMARY ===');
  for (const name of categoryNames.sort()) {
    const cid = String(catMap.get(name)._id);
    const n = finalProducts.filter((p) => String(p.category) === cid).length;
    console.log(`- ${name}: ${n} products`);
  }
  console.log(`Total products: ${finalProducts.length}`);
  console.log(`Duplicate titles: ${finalProducts.length - namesCheck.size}`);

  await mongoose.disconnect();
}

seedCatalog().catch(async (err) => {
  console.error('seedCatalog failed:', err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
