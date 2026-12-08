import { Product, Category } from '../../models/index.js';
import { escapeRegex } from '../../utils/index.js';
import { extractSearchIntent } from './aiService.js';

const CARD_FIELDS = 'name slug description specifications tags price discountPrice finalPrice images stock reservedStock ratingAvg ratingCount featured sold category createdAt';
const INTENT_CACHE_TTL_MS = 10 * 60 * 1000;
const INTENT_CACHE_MAX = 200;
const CATEGORY_CACHE_TTL_MS = 5 * 60 * 1000;

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'for', 'with', 'without', 'under', 'below', 'less', 'than',
  'above', 'over', 'more', 'between', 'and', 'or', 'in', 'on', 'of', 'to', 'best',
  'good', 'cheap', 'budget', 'affordable', 'find', 'show', 'me', 'looking', 'want',
  'need', 'buy', 'rs', 'inr', 'rupees',
]);

const KNOWN_PURPOSES = [
  'study', 'studying', 'gaming', 'running', 'workout', 'fitness', 'office',
  'work', 'travel', 'coding', 'programming', 'beginner', 'beginners', 'professional',
  'home', 'kitchen', 'outdoor', 'music', 'calling', 'online classes',
];

const KNOWN_SPECS = [
  'wireless', 'bluetooth', 'mechanical', 'waterproof', 'portable', 'usb',
  'rechargeable', 'led', 'rgb', 'noise cancelling', 'fast charging', 'ergonomic',
  'stainless steel', 'cotton', 'leather', 'foldable', 'adjustable',
];

const intentCache = new Map();
let categoryCache = { data: null, expiresAt: 0 };

function cleanStr(val, maxLen = 60) {
  if (typeof val !== 'string') return null;
  const cleaned = val.replace(/[$}{\x00-\x1f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLen);
  return cleaned || null;
}

function cleanNum(val) {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n);
}

function cleanList(arr, maxItems = 8) {
  if (!Array.isArray(arr)) return [];
  const seen = new Set();
  const out = [];
  for (const item of arr) {
    const s = cleanStr(item, 40);
    if (!s) continue;
    const key = s.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(s);
    if (out.length >= maxItems) break;
  }
  return out;
}

async function getCategories() {
  if (categoryCache.data && Date.now() < categoryCache.expiresAt) return categoryCache.data;
  const cats = await Category.find().select('name slug').lean();
  categoryCache = { data: cats, expiresAt: Date.now() + CATEGORY_CACHE_TTL_MS };
  return cats;
}

function matchCategory(rawCategory, categories) {
  if (!rawCategory) return null;
  const needle = rawCategory.toLowerCase().trim();
  return (
    categories.find((c) => c.name.toLowerCase() === needle || c.slug.toLowerCase() === needle) ||
    categories.find((c) => c.name.toLowerCase().includes(needle) || needle.includes(c.name.toLowerCase())) ||
    null
  );
}

function parseShorthandPrice(numStr, suffix) {
  const n = Number(String(numStr).replace(/,/g, ''));
  if (!Number.isFinite(n) || n <= 0) return null;
  return suffix && suffix.toLowerCase() === 'k' ? Math.round(n * 1000) : Math.round(n);
}

/**
 * Deterministic fallback parser used when no LLM API key is configured.
 */
export function parseFallbackIntent(query, categories = []) {
  const lower = String(query || '').toLowerCase();
  let minPrice = null;
  let maxPrice = null;

  const betweenMatch = lower.match(/between\s*[₹rs.\s]*(\d+(?:,\d+)*(?:\.\d+)?)\s*(k)?\s*(?:and|to|-)\s*[₹rs.\s]*(\d+(?:,\d+)*(?:\.\d+)?)\s*(k)?/i);
  if (betweenMatch) {
    minPrice = parseShorthandPrice(betweenMatch[1], betweenMatch[2]);
    maxPrice = parseShorthandPrice(betweenMatch[3], betweenMatch[4]);
  } else {
    const maxMatch = lower.match(/(?:under|below|less than|upto|up to|max|budget)\s*[₹rs.\s]*(\d+(?:,\d+)*(?:\.\d+)?)\s*(k)?/i);
    if (maxMatch) maxPrice = parseShorthandPrice(maxMatch[1], maxMatch[2]);

    const minMatch = lower.match(/(?:above|over|more than|min|starting)\s*[₹rs.\s]*(\d+(?:,\d+)*(?:\.\d+)?)\s*(k)?/i);
    if (minMatch) minPrice = parseShorthandPrice(minMatch[1], minMatch[2]);
  }

  let matchedCategory = null;
  for (const cat of categories) {
    const cname = cat.name.toLowerCase();
    const cslug = cat.slug.toLowerCase();
    if (lower.includes(cname) || lower.includes(cslug)) {
      matchedCategory = cat.name;
      break;
    }
  }

  const specifications = KNOWN_SPECS.filter((s) => lower.includes(s));
  const purpose = KNOWN_PURPOSES.find((p) => lower.includes(p)) || null;

  const stripped = lower
    .replace(/between\s*[₹rs.\s]*\d+(?:,\d+)*(?:\.\d+)?\s*k?\s*(?:and|to|-)\s*[₹rs.\s]*\d+(?:,\d+)*(?:\.\d+)?\s*k?/gi, ' ')
    .replace(/(?:under|below|less than|upto|up to|max|above|over|more than|min|starting)\s*[₹rs.\s]*\d+(?:,\d+)*(?:\.\d+)?\s*k?/gi, ' ')
    .replace(/[₹,]/g, ' ');

  const keywords = [];
  for (const token of stripped.split(/\s+/)) {
    const clean = token.replace(/[^a-z0-9-]/gi, '').trim();
    if (clean.length < 2 || STOP_WORDS.has(clean) || /^\d+$/.test(clean)) continue;
    keywords.push(clean);
  }

  return {
    category: matchedCategory,
    minPrice,
    maxPrice,
    brand: null,
    purpose,
    specifications,
    keywords,
  };
}

/**
 * Validate and normalize raw AI intent output against approved fields and store categories.
 */
export function sanitizeIntent(raw, categories) {
  const rawCategory = cleanStr(raw?.category, 50);
  const matchedCat = matchCategory(rawCategory, categories);

  let minPrice = cleanNum(raw?.minPrice);
  let maxPrice = cleanNum(raw?.maxPrice);
  if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) {
    [minPrice, maxPrice] = [maxPrice, minPrice];
  }
  if (maxPrice === 0) maxPrice = null;

  const brand = cleanStr(raw?.brand, 40);
  const purpose = cleanStr(raw?.purpose, 50);
  const specifications = cleanList(raw?.specifications, 8);
  const keywords = cleanList(raw?.keywords, 10);

  if (rawCategory && !matchedCat && !keywords.some((k) => k.toLowerCase() === rawCategory.toLowerCase())) {
    keywords.unshift(rawCategory);
  }

  return {
    category: matchedCat ? matchedCat.name : null,
    categoryId: matchedCat ? matchedCat._id : null,
    minPrice,
    maxPrice,
    brand,
    purpose,
    specifications,
    keywords,
  };
}

function expandSearchTokens(terms) {
  const tokens = new Set();
  for (const term of terms) {
    const t = String(term || '').trim();
    if (!t) continue;
    tokens.add(t);
    for (const part of t.split(/\s+/)) {
      const p = part.trim();
      if (p.length >= 2 && !STOP_WORDS.has(p.toLowerCase())) {
        tokens.add(p);
      }
    }
  }
  return [...tokens];
}

function buildTextOrConditions(terms) {
  const expanded = expandSearchTokens(terms);
  const conditions = [];
  for (const term of expanded) {
    const rx = { $regex: escapeRegex(term), $options: 'i' };
    conditions.push(
      { name: rx },
      { description: rx },
      { tags: rx },
      { 'specifications.value': rx },
      { 'specifications.key': rx }
    );
  }
  return conditions;
}

function scoreProduct(product, intent) {
  const name = (product.name || '').toLowerCase();
  const desc = (product.description || '').toLowerCase();
  const catName = (product.category?.name || '').toLowerCase();
  const tags = Array.isArray(product.tags) ? product.tags.join(' ').toLowerCase() : '';
  const specs = (product.specifications || [])
    .map((s) => `${s.key || ''} ${s.value || ''}`.toLowerCase())
    .join(' ');

  let score = 0;

  if (intent.category && catName === intent.category.toLowerCase()) {
    score += 3;
  }

  if (intent.brand) {
    const b = intent.brand.toLowerCase();
    if (name.includes(b)) score += 6;
    else if (specs.includes(b) || desc.includes(b) || tags.includes(b)) score += 4;
  }

  for (const kw of intent.keywords) {
    const k = kw.toLowerCase();
    if (name.includes(k)) score += 4.5;
    else if (tags.includes(k)) score += 3;
    else if (specs.includes(k)) score += 2.5;
    else if (desc.includes(k)) score += 2;
    else if (catName.includes(k)) score += 1.5;
  }

  for (const sp of intent.specifications) {
    const s = sp.toLowerCase();
    if (specs.includes(s)) score += 3.5;
    else if (name.includes(s)) score += 3;
    else if (tags.includes(s) || desc.includes(s)) score += 1.5;
  }

  if (intent.purpose) {
    const p = intent.purpose.toLowerCase();
    if (name.includes(p) || desc.includes(p) || specs.includes(p) || tags.includes(p)) {
      score += 2.5;
    }
  }

  if (product.featured) score += 0.5;
  score += Math.min(1.25, (product.ratingAvg || 0) * 0.25);
  score += Math.min(0.75, (product.sold || 0) * 0.015);
  return score;
}

async function queryProducts(intent) {
  const baseFilter = {
    active: true,
    $expr: {
      $gt: [{ $subtract: ['$stock', { $ifNull: ['$reservedStock', 0] }] }, 0],
    },
  };

  const andClauses = [];

  if (intent.minPrice !== null || intent.maxPrice !== null) {
    const priceCond = {};
    if (intent.minPrice !== null) priceCond.$gte = intent.minPrice;
    if (intent.maxPrice !== null) priceCond.$lte = intent.maxPrice;
    andClauses.push({
      $or: [
        { finalPrice: priceCond },
        { finalPrice: { $exists: false }, price: priceCond },
      ],
    });
  }

  const terms = [...new Set([intent.brand, ...intent.keywords, ...intent.specifications, intent.purpose].filter(Boolean))];

  if (intent.brand) {
    const brandRx = { $regex: escapeRegex(intent.brand), $options: 'i' };
    andClauses.push({
      $or: [{ name: brandRx }, { description: brandRx }, { tags: brandRx }, { 'specifications.value': brandRx }],
    });
  }
  if (terms.length > 0) {
    andClauses.push({ $or: buildTextOrConditions(terms) });
  }

  const buildFilter = (withCategory) => {
    const f = { ...baseFilter };
    if (withCategory && intent.categoryId) f.category = intent.categoryId;
    if (andClauses.length > 0) f.$and = andClauses;
    return f;
  };

  let docs = await Product.find(buildFilter(true))
    .select(CARD_FIELDS)
    .populate('category', 'name slug')
    .limit(60)
    .lean();

  if (docs.length === 0 && intent.categoryId && terms.length > 0) {
    docs = await Product.find(buildFilter(false))
      .select(CARD_FIELDS)
      .populate('category', 'name slug')
      .limit(60)
      .lean();
  }

  return docs
    .map((p) => ({ product: p, score: scoreProduct(p, intent) }))
    .sort((a, b) => b.score - a.score)
    .map(({ product: { description, specifications, tags, ...card } }) => {
      const nameLower = (card.name || '').toLowerCase();
      const specsText = (specifications || []).map((s) => `${s.key || ''} ${s.value || ''}`.toLowerCase()).join(' ');
      const descLower = (description || '').toLowerCase();

      let matchTag = null;
      if (intent.purpose && (nameLower.includes(intent.purpose.toLowerCase()) || descLower.includes(intent.purpose.toLowerCase()) || specsText.includes(intent.purpose.toLowerCase()))) {
        matchTag = `Matches '${intent.purpose}' purpose`;
      } else if (intent.brand && (nameLower.includes(intent.brand.toLowerCase()) || specsText.includes(intent.brand.toLowerCase()))) {
        matchTag = `Brand: ${intent.brand}`;
      } else if (intent.specifications?.length) {
        const matchedSpec = intent.specifications.find((sp) => specsText.includes(sp.toLowerCase()) || nameLower.includes(sp.toLowerCase()));
        if (matchedSpec) matchTag = `Has ${matchedSpec}`;
      }
      if (!matchTag && intent.keywords?.length) {
        const matchedKw = intent.keywords.find((kw) => nameLower.includes(kw.toLowerCase()) || descLower.includes(kw.toLowerCase()));
        if (matchedKw) matchTag = `Matches '${matchedKw}'`;
      }
      if (!matchTag && intent.maxPrice != null) {
        matchTag = `Under ₹${intent.maxPrice}`;
      }

      return matchTag ? { ...card, matchTag } : card;
    });
}

function getCachedIntent(cacheKey) {
  const entry = intentCache.get(cacheKey);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    intentCache.delete(cacheKey);
    return null;
  }
  return entry.intent;
}

function setCachedIntent(cacheKey, intent) {
  if (intentCache.size >= INTENT_CACHE_MAX) {
    const oldestKey = intentCache.keys().next().value;
    intentCache.delete(oldestKey);
  }
  intentCache.set(cacheKey, { intent, expiresAt: Date.now() + INTENT_CACHE_TTL_MS });
}

/**
 * Run AI intent extraction (with caching and local fallback), sanitize filters, and query MongoDB for matching products.
 */
export async function runIntentSearch(rawQuery, { page = 1, limit = 12 } = {}, extractor = extractSearchIntent) {
  const query = String(rawQuery || '').trim().replace(/\s+/g, ' ');
  const categories = await getCategories();
  const cacheKey = query.toLowerCase();

  let intent = getCachedIntent(cacheKey);
  const cached = Boolean(intent);

  if (!intent) {
    let rawIntent;
    try {
      rawIntent = await extractor(query, categories);
    } catch (err) {
      if ([429, 502, 503, 504].includes(err?.status)) {
        rawIntent = parseFallbackIntent(query, categories);
      } else {
        throw err;
      }
    }
    intent = sanitizeIntent(rawIntent, categories);
    setCachedIntent(cacheKey, intent);
  }

  const ranked = await queryProducts(intent);
  const lim = Math.min(48, Math.max(1, Number(limit) || 12));
  const pg = Math.max(1, Number(page) || 1);
  const total = ranked.length;
  const pages = Math.ceil(total / lim);
  const products = ranked.slice((pg - 1) * lim, pg * lim);

  const { categoryId, ...publicIntent } = intent;
  return { products, total, page: pg, pages, intent: publicIntent, cached };
}
