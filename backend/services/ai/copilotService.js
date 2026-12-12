import mongoose from 'mongoose';
import { Product, Category } from '../../models/index.js';
import { escapeRegex, fail } from '../../utils/index.js';
import { callStructuredAi, callVisionAi, getActiveAiInfo } from './aiService.js';
import { runIntentSearch, parseFallbackIntent } from './intentSearch.js';
import { getPersonalizedRecommendations } from './recommendations.js';

const CARD_FIELDS = 'name slug price discountPrice finalPrice images stock reservedStock active ratingAvg ratingCount featured sold category createdAt';
const FULL_FIELDS = `${CARD_FIELDS} description specifications`;

const ALLOWED_ACTIONS = new Set([
  'search_products',
  'compare_products',
  'bundle_builder',
  'get_recommendations',
  'add_to_cart',
  'general_reply',
]);

const IN_STOCK_FILTER = {
  active: true,
  $expr: {
    $gt: [{ $subtract: ['$stock', { $ifNull: ['$reservedStock', 0] }] }, 0],
  },
};

const COMPLEMENTARY_MAP = [
  { match: /laptop|macbook|ultrabook|computer|pc/i, terms: ['keyboard', 'headphones', 'earbuds', 'backpack', 'lamp', 'speaker', 'notebook'] },
  { match: /phone|mobile|smartphone|iphone|samsung|android/i, terms: ['earbuds', 'earphones', 'headphones', 'speaker', 'watch', 'backpack'] },
  { match: /gaming|gamer/i, terms: ['laptop', 'keyboard', 'headphones', 'earbuds', 'speaker'] },
  { match: /college|student|study|school|workstation|office|programming|coding/i, terms: ['laptop', 'keyboard', 'headphones', 'earbuds', 'backpack', 'lamp', 'notebook', 'pen', 'clean code', 'deep work'] },
  { match: /fitness|workout|gym|sports|running|yoga/i, terms: ['yoga mat', 'dumbbell', 'watch', 'sneakers', 'trainers', 'earbuds', 'football', 'cricket', 'tennis', 'basketball'] },
  { match: /kitchen|cooking|cookware|appliance/i, terms: ['cookware', 'kettle', 'blender', 'microwave', 'pot'] },
];

const GENERIC_MODIFIERS = new Set([
  'electric', 'stainless', 'steel', 'smart', 'portable', 'compact', 'modern',
  'ergonomic', 'good', 'best', 'affordable', 'budget', 'study', 'office', 'desk',
  'setup', 'gaming', 'work', 'workspace', 'home', 'accessory', 'accessories', 'set',
]);

const getAvail = (p) => Math.max(0, Number(p?.stock || 0) - Number(p?.reservedStock || 0));

const extractBrand = (p) => {
  if (!p) return null;
  if (p.brand) return String(p.brand).trim();
  const spec = (p.specifications || []).find((s) => /^brand$/i.test(s?.key || ''));
  return spec?.value ? String(spec.value).trim() : null;
};

const toCard = (p) => {
  if (!p) return null;
  const { description, specifications, ...card } = p;
  return card;
};

const cleanStr = (val, maxLen = 120) => {
  if (typeof val !== 'string') return '';
  return val.replace(/[$}{\x00-\x1f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLen);
};

const cleanNum = (val) => {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(val);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
};

function parseBudgetFromText(text) {
  const lower = String(text || '').toLowerCase();
  const m = lower.match(/(?:under|below|within|upto|up to|max|budget(?:\s+of)?|around|for)\s*[₹rs.\s]*(\d+(?:,\d+)*(?:\.\d+)?)\s*(k)?/i)
    || lower.match(/[₹]\s*(\d+(?:,\d+)*(?:\.\d+)?)\s*(k)?/i);
  if (!m) return null;
  const n = Number(String(m[1]).replace(/,/g, ''));
  if (!Number.isFinite(n) || n <= 0) return null;
  return m[2] ? Math.round(n * 1000) : Math.round(n);
}

async function getCatalogSnapshot(contextProductIds = [], userMessage = '') {
  const [categories, allProducts] = await Promise.all([
    Category.find().select('name slug').lean(),
    Product.find(IN_STOCK_FILTER)
      .select(FULL_FIELDS)
      .populate('category', 'name slug')
      .sort({ featured: -1, sold: -1, ratingAvg: -1 })
      .limit(80)
      .lean(),
  ]);

  const contextSet = new Set((contextProductIds || []).map(String));
  const terms = cleanStr(userMessage, 150)
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length >= 3);

  const scored = allProducts.map((p) => {
    let s = contextSet.has(String(p._id)) ? 10 : 0;
    const hay = `${p.name} ${p.category?.name || ''} ${p.description || ''}`.toLowerCase();
    for (const t of terms) {
      if (hay.includes(t)) s += 2;
    }
    if (p.featured) s += 0.5;
    return { p, s };
  });

  scored.sort((a, b) => b.s - a.s);
  const compactCatalog = scored.slice(0, 45).map(({ p }) => {
    const specs = (p.specifications || []).slice(0, 4).map((sp) => `${sp.key}:${sp.value}`).join('; ');
    return `${p._id} | ${p.name} | ${p.category?.name || 'General'} | ₹${p.finalPrice} | ★${p.ratingAvg || 0} | stock:${getAvail(p)}${specs ? ` | ${specs}` : ''}`;
  });

  return { categories, allProducts, compactCatalog };
}

function buildSystemPrompt(categories, compactCatalog) {
  const catNames = categories.map((c) => c.name).join(', ');
  return [
    'You are Shop-Mate AI, an agentic e-commerce shopping copilot for an Indian online store (currency INR / ₹).',
    'Decide ONE controlled action based on the user message, conversation history, and actual catalog.',
    'NEVER invent products, prices, ratings, or specifications not present in the catalog.',
    `Store categories: ${catNames}.`,
    'Catalog (id | name | category | price | rating | stock | specs):',
    ...compactCatalog,
    '',
    'Return ONLY valid JSON matching this schema:',
    '{',
    '  "action": "search_products" | "compare_products" | "bundle_builder" | "get_recommendations" | "add_to_cart" | "general_reply",',
    '  "reply": string, // Helpful, concise explanation (1-3 sentences)',
    '  "args": {',
    '    "query": string | null, // For search_products: clean natural language search query including any implied budget/category from history',
    '    "minPrice": number | null,',
    '    "maxPrice": number | null,',
    '    "category": string | null,',
    '    "productIds": string[], // Exact MongoDB _id strings from catalog or context when user refers to specific/previous products',
    '    "productNames": string[], // Optional product names if IDs unclear',
    '    "anchorQuery": string | null, // For bundle_builder: e.g. "laptop" if user bought a laptop',
    '    "excludeAnchor": boolean, // true when user already bought the anchor item and wants accessories only',
    '    "requestedItems": string[], // For bundle_builder: explicit item types/categories requested (e.g. ["keyboard", "mouse", "headphones"])',
    '    "goal": string | null, // e.g. "college setup", "gaming setup", "workstation"',
    '    "budget": number | null, // Max total budget in INR for bundle_builder',
    '    "qty": number // For add_to_cart (integer 1-10, default 1)',
    '  }',
    '}',
    '',
    'Action selection guidelines:',
    '- "compare_products": when user asks to compare products ("compare these two", "compare X and Y", or "compare two products for me"). Include exact productIds from context/catalog, or leave productIds empty to auto-pick two comparable products.',
    '- "bundle_builder": when user asks for a setup/combo/bundle within a budget ("build a college setup under ₹15,000", "gaming setup", "keyboard, mouse, and headphones under ₹5,000") OR accessories for an item they bought ("I bought a laptop, what else should I buy?"). Populate args.requestedItems with the specific item types requested; select at most ONE best-matching product per requested slot strictly within args.budget, and omit a slot rather than substituting an unrelated category if no matching product exists.',
    '- "get_recommendations": when user asks for general personalized/best-value recommendations with no specific keyword filter.',
    '- "add_to_cart": ALWAYS choose this when the user asks to add or put a product into their cart ("add the keyboard to cart", "add the first one to my cart"), passing exact productIds from context/catalog so the UI shows the confirmation card.',
    '- "search_products": when user searches for products, asks for suggestions in a category/budget, or refines a previous search ("show me something cheaper", "under ₹2000"). Carry forward the product type/topic from conversation history into args.query!',
    '- "general_reply": greetings or questions where a brief clarification is needed (e.g. asking budget).',
  ].join('\n');
}

function buildUserPrompt(message, history, contextProducts, visualContext = null) {
  const recentHistory = (history || [])
    .slice(-6)
    .map((h) => `${h.role === 'assistant' ? 'Assistant' : 'User'}: ${cleanStr(h.content, 240)}`)
    .join('\n');

  const ctxSummary = contextProducts.length
    ? `Recently shown products in chat: ${contextProducts.map((p) => `${p._id} (${p.name}, ₹${p.finalPrice})`).join('; ')}`
    : 'No products shown yet in this chat.';

  const visualSummary = visualContext
    ? [
        `Previously analyzed user setup photo (${visualContext.setupType}):`,
        visualContext.detectedObjects?.length ? `- Visible objects: ${visualContext.detectedObjects.join(', ')}` : null,
        visualContext.observations?.length ? `- Observations: ${visualContext.observations.join('; ')}` : null,
        visualContext.suggestions?.length
          ? `- Improvement suggestions: ${visualContext.suggestions.map((s) => `${s.category} (${s.reason})`).join('; ')}`
          : null,
      ].filter(Boolean).join('\n')
    : null;

  return [
    recentHistory ? `Conversation history:\n${recentHistory}` : 'Conversation history: (start of conversation)',
    visualSummary,
    ctxSummary,
    `Current user message: ${JSON.stringify(message)}`,
  ].filter(Boolean).join('\n\n');
}

/**
 * Deterministic fallback planner when the LLM provider is unavailable, times out, or fails.
 */
function fallbackPlan(message, history, contextProducts, visualContext = null) {
  const lower = message.toLowerCase();
  const budget = parseBudgetFromText(message);

  // Follow-up add to cart
  if (/\b(add|put)\b.*\b(cart|bag)\b/i.test(lower)) {
    return {
      action: 'add_to_cart',
      reply: 'Please review the product details below and confirm if you would like me to add it to your cart.',
      args: { productIds: contextProducts[0]?._id ? [String(contextProducts[0]._id)] : [], productNames: [message], qty: 1 },
    };
  }

  // Compare
  if (/\b(compare|comparison|vs|versus|difference between)\b/i.test(lower)) {
    return {
      action: 'compare_products',
      reply: 'Here is a side-by-side comparison using the actual product specifications and ratings in our store.',
      args: { productIds: contextProducts.slice(0, 2).map((p) => String(p._id)), productNames: [] },
    };
  }

  // Follow-up on visual setup analysis (missing items or budget constraint on setup)
  if (visualContext && (budget || /\b(missing|setup|improve|upgrade|entire|everything|keep)\b/i.test(lower))) {
    const sugTerms = (visualContext.suggestions || []).map((s) => s.category).join(' ');
    return {
      action: 'bundle_builder',
      reply: budget
        ? `Recalculated recommendations from your ${visualContext.setupType} analysis within ₹${budget.toLocaleString('en-IN')}.`
        : `Based on your ${visualContext.setupType}, here are in-stock items addressing what is missing or could be improved.`,
      args: { anchorQuery: sugTerms || visualContext.setupType, excludeAnchor: false, goal: `${visualContext.setupType} ${sugTerms}`, budget },
    };
  }

  // Bundle / Complete setup / Accessories
  if (/\b(bundle|setup|combo|bought a|accessories|what else|pair with|station|kit)\b/i.test(lower)) {
    const excludeAnchor = /\b(bought|have|new|my|accessories for|what else)\b/i.test(lower);
    return {
      action: 'bundle_builder',
      reply: budget
        ? `Here is a curated combination built around your ₹${budget.toLocaleString('en-IN')} budget using in-stock products.`
        : 'Here are complementary in-stock products from our catalog that pair well together.',
      args: { anchorQuery: message, excludeAnchor, goal: message, budget },
    };
  }

  // Personalized / best value recommendations
  if (/\b(recommend|best value|value for money|trending|popular)\b/i.test(lower) && !budget && !/\b(laptop|phone|headphone|earbud|keyboard|shoe|watch|book)\b/i.test(lower)) {
    return {
      action: 'get_recommendations',
      reply: 'Here are top-rated in-stock picks recommended for you from our catalog.',
      args: {},
    };
  }

  // Conversational refinement ("cheaper", "less", "more affordable")
  let searchQuery = message;
  if (/\b(cheaper|lower price|less expensive|more affordable)\b/i.test(lower) && contextProducts.length > 0) {
    const minShown = Math.min(...contextProducts.map((p) => p.finalPrice || p.price));
    const prevUser = [...(history || [])].reverse().find((h) => h.role === 'user')?.content || '';
    const cap = Math.max(199, Math.floor(minShown * 0.85));
    searchQuery = `${prevUser} under ₹${cap}`.trim();
  }

  return {
    action: 'search_products',
    reply: 'Here are the closest matching in-stock products I found in our catalog.',
    args: { query: searchQuery, maxPrice: budget },
  };
}

async function resolveProductsFromIdsOrNames({ productIds = [], productNames = [], contextProducts = [], allProducts = [] }) {
  const validIds = [...new Set((productIds || []).filter((id) => mongoose.isValidObjectId(String(id))).map(String))];
  const byId = new Map(allProducts.map((p) => [String(p._id), p]));
  const picked = [];
  const seen = new Set();

  const pushUnique = (doc) => {
    if (!doc || seen.has(String(doc._id))) return;
    seen.add(String(doc._id));
    picked.push(doc);
  };

  for (const id of validIds) {
    if (byId.has(id)) pushUnique(byId.get(id));
  }

  if (picked.length < 4 && Array.isArray(productNames)) {
    for (const rawName of productNames) {
      const needle = cleanStr(rawName, 60).toLowerCase();
      if (needle.length < 2) continue;
      const found = allProducts.find((p) => p.name.toLowerCase().includes(needle))
        || allProducts.find((p) => needle.split(/\s+/).filter((w) => w.length > 2).some((w) => p.name.toLowerCase().includes(w)));
      if (found) pushUnique(found);
    }
  }

  if (picked.length === 0 && contextProducts.length > 0) {
    for (const cp of contextProducts) {
      if (byId.has(String(cp._id))) pushUnique(byId.get(String(cp._id)));
    }
  }

  return picked;
}

async function executeSearch({ args, message, contextProducts, skipLlm = false }) {
  let query = cleanStr(args?.query || message, 260) || message;
  const maxPrice = cleanNum(args?.maxPrice);
  const minPrice = cleanNum(args?.minPrice);

  if (maxPrice && !/\b(under|below|less than|upto|up to|max|₹)\b/i.test(query)) {
    query = `${query} under ₹${maxPrice}`;
  }

  const fallbackExtractor = (_q, cats) => parseFallbackIntent(_q, cats);
  let res;
  let usedFallback = skipLlm;
  try {
    res = await runIntentSearch(query, { page: 1, limit: 6 }, skipLlm ? fallbackExtractor : undefined);
  } catch (err) {
    if ([429, 502, 503, 504].includes(err?.status)) {
      usedFallback = true;
      res = await runIntentSearch(query, { page: 1, limit: 6 }, fallbackExtractor);
    } else {
      throw err;
    }
  }
  let products = res.products || [];

  if (minPrice !== null) products = products.filter((p) => (p.finalPrice ?? p.price) >= minPrice);
  if (maxPrice !== null) products = products.filter((p) => (p.finalPrice ?? p.price) <= maxPrice);

  if (products.length === 0 && /\b(phone|mobile|cellphone)\b/i.test(query)) {
    const fallbackPhone = await runIntentSearch(
      maxPrice ? `smartphone under ₹${maxPrice}` : 'smartphone',
      { page: 1, limit: 6 },
      usedFallback ? fallbackExtractor : undefined,
    ).catch(() => ({ products: [] }));
    products = fallbackPhone.products || [];
  }

  let reply = cleanStr(args?.replyOverride, 300);
  if (!reply) {
    if (products.length > 0) {
      reply = `I found ${products.length} in-stock product${products.length === 1 ? '' : 's'} matching your request.`;
    } else if (contextProducts.length > 0 && /\b(cheaper|lower)\b/i.test(message)) {
      reply = 'There are no cheaper matching alternatives currently in stock in our catalog.';
    } else {
      reply = 'No in-stock products matched all of those criteria. Try raising your budget or searching a broader product type.';
    }
  }

  return { products, reply, usedFallback };
}

async function executeCompare({ args, contextProducts, allProducts }) {
  let targets = await resolveProductsFromIdsOrNames({
    productIds: args?.productIds,
    productNames: args?.productNames,
    contextProducts,
    allProducts,
  });

  if (targets.length < 2) {
    // Pick 2 comparable in-stock items from the same category (prefer Electronics) if none in context
    const byCat = new Map();
    for (const p of allProducts) {
      const cname = p.category?.name || 'General';
      if (!byCat.has(cname)) byCat.set(cname, []);
      byCat.get(cname).push(p);
    }
    const elec = byCat.get('Electronics');
    const pool = (elec && elec.length >= 2) ? elec : [...byCat.values()].find((arr) => arr.length >= 2) || allProducts;
    for (const item of pool) {
      if (targets.length >= 2) break;
      if (!targets.some((t) => String(t._id) === String(item._id))) targets.push(item);
    }
  }

  targets = targets.slice(0, 4);
  if (targets.length < 2) {
    return {
      products: targets.map(toCard),
      comparison: null,
      reply: 'I need at least two in-stock products in the catalog to build a comparison.',
    };
  }

  const specKeySet = new Set();
  for (const p of targets) {
    for (const s of p.specifications || []) {
      if (s?.key && !/^tags$/i.test(s.key) && !/^brand$/i.test(s.key)) specKeySet.add(s.key);
    }
  }
  const specKeys = [...specKeySet].slice(0, 8);

  const comparison = {
    specKeys,
    products: targets.map((p) => {
      const specMap = {};
      for (const s of p.specifications || []) {
        if (s?.key && s?.value) specMap[s.key] = s.value;
      }
      return {
        _id: p._id,
        slug: p.slug,
        name: p.name,
        category: p.category?.name || null,
        brand: extractBrand(p),
        price: p.price,
        finalPrice: p.finalPrice,
        discountPrice: p.discountPrice,
        ratingAvg: p.ratingAvg || 0,
        ratingCount: p.ratingCount || 0,
        availableStock: getAvail(p),
        image: p.images?.[0] || null,
        specs: specMap,
      };
    }),
  };

  return {
    products: targets.map(toCard),
    comparison,
    reply: `Comparing ${targets.map((t) => t.name).join(' vs ')} using verified store data.`,
  };
}

const SLOT_KEYWORDS = [
  { slot: 'keyboard', pattern: /\bkeyboards?\b/i },
  { slot: 'mouse', pattern: /\b(mouse|mice)\b/i },
  { slot: 'headphones', pattern: /\bheadphones?\b/i },
  { slot: 'earbuds', pattern: /\b(earbuds?|tws|airpods?)\b/i },
  { slot: 'smartwatch', pattern: /\b(smartwatch(?:es)?|watches?|fitness\s*bands?)\b/i },
  { slot: 'backpack', pattern: /\b(backpacks?|laptop\s*bags?|bags?)\b/i },
  { slot: 'laptop', pattern: /\b(laptops?|macbooks?|ultrabooks?)\b/i },
  { slot: 'monitor', pattern: /\bmonitors?\b/i },
  { slot: 'speaker', pattern: /\bspeakers?\b/i },
  { slot: 'charger', pattern: /\b(chargers?|power\s*banks?)\b/i },
  { slot: 'stand', pattern: /\b(laptop\s*stands?|stands?)\b/i },
  { slot: 'webcam', pattern: /\bwebcams?\b/i },
  { slot: 'microphone', pattern: /\b(microphones?|mics?)\b/i },
  { slot: 'desk lamp', pattern: /\b(desk\s*lamps?|lamps?)\b/i },
  { slot: 'chair', pattern: /\bchairs?\b/i },
  { slot: 'smartphone', pattern: /\b(smartphones?|phones?|mobiles?)\b/i },
  { slot: 'shoes', pattern: /\b(shoes?|sneakers?|footwear)\b/i },
  { slot: 'notebook', pattern: /\bnotebooks?\b/i },
  { slot: 'book', pattern: /\bbooks?\b/i },
];

function extractRequestedSlots(message, argsRequestedItems) {
  const slots = [];
  if (Array.isArray(argsRequestedItems)) {
    for (const item of argsRequestedItems) {
      const cleaned = cleanStr(item, 40).toLowerCase();
      if (cleaned && !slots.includes(cleaned)) slots.push(cleaned);
    }
  }
  const msg = String(message || '');
  for (const { slot, pattern } of SLOT_KEYWORDS) {
    if (pattern.test(msg) && !slots.includes(slot)) {
      slots.push(slot);
    }
  }
  return slots;
}

function getProductTypeKey(p) {
  const nameL = String(p?.name || '').toLowerCase();
  for (const { slot, pattern } of SLOT_KEYWORDS) {
    if (pattern.test(nameL)) return slot;
  }
  return String(p?.category?.slug || p?.category?.name || p?._id || '').toLowerCase();
}

async function executeBundle({ args, message, userId, allProducts, visualContext = null }) {
  const visualTerms = visualContext?.suggestions?.map((s) => `${s.category} ${(s.searchTerms || []).join(' ')}`).join(' ') || '';
  const goalText = `${cleanStr(args?.anchorQuery || '', 120)} ${cleanStr(args?.goal || '', 120)} ${visualTerms} ${message}`.trim();
  const budget = cleanNum(args?.budget) ?? parseBudgetFromText(message);
  const excludeAnchor = Boolean(args?.excludeAnchor) || /\b(bought|have|new|accessories for|what else)\b/i.test(message);

  // If user already bought the anchor (e.g. laptop or phone), exclude that primary item from accessories
  const anchorExclusions = [];
  if (excludeAnchor) {
    if (/laptop|macbook|ultrabook/i.test(goalText)) anchorExclusions.push('laptop', 'macbook', 'ultrabook', 'xps');
    if (/phone|mobile|smartphone/i.test(goalText)) anchorExclusions.push('smartphone', 'galaxy s10', 'iphone');
  }

  const eligibleProducts = allProducts.filter((p) => {
    const nameL = p.name.toLowerCase();
    return !anchorExclusions.some((ex) => nameL.includes(ex));
  });

  const requestedSlots = visualContext?.suggestions?.length
    ? []
    : extractRequestedSlots(message, args?.requestedItems).filter(
        (slot) => !anchorExclusions.some((ex) => slot.includes(ex))
      );

  let selected = [];
  let totalPrice = 0;
  let alternatives = [];

  if (requestedSlots.length > 0) {
    // Strict per-slot filtering: at most ONE best-matching product per requested slot, no unrelated backfill
    const usedIds = new Set();
    const usedTypes = new Set();

    for (const slot of requestedSlots) {
      const slotTerms = slot.split(/\s+/).filter((w) => w.length >= 2);
      const matches = eligibleProducts
        .filter((p) => !usedIds.has(String(p._id)))
        .map((p) => {
          const nameL = p.name.toLowerCase();
          const catL = String(p.category?.name || '').toLowerCase();
          const hay = `${nameL} ${catL} ${p.description || ''}`.toLowerCase();
          let score = 0;
          if (nameL.includes(slot)) score += 10;
          else if (catL.includes(slot)) score += 6;
          for (const t of slotTerms) {
            if (nameL.includes(t)) score += 4;
            else if (hay.includes(t)) score += 1.5;
          }
          return { p, score };
        })
        .filter((x) => x.score >= 4)
        .sort((a, b) => b.score - a.score || (a.p.finalPrice ?? a.p.price) - (b.p.finalPrice ?? b.p.price));

      if (matches.length === 0) continue; // Omit slot rather than substituting an unrelated category

      let chosen = null;
      if (budget !== null) {
        // Pick highest-scoring match that fits remaining budget; fallback to cheapest match under remaining budget
        chosen = matches.find(({ p }) => {
          const tKey = getProductTypeKey(p);
          return !usedTypes.has(tKey) && totalPrice + (p.finalPrice ?? p.price) <= budget;
        })?.p;
        if (!chosen) {
          const cheapest = [...matches].sort((a, b) => (a.p.finalPrice ?? a.p.price) - (b.p.finalPrice ?? b.p.price));
          chosen = cheapest.find(({ p }) => {
            const tKey = getProductTypeKey(p);
            return !usedTypes.has(tKey) && totalPrice + (p.finalPrice ?? p.price) <= budget;
          })?.p;
        }
      } else {
        chosen = matches.find(({ p }) => !usedTypes.has(getProductTypeKey(p)))?.p;
      }

      if (chosen) {
        selected.push(chosen);
        usedIds.add(String(chosen._id));
        usedTypes.add(getProductTypeKey(chosen));
        totalPrice += chosen.finalPrice ?? chosen.price;
      }
    }
  } else {
    let desiredTerms = [];
    if (visualContext?.suggestions?.length) {
      for (const s of visualContext.suggestions) {
        if (s.category) {
          const words = s.category.toLowerCase().split(/\s+/).filter((w) => w.length >= 3 && !GENERIC_MODIFIERS.has(w));
          desiredTerms.push(s.category.toLowerCase(), ...words);
        }
        if (Array.isArray(s.searchTerms)) {
          for (const t of s.searchTerms) {
            const tl = String(t).toLowerCase();
            const words = tl.split(/\s+/).filter((w) => w.length >= 3 && !GENERIC_MODIFIERS.has(w));
            desiredTerms.push(tl, ...words);
          }
        }
      }
    } else {
      for (const entry of COMPLEMENTARY_MAP) {
        if (entry.match.test(goalText)) {
          desiredTerms.push(...entry.terms);
        }
      }
    }
    if (desiredTerms.length === 0) {
      desiredTerms = ['laptop', 'headphones', 'earbuds', 'keyboard', 'backpack', 'watch'];
    }
    desiredTerms = [...new Set(desiredTerms)];

    const scoredCandidates = eligibleProducts
      .map((p) => {
        const hay = `${p.name} ${p.category?.name || ''} ${p.description || ''} ${(p.specifications || []).map((s) => `${s.key} ${s.value}`).join(' ')}`.toLowerCase();
        let score = 0;
        for (const term of desiredTerms) {
          if (p.name.toLowerCase().includes(term)) score += 5;
          else if (hay.includes(term)) score += 2.5;
        }
        score += Math.min(1.5, (p.ratingAvg || 0) * 0.3);
        return { p, score };
      })
      .filter((x) => x.score > 1.5);

    scoredCandidates.sort((a, b) => b.score - a.score || (a.p.finalPrice - b.p.finalPrice));

    let pool = scoredCandidates.map((x) => x.p);
    if (pool.length === 0) {
      const rec = await getPersonalizedRecommendations({ userId, limit: 6 });
      pool = rec.products || [];
    }

    const usedTypes = new Set();
    if (budget) {
      for (const p of pool) {
        if (selected.length >= 4) break;
        const tKey = getProductTypeKey(p);
        if (usedTypes.has(tKey)) continue;
        const price = p.finalPrice ?? p.price;
        if (totalPrice + price <= budget) {
          selected.push(p);
          usedTypes.add(tKey);
          totalPrice += price;
        }
      }

      if (selected.length === 0) {
        const cheapest = [...pool].sort((a, b) => (a.finalPrice ?? a.price) - (b.finalPrice ?? b.price));
        for (const p of cheapest) {
          if (selected.length >= 4) break;
          const tKey = getProductTypeKey(p);
          if (usedTypes.has(tKey)) continue;
          const price = p.finalPrice ?? p.price;
          if (totalPrice + price <= budget) {
            selected.push(p);
            usedTypes.add(tKey);
            totalPrice += price;
          }
        }
        alternatives = pool.slice(0, 2).map((p) => ({
          _id: p._id,
          name: p.name,
          slug: p.slug,
          finalPrice: p.finalPrice ?? p.price,
        }));
      } else if (pool.length > selected.length) {
        const selectedIds = new Set(selected.map((s) => String(s._id)));
        alternatives = pool
          .filter((p) => !selectedIds.has(String(p._id)))
          .slice(0, 2)
          .map((p) => ({ _id: p._id, name: p.name, slug: p.slug, finalPrice: p.finalPrice ?? p.price }));
      }
    } else {
      for (const p of pool) {
        if (selected.length >= 4) break;
        const tKey = getProductTypeKey(p);
        if (usedTypes.has(tKey)) continue;
        selected.push(p);
        usedTypes.add(tKey);
      }
      totalPrice = selected.reduce((sum, p) => sum + (p.finalPrice ?? p.price), 0);
    }
  }

  const remainingBudget = budget !== null ? budget - totalPrice : null;
  const withinBudget = budget !== null ? totalPrice <= budget && selected.length > 0 : true;

  let reply;
  if (selected.length === 0) {
    reply = budget
      ? `No matching bundle items in our catalog fit within ₹${budget.toLocaleString('en-IN')}.`
      : 'No matching complementary products are currently in stock.';
  } else if (budget !== null) {
    reply = `Built a ${selected.length}-item bundle totaling ₹${totalPrice.toLocaleString('en-IN')} with ₹${Math.max(0, remainingBudget).toLocaleString('en-IN')} remaining under your ₹${budget.toLocaleString('en-IN')} budget.`;
  } else {
    reply = `Here are ${selected.length} complementary in-stock products with a combined total of ₹${totalPrice.toLocaleString('en-IN')}.`;
  }

  return {
    products: selected.map(toCard),
    bundle: {
      budget,
      totalPrice,
      remainingBudget,
      withinBudget,
      items: selected.map((p) => ({
        _id: p._id,
        name: p.name,
        slug: p.slug,
        finalPrice: p.finalPrice ?? p.price,
        image: p.images?.[0] || null,
      })),
      alternatives,
    },
    reply,
  };
}

async function executeAddToCartIntent({ args, contextProducts, allProducts }) {
  const qty = Math.min(10, Math.max(1, Math.floor(Number(args?.qty) || 1)));
  const targets = await resolveProductsFromIdsOrNames({
    productIds: args?.productIds,
    productNames: args?.productNames,
    contextProducts,
    allProducts,
  });

  const target = targets[0];
  if (!target) {
    return {
      pendingCartAction: null,
      reply: 'Please tell me which product you would like to add to your cart, or click "Add to Cart" on any recommended product card.',
    };
  }

  const avail = getAvail(target);
  if (!target.active || avail < 1) {
    return {
      pendingCartAction: null,
      reply: `"${target.name}" is currently out of stock and cannot be added to your cart.`,
    };
  }

  const safeQty = Math.min(qty, avail);
  const unitPrice = target.finalPrice ?? target.price;
  return {
    pendingCartAction: {
      product: toCard(target),
      qty: safeQty,
      unitPrice,
      lineTotal: unitPrice * safeQty,
      availableStock: avail,
    },
    reply: `Please confirm adding ${safeQty} × ${target.name} (₹${(unitPrice * safeQty).toLocaleString('en-IN')}) to your cart.`,
  };
}

/**
 * Revalidate live product availability and pricing from MongoDB before frontend adds to cart.
 */
export async function confirmCopilotCartItem(productId, qty = 1) {
  if (!mongoose.isValidObjectId(productId)) fail(400, 'Invalid product identifier');
  const safeQty = Math.min(10, Math.max(1, Math.floor(Number(qty) || 1)));

  const product = await Product.findOne({ _id: productId, active: true })
    .select(CARD_FIELDS)
    .populate('category', 'name slug')
    .lean();

  if (!product) fail(404, 'Product is no longer available');
  const avail = getAvail(product);
  if (avail < 1) fail(409, `"${product.name}" is currently out of stock`);
  if (safeQty > avail) fail(409, `Only ${avail} unit(s) of "${product.name}" are available`);

  const unitPrice = product.finalPrice ?? product.price;
  return {
    product,
    qty: safeQty,
    unitPrice,
    lineTotal: unitPrice * safeQty,
    availableStock: avail,
  };
}

function sanitizeStringArray(arr, maxItems = 8, maxLen = 60) {
  if (!Array.isArray(arr)) return [];
  const seen = new Set();
  const out = [];
  for (const item of arr) {
    const s = cleanStr(item, maxLen);
    if (!s) continue;
    const key = s.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(s);
    if (out.length >= maxItems) break;
  }
  return out;
}

function sanitizeVisualAnalysis(raw) {
  const setupType = cleanStr(raw?.setupType, 60) || 'Workspace Setup';
  const detectedObjects = sanitizeStringArray(raw?.detectedObjects, 10, 40);
  const observations = sanitizeStringArray(raw?.observations, 6, 120);
  const rawSuggestions = Array.isArray(raw?.suggestions) ? raw.suggestions : [];
  const suggestions = [];
  for (const item of rawSuggestions.slice(0, 6)) {
    const category = cleanStr(item?.category, 50);
    const reason = cleanStr(item?.reason, 140);
    if (!category) continue;
    const searchTerms = sanitizeStringArray(item?.searchTerms, 5, 30);
    suggestions.push({
      category,
      reason: reason || `Recommended addition for your ${setupType}`,
      searchTerms: searchTerms.length ? searchTerms : [category],
    });
  }
  return { setupType, detectedObjects, observations, suggestions };
}

export function sanitizeVisualContext(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const cleaned = sanitizeVisualAnalysis(raw);
  if (!cleaned.detectedObjects.length && !cleaned.suggestions.length && !cleaned.observations.length) return null;
  return cleaned;
}

/**
 * Analyze a user-uploaded workspace/room photo via a vision-capable model and match real MongoDB products.
 */
export async function analyzeVisualSetup({ imageBuffer, mimeType, message = '', budget: rawBudget = null, userId = null }) {
  if (!Buffer.isBuffer(imageBuffer) || imageBuffer.length === 0) {
    fail(400, 'Please upload a valid image file');
  }

  const cleanMessage = cleanStr(message, 300);
  const budget = cleanNum(rawBudget) ?? parseBudgetFromText(cleanMessage);
  const { categories, allProducts } = await getCatalogSnapshot([], cleanMessage);
  const catNames = categories.map((c) => c.name).join(', ');

  const systemPrompt = [
    'You are Shop-Mate AI Vision Setup Analyzer for an Indian e-commerce store.',
    'Analyze the uploaded workspace, desk, gaming setup, bedroom, or office photo carefully and conservatively.',
    'ONLY report objects, lighting, or workspace characteristics that are clearly visible in the photo.',
    'NEVER fabricate exact measurements, dimensions, hidden brands, or problems that cannot be reliably seen.',
    `Available store categories: ${catNames}.`,
    'Return ONLY valid JSON matching this schema:',
    '{',
    '  "setupType": string, // e.g. "Study Workspace", "Gaming Setup", "Home Office", "Bedroom Setup"',
    '  "detectedObjects": string[], // Visible items only, e.g. ["Laptop", "Desk", "Chair"]',
    '  "observations": string[], // Concise visible observations, e.g. ["Limited desk lighting", "Minimal desk accessories"]',
    '  "suggestions": [',
    '    {',
    '      "category": string, // Suggested product type, e.g. "Desk Lamp", "Mechanical Keyboard", "Headphones", "Backpack", "Notebook"',
    '      "reason": string, // Short explanation grounded in what is visible',
    '      "searchTerms": string[] // 1-3 simple product keywords for catalog matching',
    '    }',
    '  ]',
    '}',
  ].join('\n');

  const userPrompt = cleanMessage
    ? `Analyze this setup photo. User request: ${JSON.stringify(cleanMessage)}`
    : 'Analyze this setup photo, identify visible items, note improvement opportunities, and suggest helpful product categories.';

  const visionRes = await callVisionAi(systemPrompt, userPrompt, { buffer: imageBuffer, mimeType });
  const visualAnalysis = sanitizeVisualAnalysis(visionRes.data);

  // Match each suggestion against real in-stock MongoDB products
  const matchedMap = new Map();
  for (const sug of visualAnalysis.suggestions) {
    const phrases = [sug.category, ...(sug.searchTerms || [])].map((t) => String(t || '').toLowerCase().trim()).filter(Boolean);
    const nounTokens = [...new Set(phrases.flatMap((t) => t.split(/\s+/)).filter((w) => w.length >= 3 && !GENERIC_MODIFIERS.has(w)))];
    const terms = [...new Set([...phrases, ...nounTokens])];
    let bestForSug = [];
    for (const p of allProducts) {
      const nameL = p.name.toLowerCase();
      const hay = `${p.name} ${p.category?.name || ''} ${p.description || ''} ${(p.specifications || []).map((s) => `${s.key} ${s.value}`).join(' ')}`.toLowerCase();
      let score = 0;
      for (const term of terms) {
        if (nameL.includes(term)) score += phrases.includes(term) ? 7 : 5;
        else if (hay.includes(term)) score += phrases.includes(term) ? 4 : 2.5;
      }
      if (score >= 4) bestForSug.push({ p, score });
    }
    bestForSug.sort((a, b) => b.score - a.score || (b.p.ratingAvg || 0) - (a.p.ratingAvg || 0));
    for (const { p, score } of bestForSug.slice(0, 2)) {
      const pid = String(p._id);
      if (!matchedMap.has(pid)) {
        matchedMap.set(pid, { product: p, score, reason: sug.reason || `Matches ${sug.category}` });
      }
    }
  }

  let ranked = [...matchedMap.values()].sort((a, b) => b.score - a.score);
  let products = ranked.map(({ product, reason }) => ({ ...toCard(product), reason }));

  if (products.length === 0) {
    const rec = await getPersonalizedRecommendations({ userId, limit: 4 });
    products = (rec.products || []).map((p) => ({
      ...p,
      reason: p.reason || `Recommended for your ${visualAnalysis.setupType}`,
    }));
  }

  let bundle = null;
  if (budget !== null) {
    const selected = [];
    let totalPrice = 0;
    const pool = ranked.length ? ranked.map((r) => r.product) : products;
    for (const p of pool) {
      if (selected.length >= 4) break;
      const price = p.finalPrice ?? p.price;
      if (totalPrice + price <= budget) {
        selected.push(p);
        totalPrice += price;
      }
    }
    if (selected.length === 0 && pool.length > 0) {
      const cheapest = [...pool].sort((a, b) => (a.finalPrice ?? a.price) - (b.finalPrice ?? b.price));
      for (const p of cheapest) {
        if (selected.length >= 4) break;
        const price = p.finalPrice ?? p.price;
        if (totalPrice + price <= budget) {
          selected.push(p);
          totalPrice += price;
        }
      }
    }
    const remainingBudget = budget - totalPrice;
    const withinBudget = selected.length > 0 && totalPrice <= budget;
    const selectedIds = new Set(selected.map((s) => String(s._id)));
    const alternatives = pool
      .filter((p) => !selectedIds.has(String(p._id)))
      .slice(0, 2)
      .map((p) => ({ _id: p._id, name: p.name, slug: p.slug, finalPrice: p.finalPrice ?? p.price }));

    const reasonById = new Map(products.map((p) => [String(p._id), p.reason]));
    products = selected.map((p) => ({
      ...toCard(p),
      reason: reasonById.get(String(p._id)) || `Fits within ₹${budget.toLocaleString('en-IN')} setup budget`,
    }));

    bundle = {
      budget,
      totalPrice,
      remainingBudget,
      withinBudget,
      items: selected.map((p) => ({
        _id: p._id,
        name: p.name,
        slug: p.slug,
        finalPrice: p.finalPrice ?? p.price,
        image: p.images?.[0] || null,
      })),
      alternatives,
    };
  } else {
    products = products.slice(0, 6);
  }

  const detectedText = visualAnalysis.detectedObjects.length
    ? `I spotted ${visualAnalysis.detectedObjects.join(', ')} in your ${visualAnalysis.setupType}.`
    : `Here is my analysis of your ${visualAnalysis.setupType}.`;
  const sugText = visualAnalysis.suggestions.length
    ? ` Suggested upgrades: ${visualAnalysis.suggestions.slice(0, 3).map((s) => s.category).join(', ')}.`
    : '';
  const budgetText = bundle
    ? (bundle.withinBudget
      ? ` Selected ${bundle.items.length} in-stock item(s) totaling ₹${bundle.totalPrice.toLocaleString('en-IN')} (₹${bundle.remainingBudget.toLocaleString('en-IN')} remaining).`
      : ` Could not fit the primary items within ₹${budget.toLocaleString('en-IN')}.`)
    : '';

  return {
    action: 'visual_setup_analysis',
    reply: `${detectedText}${sugText}${budgetText}`.trim(),
    visualAnalysis,
    products,
    bundle,
    comparison: null,
    pendingCartAction: null,
    fallback: false,
    ai: { provider: visionRes.provider, model: visionRes.model },
  };
}

/**
 * Process a conversational user message using LLM action routing + controlled MongoDB execution.
 */
export async function runCopilotTurn({ message, history = [], contextProductIds = [], visualContext = null, userId = null }) {
  const cleanMessage = cleanStr(message, 400);
  if (!cleanMessage) fail(400, 'Message is required');

  const safeVisualContext = sanitizeVisualContext(visualContext);
  const { categories, allProducts, compactCatalog } = await getCatalogSnapshot(contextProductIds, cleanMessage);
  const contextSet = new Set((contextProductIds || []).map(String));
  const contextProducts = allProducts.filter((p) => contextSet.has(String(p._id)));

  let plan;
  let usedFallback = false;

  try {
    const systemPrompt = buildSystemPrompt(categories, compactCatalog);
    const userPrompt = buildUserPrompt(cleanMessage, history, contextProducts, safeVisualContext);
    const rawPlan = await callStructuredAi(systemPrompt, userPrompt);

    if (!rawPlan || !ALLOWED_ACTIONS.has(rawPlan.action)) {
      throw new Error('Invalid AI action decision');
    }
    plan = {
      action: rawPlan.action,
      reply: cleanStr(rawPlan.reply, 450),
      args: typeof rawPlan.args === 'object' && rawPlan.args !== null ? rawPlan.args : {},
    };
    if (plan.action !== 'add_to_cart' && /\b(add|put)\b.*\b(cart|bag)\b/i.test(cleanMessage)) {
      plan.action = 'add_to_cart';
      if (!plan.args.productNames?.length) plan.args.productNames = [cleanMessage];
    }
  } catch (err) {
    console.error(
      `[Copilot] AI planning failed, falling back to local matcher (status=${err?.httpStatus || err?.status || 'unknown'}): ${err?.message || err}`
    );
    usedFallback = true;
    plan = fallbackPlan(cleanMessage, history, contextProducts, safeVisualContext);
  }

  let result = {
    action: plan.action,
    reply: plan.reply || '',
    products: [],
    comparison: null,
    bundle: null,
    pendingCartAction: null,
    fallback: usedFallback,
    ai: getActiveAiInfo(),
  };

  if (plan.action === 'search_products') {
    const r = await executeSearch({ args: plan.args, message: cleanMessage, contextProducts, skipLlm: usedFallback });
    result.products = r.products;
    result.fallback = result.fallback || r.usedFallback;
    result.reply = plan.reply && r.products.length > 0 ? plan.reply : r.reply;
  } else if (plan.action === 'compare_products') {
    const r = await executeCompare({ args: plan.args, contextProducts, allProducts });
    result.products = r.products;
    result.comparison = r.comparison;
    result.reply = plan.reply || r.reply;
  } else if (plan.action === 'bundle_builder') {
    const r = await executeBundle({ args: plan.args, message: cleanMessage, userId, allProducts, visualContext: safeVisualContext });
    result.products = r.products;
    result.bundle = r.bundle;
    result.reply = r.reply || plan.reply;
  } else if (plan.action === 'get_recommendations') {
    const r = await getPersonalizedRecommendations({ userId, limit: 6 });
    result.products = r.products || [];
    result.reply = plan.reply || (result.products.length ? 'Here are personalized picks from our catalog.' : 'No recommendations available right now.');
  } else if (plan.action === 'add_to_cart') {
    const r = await executeAddToCartIntent({ args: plan.args, contextProducts, allProducts });
    result.pendingCartAction = r.pendingCartAction;
    result.reply = r.reply;
  } else {
    result.reply = plan.reply || 'Tell me what you are shopping for, your budget in ₹, or products you would like to compare.';
  }

  return result;
}
