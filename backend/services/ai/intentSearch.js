import { Product, Category } from '../../models/index.js';
import { escapeRegex } from '../../utils/index.js';
import { extractSearchIntent } from './aiService.js';

const CARD_FIELDS = 'name slug description specifications price discountPrice finalPrice images stock ratingAvg ratingCount featured sold category createdAt';
const INTENT_CACHE_TTL_MS = 10 * 60 * 1000;
const INTENT_CACHE_MAX = 200;
const CATEGORY_CACHE_TTL_MS = 5 * 60 * 1000;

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

  // If the AI suggested a specific product type (e.g. "headphones") that isn't a top-level Category,
  // keep it as a keyword so MongoDB still matches product names and descriptions.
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

function buildTextOrConditions(terms) {
  const conditions = [];
  for (const term of terms) {
    const rx = { $regex: escapeRegex(term), $options: 'i' };
    conditions.push({ name: rx }, { description: rx }, { 'specifications.value': rx }, { 'specifications.key': rx });
  }
  return conditions;
}

function scoreProduct(product, intent) {
  const name = (product.name || '').toLowerCase();
  const desc = (product.description || '').toLowerCase();
  const specs = (product.specifications || []).map((s) => `${s.key || ''} ${s.value || ''}`.toLowerCase()).join(' ');

  let score = 0;
  if (intent.brand) {
    const b = intent.brand.toLowerCase();
    if (name.includes(b)) score += 6;
    else if (specs.includes(b) || desc.includes(b)) score += 4;
  }
  for (const kw of intent.keywords) {
    const k = kw.toLowerCase();
    if (name.includes(k)) score += 4;
    else if (specs.includes(k)) score += 2.5;
    else if (desc.includes(k)) score += 2;
  }
  for (const sp of intent.specifications) {
    const s = sp.toLowerCase();
    if (specs.includes(s)) score += 3.5;
    else if (name.includes(s)) score += 3;
    else if (desc.includes(s)) score += 1.5;
  }
  if (intent.purpose) {
    const p = intent.purpose.toLowerCase();
    if (name.includes(p) || desc.includes(p) || specs.includes(p)) score += 2.5;
  }
  score += Math.min(1, (product.ratingAvg || 0) * 0.2);
  score += Math.min(0.5, (product.sold || 0) * 0.01);
  return score;
}

async function queryProducts(intent) {
  const baseFilter = { active: true, stock: { $gt: 0 } };
  if (intent.minPrice !== null || intent.maxPrice !== null) {
    baseFilter.finalPrice = {};
    if (intent.minPrice !== null) baseFilter.finalPrice.$gte = intent.minPrice;
    if (intent.maxPrice !== null) baseFilter.finalPrice.$lte = intent.maxPrice;
  }

  const terms = [...new Set([intent.brand, ...intent.keywords, ...intent.specifications, intent.purpose].filter(Boolean))];
  const andClauses = [];

  if (intent.brand) {
    const brandRx = { $regex: escapeRegex(intent.brand), $options: 'i' };
    andClauses.push({ $or: [{ name: brandRx }, { description: brandRx }, { 'specifications.value': brandRx }] });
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

  // If category filter was too restrictive (e.g. product filed under a different category), retry with text + price only.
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
    .map(({ product: { description, specifications, ...card } }) => card);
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
 * Run AI intent extraction (with caching), sanitize filters, and query MongoDB for matching products.
 */
export async function runIntentSearch(rawQuery, { page = 1, limit = 12 } = {}, extractor = extractSearchIntent) {
  const query = String(rawQuery || '').trim().replace(/\s+/g, ' ');
  const categories = await getCategories();
  const cacheKey = query.toLowerCase();

  let intent = getCachedIntent(cacheKey);
  let cached = Boolean(intent);

  if (!intent) {
    const rawIntent = await extractor(query, categories);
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
