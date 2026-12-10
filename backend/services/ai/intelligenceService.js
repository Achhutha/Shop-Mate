import mongoose from 'mongoose';
import { LRUCache } from 'lru-cache';
import { Product, Order, Coupon, Review, User, Category } from '../../models/index.js';
import { getSettings } from '../pricing.js';
import { callStructuredAi, getActiveAiInfo } from './aiService.js';
import { round2 } from '../../utils/index.js';

const intelCache = new LRUCache({
  max: 120,
  ttl: 60 * 1000, // 60s TTL for admin intelligence queries
});

function hasConfiguredLlm() {
  return getActiveAiInfo().provider !== 'fallback';
}

/**
 * 1. AI Dynamic Pricing & Discount Advisor
 */
export async function runPricingAdvisor({ limit = 40 } = {}) {
  const cacheKey = `pricing:${limit}`;
  const cached = intelCache.get(cacheKey);
  if (cached) return cached;

  const products = await Product.find({ active: true })
    .populate('category', 'name')
    .select('name slug price discountPrice finalPrice stock reservedStock sold ratingAvg ratingCount category')
    .sort('-createdAt')
    .limit(Math.min(100, Math.max(5, Number(limit) || 40)))
    .lean();

  const recommendations = products.map((p) => {
    const price = Number(p.price || 0);
    const currentFinal = Number(p.finalPrice || p.discountPrice || price);
    const availableStock = Math.max(0, Number(p.stock || 0) - Number(p.reservedStock || 0));
    const sold = Number(p.sold || 0);
    const ratingAvg = Number(p.ratingAvg || 0);
    const currentDiscountPct = price > 0 && currentFinal < price ? Math.round(((price - currentFinal) / price) * 100) : 0;

    let strategy = 'OPTIMAL';
    let suggestedDiscountPercent = currentDiscountPct;
    let impact = 'Steady margin & velocity';
    let rationale = 'Stock and sales velocity are in healthy equilibrium.';

    if (availableStock <= 5 && sold >= 5) {
      strategy = 'PROTECT_STOCK';
      suggestedDiscountPercent = Math.max(0, currentDiscountPct - 10);
      impact = '+8–14% margin protection';
      rationale = `Only ${availableStock} units available with ${sold} sold. Trim discount to preserve margin until restock.`;
    } else if (availableStock >= 20 && sold <= 3) {
      strategy = 'BOOST_DEAL';
      suggestedDiscountPercent = Math.min(45, Math.max(15, currentDiscountPct + 12));
      impact = '+25–40% expected velocity lift';
      rationale = `High inventory (${availableStock} units) with slow turnover (${sold} sold). A sharper markdown can accelerate sell-through.`;
    } else if (availableStock >= 6 && availableStock <= 25 && ratingAvg >= 4.0) {
      strategy = 'BUNDLE_CANDIDATE';
      suggestedDiscountPercent = Math.min(35, Math.max(10, currentDiscountPct || 12));
      impact = '+15–22% AOV via cart bundling';
      rationale = `Strong rating (${ratingAvg.toFixed(1)}★) and healthy stock (${availableStock} units). Ideal for ₹999+ cart rescue & bundle promos.`;
    } else if (availableStock === 0) {
      strategy = 'PROTECT_STOCK';
      suggestedDiscountPercent = 0;
      impact = 'Restock required';
      rationale = 'Out of stock. Pause promotional discounting until replenishment.';
    }

    const suggestedDiscountPrice =
      suggestedDiscountPercent > 0 && price > 0
        ? Math.max(1, Math.round(price * (1 - suggestedDiscountPercent / 100)))
        : 0;

    return {
      productId: p._id,
      name: p.name,
      category: p.category?.name || 'General',
      price,
      currentDiscountPrice: Number(p.discountPrice || 0),
      currentFinalPrice: currentFinal,
      currentDiscountPercent: currentDiscountPct,
      availableStock,
      sold,
      ratingAvg,
      strategy,
      suggestedDiscountPrice,
      suggestedDiscountPercent,
      impact,
      rationale,
    };
  });

  const counts = recommendations.reduce(
    (acc, r) => {
      acc[r.strategy] = (acc[r.strategy] || 0) + 1;
      return acc;
    },
    { BOOST_DEAL: 0, PROTECT_STOCK: 0, BUNDLE_CANDIDATE: 0, OPTIMAL: 0 }
  );

  let mode = 'heuristic';
  let executiveSummary = `Evaluated ${recommendations.length} active SKUs: ${counts.BOOST_DEAL} deal boosts, ${counts.PROTECT_STOCK} stock protections, ${counts.BUNDLE_CANDIDATE} bundle candidates, and ${counts.OPTIMAL} optimal items.`;

  if (hasConfiguredLlm() && recommendations.length > 0) {
    try {
      const topSnapshot = recommendations.slice(0, 8).map((r) => ({
        name: r.name,
        strategy: r.strategy,
        stock: r.availableStock,
        sold: r.sold,
        currentPct: r.currentDiscountPercent,
        suggestedPct: r.suggestedDiscountPercent,
      }));
      const aiRes = await callStructuredAi(
        'You are an e-commerce pricing strategist. Return JSON: { "executiveSummary": string } (max 2 sentences).',
        `Summarize this catalog pricing scan: ${JSON.stringify(topSnapshot)} (counts: ${JSON.stringify(counts)})`,
        { timeoutMs: 4500 }
      );
      if (aiRes?.executiveSummary && typeof aiRes.executiveSummary === 'string') {
        executiveSummary = aiRes.executiveSummary.slice(0, 320);
        mode = 'ai';
      }
    } catch {
      // Fall back cleanly to deterministic summary
    }
  }

  const result = {
    mode,
    generatedAt: new Date().toISOString(),
    summary: {
      totalEvaluated: recommendations.length,
      counts,
      executiveSummary,
    },
    recommendations,
  };

  intelCache.set(cacheKey, result);
  return result;
}

/**
 * 2. AI ₹999 Free-Shipping & Cart Rescue
 */
export async function runCartRescue({ items = [], couponCode = '' } = {}) {
  const settings = await getSettings();
  const freeShippingAbove = Number(settings?.freeShippingAbove ?? 999) || 999;
  const shippingCharge = Number(settings?.shippingCharge ?? 49) || 49;

  const normalizedItems = (Array.isArray(items) ? items : [])
    .map((i) => ({
      productId: String(i.productId || i.product || ''),
      qty: Math.max(1, Math.floor(Number(i.qty) || 1)),
    }))
    .filter((i) => mongoose.isValidObjectId(i.productId));

  const cartIds = [...new Set(normalizedItems.map((i) => i.productId))];
  const cartProducts = cartIds.length
    ? await Product.find({ _id: { $in: cartIds }, active: true })
        .select('name finalPrice price stock reservedStock category')
        .lean()
    : [];

  const prodMap = new Map(cartProducts.map((p) => [String(p._id), p]));
  let subtotal = 0;
  for (const item of normalizedItems) {
    const p = prodMap.get(item.productId);
    if (p) {
      subtotal += Number(p.finalPrice || p.price || 0) * item.qty;
    }
  }
  subtotal = round2(subtotal);

  const now = new Date();
  const activeCoupons = await Coupon.find({
    active: true,
    expiresAt: { $gte: now },
  })
    .sort({ percent: -1 })
    .lean();

  const usableCoupons = activeCoupons.filter((c) => !c.usageLimit || c.used < c.usageLimit);

  const eligibleCoupons = usableCoupons.filter((c) => subtotal >= Number(c.minOrder || 0));
  const bestCoupon = eligibleCoupons[0]
    ? {
        code: eligibleCoupons[0].code,
        percent: eligibleCoupons[0].percent,
        minOrder: eligibleCoupons[0].minOrder || 0,
        estimatedSavings: round2((subtotal * eligibleCoupons[0].percent) / 100),
      }
    : null;

  const nextCouponDoc = usableCoupons
    .filter((c) => subtotal < Number(c.minOrder || 0))
    .sort((a, b) => Number(a.minOrder || 0) - Number(b.minOrder || 0))[0];

  const nextCoupon = nextCouponDoc
    ? {
        code: nextCouponDoc.code,
        percent: nextCouponDoc.percent,
        minOrder: nextCouponDoc.minOrder,
        amountNeeded: round2(Number(nextCouponDoc.minOrder) - subtotal),
      }
    : null;

  const trimmedCode = String(couponCode || '').trim().toUpperCase();
  const activeAppliedCoupon = trimmedCode
    ? usableCoupons.find((c) => c.code === trimmedCode) || null
    : null;

  const appliedDiscount =
    activeAppliedCoupon && subtotal >= Number(activeAppliedCoupon.minOrder || 0)
      ? round2((subtotal * activeAppliedCoupon.percent) / 100)
      : 0;

  const effectiveNet = round2(Math.max(0, subtotal - appliedDiscount));
  const amountToFreeShipping = round2(Math.max(0, freeShippingAbove - effectiveNet));
  const freeShippingUnlocked = amountToFreeShipping <= 0 && subtotal > 0;

  const warnings = [];
  if (!freeShippingUnlocked && subtotal > 0) {
    warnings.push(
      `Add ₹${Math.ceil(amountToFreeShipping)} more to unlock free shipping and save ₹${shippingCharge}.`
    );
  } else if (freeShippingUnlocked && effectiveNet - freeShippingAbove < 150) {
    warnings.push(
      `You are within ₹${Math.round(effectiveNet - freeShippingAbove)} of losing free shipping if you reduce quantities.`
    );
  }
  if (activeAppliedCoupon && subtotal < Number(activeAppliedCoupon.minOrder || 0)) {
    warnings.push(
      `Coupon ${activeAppliedCoupon.code} requires a minimum order of ₹${activeAppliedCoupon.minOrder}.`
    );
  } else if (activeAppliedCoupon && subtotal - Number(activeAppliedCoupon.minOrder || 0) < 150) {
    warnings.push(
      `Reducing cart value below ₹${activeAppliedCoupon.minOrder} will forfeit ${activeAppliedCoupon.code} (${activeAppliedCoupon.percent}% off).`
    );
  }

  // Query 2-4 smart add-on products near the remaining gap (or top-rated affordable add-ons)
  const targetGap = amountToFreeShipping > 0 ? amountToFreeShipping : nextCoupon ? nextCoupon.amountNeeded : 499;
  const maxAddonPrice = Math.max(targetGap + 600, 1200);
  const addonPool = await Product.find({
    active: true,
    _id: { $nin: cartIds },
    stock: { $gt: 0 },
    finalPrice: { $lte: maxAddonPrice },
  })
    .populate('category', 'name')
    .select('name slug price discountPrice finalPrice images stock reservedStock ratingAvg sold category')
    .sort({ sold: -1, ratingAvg: -1 })
    .limit(20)
    .lean();

  const sortedAddons = addonPool
    .filter((p) => Number(p.stock || 0) - Number(p.reservedStock || 0) > 0)
    .map((p) => {
      const price = Number(p.finalPrice || p.price || 0);
      const distance = Math.abs(price - targetGap);
      const bridgesFreeShipping = amountToFreeShipping > 0 && price >= amountToFreeShipping;
      return {
        ...p,
        _score: (bridgesFreeShipping ? 0 : 500) + distance,
        reason: bridgesFreeShipping
          ? `Unlocks FREE ₹${shippingCharge} shipping immediately`
          : `Top-rated add-on (${Number(p.ratingAvg || 4.5).toFixed(1)}★)`,
      };
    })
    .sort((a, b) => a._score - b._score)
    .slice(0, 4)
    .map(({ _score, ...rest }) => rest);

  return {
    mode: 'heuristic',
    subtotal,
    appliedDiscount,
    effectiveNet,
    freeShippingAbove,
    shippingCharge,
    freeShippingUnlocked,
    amountToFreeShipping,
    bestCoupon,
    nextCoupon,
    warnings,
    recommendations: sortedAddons,
  };
}

/**
 * Score a single order or candidate payload deterministically.
 */
function scoreOrderRiskRecord(order, userHistoryMap) {
  const total = Number(order.total || 0);
  const items = Array.isArray(order.items) ? order.items : [];
  const maxItemQty = items.reduce((m, i) => Math.max(m, Number(i.qty || 1)), 0);
  const totalQty = items.reduce((s, i) => s + Number(i.qty || 1), 0);
  const paymentMethod = order.paymentMethod || 'COD';
  const userId = String(order.user?._id || order.user || '');
  const hist = userHistoryMap.get(userId) || { total: 0, failedOrCancelled: 0 };
  const cancelRatio = hist.total > 0 ? hist.failedOrCancelled / hist.total : 0;

  let riskScore = 8;
  const reasonCodes = [];

  if (total >= 25000) {
    riskScore += 28;
    reasonCodes.push('HIGH_TICKET_AMOUNT');
  } else if (total >= 12000) {
    riskScore += 15;
    reasonCodes.push('ELEVATED_ORDER_VALUE');
  }

  if (maxItemQty >= 4 || totalQty >= 7) {
    riskScore += 24;
    reasonCodes.push('BULK_QUANTITY_SPIKE');
  } else if (maxItemQty >= 3) {
    riskScore += 12;
    reasonCodes.push('MULTI_UNIT_LINE_ITEM');
  }

  if (paymentMethod === 'COD' && total >= 5000) {
    riskScore += 22;
    reasonCodes.push('HIGH_VALUE_COD');
  } else if (paymentMethod === 'COD') {
    riskScore += 8;
    reasonCodes.push('COD_EXPOSURE');
  }

  if (hist.total >= 2 && cancelRatio >= 0.4) {
    riskScore += 30;
    reasonCodes.push('REPEAT_CANCELLATION_HISTORY');
  } else if (hist.failedOrCancelled >= 1) {
    riskScore += 12;
    reasonCodes.push('PRIOR_CANCEL_OR_EXPIRE');
  }

  riskScore = Math.min(100, Math.max(0, Math.round(riskScore)));
  const riskTier = riskScore >= 60 ? 'High' : riskScore >= 32 ? 'Elevated' : 'Low';

  return {
    orderId: order._id || null,
    customerName: order.user?.name || order.shippingAddress?.fullName || 'Guest',
    total,
    paymentMethod,
    status: order.status || 'PREVIEW',
    riskScore,
    riskTier,
    reasonCodes: reasonCodes.length ? reasonCodes : ['NORMAL_BASELINE'],
  };
}

/**
 * 3. AI Order Risk & Cancellation Radar
 */
export async function runOrderRiskAnalysis({ orderId = null, candidate = null, limit = 40 } = {}) {
  const recentOrders = await Order.find()
    .populate('user', 'name email')
    .sort('-createdAt')
    .limit(Math.min(120, Math.max(10, Number(limit) || 40)))
    .lean();

  const userHistoryMap = new Map();
  for (const o of recentOrders) {
    const uid = String(o.user?._id || o.user || '');
    if (!uid) continue;
    const entry = userHistoryMap.get(uid) || { total: 0, failedOrCancelled: 0 };
    entry.total += 1;
    if (['CANCELLED', 'EXPIRED', 'REFUNDED'].includes(o.status)) {
      entry.failedOrCancelled += 1;
    }
    userHistoryMap.set(uid, entry);
  }

  let targetAssessment = null;
  if (orderId && mongoose.isValidObjectId(orderId)) {
    const found =
      recentOrders.find((o) => String(o._id) === String(orderId)) ||
      (await Order.findById(orderId).populate('user', 'name email').lean());
    if (found) {
      targetAssessment = scoreOrderRiskRecord(found, userHistoryMap);
    }
  } else if (candidate && typeof candidate === 'object') {
    targetAssessment = scoreOrderRiskRecord(candidate, userHistoryMap);
  }

  const scoredOrders = recentOrders.map((o) => scoreOrderRiskRecord(o, userHistoryMap));
  const highCount = scoredOrders.filter((o) => o.riskTier === 'High').length;
  const elevatedCount = scoredOrders.filter((o) => o.riskTier === 'Elevated').length;
  const cancelledCount = recentOrders.filter((o) => ['CANCELLED', 'EXPIRED', 'REFUNDED'].includes(o.status)).length;
  const codCount = recentOrders.filter((o) => o.paymentMethod === 'COD').length;

  return {
    mode: 'heuristic',
    generatedAt: new Date().toISOString(),
    target: targetAssessment,
    radar: {
      evaluatedOrders: scoredOrders.length,
      highRiskCount: highCount,
      elevatedRiskCount: elevatedCount,
      lowRiskCount: scoredOrders.length - highCount - elevatedCount,
      cancellationRatePercent: scoredOrders.length ? round2((cancelledCount / scoredOrders.length) * 100) : 0,
      codSharePercent: scoredOrders.length ? round2((codCount / scoredOrders.length) * 100) : 0,
    },
    orders: scoredOrders,
  };
}

/**
 * 4. AI Review Sentiment & Issue Synthesizer
 */
export async function runReviewsSummary({ productId = null } = {}) {
  const cacheKey = `reviews:${productId || 'all'}`;
  const cached = intelCache.get(cacheKey);
  if (cached) return cached;

  const match = {};
  if (productId && mongoose.isValidObjectId(productId)) {
    match.product = new mongoose.Types.ObjectId(productId);
  }

  const reviews = await Review.find(match)
    .populate('product', 'name')
    .sort('-createdAt')
    .limit(300)
    .lean();

  const totalReviews = reviews.length;
  const starCounts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let ratingSum = 0;
  let positive = 0;
  let neutral = 0;
  let negative = 0;

  const praiseKeywords = [
    { key: 'quality', label: 'Build & Material Quality', hits: 0 },
    { key: 'fast', label: 'Fast Delivery & Packaging', hits: 0 },
    { key: 'value', label: 'Value for Money', hits: 0 },
    { key: 'battery', label: 'Battery & Endurance', hits: 0 },
    { key: 'design', label: 'Sleek Design & Finish', hits: 0 },
    { key: 'sound', label: 'Audio / Performance', hits: 0 },
  ];
  const complaintKeywords = [
    { key: 'late', label: 'Delivery Delay', hits: 0 },
    { key: 'damaged', label: 'Packaging / Transit Wear', hits: 0 },
    { key: 'price', label: 'Pricing / Value Gap', hits: 0 },
    { key: 'size', label: 'Sizing / Fit Mismatch', hits: 0 },
    { key: 'battery', label: 'Battery Drain', hits: 0 },
    { key: 'defect', label: 'Hardware / Defect Issue', hits: 0 },
  ];

  for (const r of reviews) {
    const rating = Math.min(5, Math.max(1, Math.round(Number(r.rating || 5))));
    starCounts[rating] += 1;
    ratingSum += rating;
    if (rating >= 4) positive += 1;
    else if (rating === 3) neutral += 1;
    else negative += 1;

    const text = String(r.comment || '').toLowerCase();
    if (text) {
      if (rating >= 4) {
        for (const kw of praiseKeywords) {
          if (text.includes(kw.key) || (kw.key === 'quality' && /great|good|love|solid|awesome/.test(text))) {
            kw.hits += 1;
          }
        }
      } else {
        for (const kw of complaintKeywords) {
          if (text.includes(kw.key) || (kw.key === 'defect' && /broken|issue|bad|poor|stop/.test(text))) {
            kw.hits += 1;
          }
        }
      }
    }
  }

  const averageRating = totalReviews ? round2(ratingSum / totalReviews) : 0;
  const starBreakdown = [5, 4, 3, 2, 1].map((star) => ({
    star,
    label: `${star}★`,
    count: starCounts[star],
    percent: totalReviews ? round2((starCounts[star] / totalReviews) * 100) : 0,
  }));

  const sentimentSplit = {
    positive: { count: positive, percent: totalReviews ? round2((positive / totalReviews) * 100) : 0 },
    neutral: { count: neutral, percent: totalReviews ? round2((neutral / totalReviews) * 100) : 0 },
    negative: { count: negative, percent: totalReviews ? round2((negative / totalReviews) * 100) : 0 },
  };

  let topPraiseThemes = praiseKeywords.filter((k) => k.hits > 0).sort((a, b) => b.hits - a.hits).slice(0, 4);
  if (!topPraiseThemes.length && positive > 0) {
    topPraiseThemes = [{ key: 'overall', label: 'Overall Customer Satisfaction', hits: positive }];
  }
  const topComplaintThemes = complaintKeywords.filter((k) => k.hits > 0).sort((a, b) => b.hits - a.hits).slice(0, 4);

  let mode = 'heuristic';
  let executiveSummary = totalReviews
    ? `${averageRating}★ average across ${totalReviews} reviews (${sentimentSplit.positive.percent}% positive, ${sentimentSplit.negative.percent}% negative).`
    : 'No customer reviews recorded yet for this selection.';

  if (hasConfiguredLlm() && totalReviews > 0) {
    try {
      const sampleComments = reviews
        .filter((r) => r.comment)
        .slice(0, 12)
        .map((r) => `[${r.rating}★] ${r.comment.slice(0, 120)}`);
      if (sampleComments.length > 0) {
        const aiRes = await callStructuredAi(
          'You synthesize e-commerce customer reviews. Return JSON: { "executiveSummary": string } (max 2 sentences).',
          `Average ${averageRating}★ across ${totalReviews} reviews. Samples:\n${sampleComments.join('\n')}`,
          { timeoutMs: 4500 }
        );
        if (aiRes?.executiveSummary && typeof aiRes.executiveSummary === 'string') {
          executiveSummary = aiRes.executiveSummary.slice(0, 320);
          mode = 'ai';
        }
      }
    } catch {
      // Deterministic fallback already populated
    }
  }

  const result = {
    mode,
    productId: productId || null,
    totalReviews,
    averageRating,
    starBreakdown,
    sentimentSplit,
    topPraiseThemes,
    topComplaintThemes,
    executiveSummary,
  };

  intelCache.set(cacheKey, result);
  return result;
}

/**
 * 5. Natural-Language Admin Command Query (read-only)
 */
export async function runAdminCommandQuery({ prompt = '' } = {}) {
  const cleanPrompt = String(prompt || '').trim();
  const lower = cleanPrompt.toLowerCase();

  let mode = 'heuristic';
  let intent = 'catalog_lookup';
  let resource = 'Product';
  const filtersApplied = {};

  // Try LLM intent extraction if configured, then sanitize strictly
  if (hasConfiguredLlm()) {
    try {
      const aiPlan = await callStructuredAi(
        'Translate an admin store query into a safe read-only filter plan. Return JSON: { "resource": "Product"|"Order"|"Coupon"|"User", "intent": string, "maxPrice": number|null, "minPrice": number|null, "maxStock": number|null, "status": string|null, "onlyDiscounted": boolean, "activeOnly": boolean, "thisMonth": boolean }',
        `Admin prompt: ${JSON.stringify(cleanPrompt)}`,
        { timeoutMs: 4500 }
      );
      if (aiPlan && ['Product', 'Order', 'Coupon', 'User'].includes(aiPlan.resource)) {
        resource = aiPlan.resource;
        if (aiPlan.intent) intent = String(aiPlan.intent).slice(0, 60);
        if (Number.isFinite(Number(aiPlan.maxPrice)) && Number(aiPlan.maxPrice) > 0) filtersApplied.maxPrice = Number(aiPlan.maxPrice);
        if (Number.isFinite(Number(aiPlan.minPrice)) && Number(aiPlan.minPrice) >= 0) filtersApplied.minPrice = Number(aiPlan.minPrice);
        if (Number.isFinite(Number(aiPlan.maxStock)) && Number(aiPlan.maxStock) >= 0) filtersApplied.maxStock = Number(aiPlan.maxStock);
        if (aiPlan.status) filtersApplied.status = String(aiPlan.status).toUpperCase();
        if (aiPlan.onlyDiscounted) filtersApplied.onlyDiscounted = true;
        if (aiPlan.activeOnly) filtersApplied.activeOnly = true;
        if (aiPlan.thisMonth) filtersApplied.thisMonth = true;
        mode = 'ai';
      }
    } catch {
      // Fall back to deterministic parser below
    }
  }

  // Deterministic parser (always runs when heuristic or to fill missing fields)
  if (mode === 'heuristic') {
    if (/coupon|promo|discount code|voucher/.test(lower)) {
      resource = 'Coupon';
      intent = 'coupon_lookup';
      if (/active|live|valid/.test(lower)) filtersApplied.activeOnly = true;
    } else if (/order|cancelled|canceled|delivered|pending|shipped|refund/.test(lower)) {
      resource = 'Order';
      intent = 'order_lookup';
      if (/cancel/.test(lower)) filtersApplied.status = 'CANCELLED';
      else if (/pending/.test(lower)) filtersApplied.status = 'PENDING_PAYMENT';
      else if (/deliver/.test(lower)) filtersApplied.status = 'DELIVERED';
      else if (/ship/.test(lower)) filtersApplied.status = 'SHIPPED';
      else if (/refund/.test(lower)) filtersApplied.status = 'REFUNDED';
      if (/month|30 day|recent/.test(lower)) filtersApplied.thisMonth = true;
    } else if (/user|customer|blocked|unverified/.test(lower)) {
      resource = 'User';
      intent = 'user_lookup';
      if (/block/.test(lower)) filtersApplied.isBlocked = true;
      if (/unverified/.test(lower)) filtersApplied.isVerified = false;
    } else {
      resource = 'Product';
      intent = 'product_lookup';
      if (/low stock|out of stock|stock/.test(lower)) filtersApplied.maxStock = 5;
      if (/discount|deal|highest discount|sale/.test(lower)) filtersApplied.onlyDiscounted = true;
      const underMatch = lower.match(/(?:under|below|less than|<=)\s*₹?\s*(\d+(?:\.\d+)?)/);
      if (underMatch) filtersApplied.maxPrice = Number(underMatch[1]);
      const aboveMatch = lower.match(/(?:above|over|more than|>=)\s*₹?\s*(\d+(?:\.\d+)?)/);
      if (aboveMatch) filtersApplied.minPrice = Number(aboveMatch[1]);
    }
  }

  let records = [];
  let summary = '';

  if (resource === 'Product') {
    const q = {};
    if (filtersApplied.maxStock !== undefined) q.stock = { $lte: filtersApplied.maxStock };
    if (filtersApplied.maxPrice !== undefined || filtersApplied.minPrice !== undefined) {
      q.finalPrice = {};
      if (filtersApplied.minPrice !== undefined) q.finalPrice.$gte = filtersApplied.minPrice;
      if (filtersApplied.maxPrice !== undefined) q.finalPrice.$lte = filtersApplied.maxPrice;
    }
    if (filtersApplied.onlyDiscounted) q.discountPrice = { $gt: 0 };

    const prods = await Product.find(q)
      .populate('category', 'name')
      .select('name price discountPrice finalPrice stock reservedStock sold ratingAvg category active')
      .sort(filtersApplied.onlyDiscounted ? '-discountPrice' : 'stock')
      .limit(25)
      .lean();

    records = prods.map((p) => ({
      _id: p._id,
      name: p.name,
      category: p.category?.name || 'General',
      price: p.price,
      finalPrice: p.finalPrice,
      discountPercent: p.price > 0 && p.finalPrice < p.price ? Math.round(((p.price - p.finalPrice) / p.price) * 100) : 0,
      stock: p.stock,
      sold: p.sold,
    }));
    if (filtersApplied.onlyDiscounted) {
      records.sort((a, b) => b.discountPercent - a.discountPercent);
    }
    summary = `Found ${records.length} product(s) matching your command query.`;
  } else if (resource === 'Order') {
    const q = {};
    if (filtersApplied.status) q.status = filtersApplied.status;
    if (filtersApplied.thisMonth) {
      const monthStart = new Date();
      monthStart.setDate(1);
      monthStart.setHours(0, 0, 0, 0);
      q.createdAt = { $gte: monthStart };
    }
    const orders = await Order.find(q)
      .populate('user', 'name email')
      .select('user total status paymentMethod paymentStatus createdAt')
      .sort('-createdAt')
      .limit(25)
      .lean();

    records = orders.map((o) => ({
      _id: o._id,
      customer: o.user?.name || 'Guest',
      email: o.user?.email || '',
      total: o.total,
      status: o.status,
      paymentMethod: o.paymentMethod,
      createdAt: o.createdAt,
    }));
    summary = `Found ${records.length} order(s) matching ${filtersApplied.status || 'all statuses'}.`;
  } else if (resource === 'Coupon') {
    const q = {};
    if (filtersApplied.activeOnly) {
      q.active = true;
      q.expiresAt = { $gte: new Date() };
    }
    const coupons = await Coupon.find(q).sort('-createdAt').limit(25).lean();
    records = coupons.map((c) => ({
      _id: c._id,
      code: c.code,
      percent: c.percent,
      minOrder: c.minOrder,
      used: c.used,
      usageLimit: c.usageLimit,
      active: c.active,
      expiresAt: c.expiresAt,
    }));
    summary = `Found ${records.length} coupon(s)${filtersApplied.activeOnly ? ' currently active' : ''}.`;
  } else if (resource === 'User') {
    const q = { role: 'user' };
    if (filtersApplied.isBlocked !== undefined) q.isBlocked = filtersApplied.isBlocked;
    if (filtersApplied.isVerified !== undefined) q.isVerified = filtersApplied.isVerified;
    const users = await User.find(q).select('name email phone isVerified isBlocked createdAt').sort('-createdAt').limit(25).lean();
    records = users;
    summary = `Found ${records.length} customer account(s).`;
  }

  return {
    mode,
    intent,
    resource,
    filtersApplied,
    summary,
    count: records.length,
    records,
  };
}
