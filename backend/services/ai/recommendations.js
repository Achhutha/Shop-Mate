import { User, Order, Wishlist, Cart, Product } from '../../models/index.js';

const CARD_FIELDS = 'name slug price discountPrice finalPrice images stock reservedStock ratingAvg ratingCount featured sold category specifications createdAt';

const IN_STOCK_FILTER = {
  active: true,
  $expr: {
    $gt: [{ $subtract: ['$stock', { $ifNull: ['$reservedStock', 0] }] }, 0],
  },
};

function extractBrand(product) {
  if (!product) return null;
  if (product.brand) return String(product.brand).trim().toLowerCase();
  const spec = (product.specifications || []).find((s) => /^brand$/i.test(s?.key || ''));
  return spec?.value ? String(spec.value).trim().toLowerCase() : null;
}

function addCategoryWeight(map, categoryId, weight, source) {
  if (!categoryId) return;
  const key = String(categoryId);
  const existing = map.get(key) || { weight: 0, topSource: source, topWeight: 0 };
  existing.weight += weight;
  if (weight > existing.topWeight) {
    existing.topWeight = weight;
    existing.topSource = source;
  }
  map.set(key, existing);
}

function addBrandWeight(map, brand, weight) {
  if (!brand) return;
  map.set(brand, (map.get(brand) || 0) + weight);
}

function stripInternal(product, reason) {
  const { specifications, ...card } = product;
  return { ...card, reason };
}

function guestReason(product) {
  if (product.featured) return 'Trending Choice';
  if ((product.ratingAvg || 0) >= 4) return 'Customer Favorite';
  return 'Popular Pick';
}

export async function getPersonalizedRecommendations({ userId = null, limit = 8 } = {}) {
  const lim = Math.min(24, Math.max(1, Number(limit) || 8));

  if (!userId) {
    const fallbackDocs = await Product.find(IN_STOCK_FILTER)
      .select(CARD_FIELDS)
      .populate('category', 'name slug')
      .sort({ featured: -1, sold: -1, ratingAvg: -1, createdAt: -1 })
      .limit(lim)
      .lean();

    const products = fallbackDocs.map((p) => stripInternal(p, guestReason(p)));
    return { products, total: products.length, personalized: false };
  }

  const [userDoc, orders, wishlistDoc, cartDoc] = await Promise.all([
    User.findById(userId)
      .select('recentViews')
      .populate('recentViews.product', 'category finalPrice specifications name')
      .lean(),
    Order.find({ user: userId, status: { $nin: ['CANCELLED', 'EXPIRED'] } })
      .sort({ createdAt: -1 })
      .limit(20)
      .populate('items.product', 'category finalPrice specifications name')
      .lean(),
    Wishlist.findOne({ user: userId })
      .populate('products', 'category finalPrice specifications name')
      .lean(),
    Cart.findOne({ user: userId })
      .populate('items.product', 'category finalPrice specifications name')
      .lean(),
  ]);

  const categoryWeights = new Map();
  const brandWeights = new Map();
  const pricePoints = [];
  const seedProductIds = new Set();
  const cartOrOrderedIds = new Set();

  for (const order of orders || []) {
    for (const item of order.items || []) {
      const prod = item.product;
      if (!prod?._id) continue;
      seedProductIds.add(String(prod._id));
      cartOrOrderedIds.add(String(prod._id));
      addCategoryWeight(categoryWeights, prod.category, 4, 'order');
      addBrandWeight(brandWeights, extractBrand(prod), 3);
      if (Number.isFinite(prod.finalPrice)) pricePoints.push(prod.finalPrice);
    }
  }

  for (const prod of wishlistDoc?.products || []) {
    if (!prod?._id) continue;
    seedProductIds.add(String(prod._id));
    addCategoryWeight(categoryWeights, prod.category, 3, 'wishlist');
    addBrandWeight(brandWeights, extractBrand(prod), 2.5);
    if (Number.isFinite(prod.finalPrice)) pricePoints.push(prod.finalPrice);
  }

  for (const item of cartDoc?.items || []) {
    const prod = item.product;
    if (!prod?._id) continue;
    seedProductIds.add(String(prod._id));
    cartOrOrderedIds.add(String(prod._id));
    addCategoryWeight(categoryWeights, prod.category, 3, 'cart');
    addBrandWeight(brandWeights, extractBrand(prod), 2);
    if (Number.isFinite(prod.finalPrice)) pricePoints.push(prod.finalPrice);
  }

  for (const view of userDoc?.recentViews || []) {
    const prod = view.product;
    const catId = prod?.category || view.category;
    if (prod?._id) seedProductIds.add(String(prod._id));
    addCategoryWeight(categoryWeights, catId, 2, 'view');
    addBrandWeight(brandWeights, extractBrand(prod), 1.5);
    if (Number.isFinite(prod?.finalPrice)) pricePoints.push(prod.finalPrice);
  }

  const hasSignals = categoryWeights.size > 0 || brandWeights.size > 0 || seedProductIds.size > 0;
  if (!hasSignals) {
    const fallbackDocs = await Product.find(IN_STOCK_FILTER)
      .select(CARD_FIELDS)
      .populate('category', 'name slug')
      .sort({ featured: -1, sold: -1, ratingAvg: -1, createdAt: -1 })
      .limit(lim)
      .lean();

    const products = fallbackDocs.map((p) => stripInternal(p, guestReason(p)));
    return { products, total: products.length, personalized: false };
  }

  const coOccurrenceWeights = new Map();
  if (seedProductIds.size > 0) {
    const coOrders = await Order.find({
      user: { $ne: userId },
      status: { $nin: ['CANCELLED', 'EXPIRED'] },
      'items.product': { $in: [...seedProductIds] },
    })
      .select('items.product')
      .limit(50)
      .lean();

    for (const coOrder of coOrders) {
      for (const item of coOrder.items || []) {
        const pid = String(item.product || '');
        if (!pid || seedProductIds.has(pid)) continue;
        coOccurrenceWeights.set(pid, (coOccurrenceWeights.get(pid) || 0) + 1);
      }
    }
  }

  const avgPrice = pricePoints.length
    ? pricePoints.reduce((sum, v) => sum + v, 0) / pricePoints.length
    : null;

  const candidates = await Product.find(IN_STOCK_FILTER)
    .select(CARD_FIELDS)
    .populate('category', 'name slug')
    .sort({ sold: -1, ratingAvg: -1, createdAt: -1 })
    .limit(120)
    .lean();

  const scored = candidates.map((product) => {
    const pid = String(product._id);
    const catId = String(product.category?._id || product.category || '');
    const catName = product.category?.name || 'this category';
    const catEntry = categoryWeights.get(catId);
    const brand = extractBrand(product);
    const brandScore = brand ? brandWeights.get(brand) || 0 : 0;
    const coCount = coOccurrenceWeights.get(pid) || 0;

    let priceScore = 0;
    if (avgPrice && avgPrice > 0 && Number.isFinite(product.finalPrice)) {
      const ratio = Math.abs(product.finalPrice - avgPrice) / avgPrice;
      if (ratio <= 0.4) priceScore = 2;
      else if (ratio <= 0.7) priceScore = 1;
    }

    const catScore = catEntry ? Math.min(8, catEntry.weight) : 0;
    const coScore = Math.min(6, coCount * 2);
    const qualityScore = Math.min(2, (product.ratingAvg || 0) * 0.4)
      + Math.min(1.5, (product.sold || 0) * 0.02)
      + (product.featured ? 0.5 : 0);

    // Slightly down-rank items already in cart or previously ordered so new discoveries surface first.
    const noveltyPenalty = cartOrOrderedIds.has(pid) ? -3 : 0;
    const totalScore = catScore + brandScore + coScore + priceScore + qualityScore + noveltyPenalty;

    let reason;
    if (coScore >= catScore && coScore > 0) {
      reason = 'Frequently bought with items you viewed';
    } else if (catEntry?.topSource === 'order') {
      reason = 'Based on your recent orders';
    } else if (catEntry?.topSource === 'wishlist') {
      reason = 'Similar to items in your wishlist';
    } else if (catEntry?.topSource === 'cart') {
      reason = 'Complements items in your cart';
    } else if (catEntry?.topSource === 'view') {
      reason = `Because you viewed ${catName}`;
    } else if (brandScore > 0) {
      reason = 'Matches your preferred brands';
    } else {
      reason = `Popular in ${catName}`;
    }

    return { product, score: totalScore, reason };
  });

  scored.sort((a, b) => b.score - a.score);
  const products = scored.slice(0, lim).map(({ product, reason }) => stripInternal(product, reason));

  return { products, total: products.length, personalized: true };
}
