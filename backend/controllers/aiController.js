import { runIntentSearch } from '../services/ai/intentSearch.js';
import { getPersonalizedRecommendations } from '../services/ai/recommendations.js';
import { runCopilotTurn, confirmCopilotCartItem, analyzeVisualSetup } from '../services/ai/copilotService.js';
import {
  runPricingAdvisor,
  runCartRescue,
  runOrderRiskAnalysis,
  runReviewsSummary,
  runAdminCommandQuery,
} from '../services/ai/intelligenceService.js';
import { fail } from '../utils/index.js';

function detectImageMime(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  return null;
}

export async function aiSearchProducts(req, res) {
  const { query, page = 1, limit = 12 } = req.body;
  const result = await runIntentSearch(query, { page, limit });
  res.json(result);
}

export async function getAiRecommendations(req, res) {
  const limit = req.query.limit ? Number(req.query.limit) : 8;
  const result = await getPersonalizedRecommendations({
    userId: req.user?._id || null,
    limit,
  });
  res.json(result);
}

export async function copilotChat(req, res) {
  const { message, history = [], contextProductIds = [], visualContext = null } = req.body;
  const result = await runCopilotTurn({
    message,
    history,
    contextProductIds,
    visualContext,
    userId: req.user?._id || null,
  });
  res.json(result);
}

export async function copilotAnalyzeSetup(req, res) {
  if (!req.file) fail(400, 'Please upload a workspace photo (JPG, PNG, or WEBP)');
  const detectedMime = detectImageMime(req.file.buffer);
  if (!detectedMime) {
    fail(400, 'Invalid or corrupted image file. Only genuine JPG, PNG, or WEBP images are supported.');
  }

  const message = typeof req.body?.message === 'string' ? req.body.message.slice(0, 300) : '';
  const budget = req.body?.budget !== undefined && req.body?.budget !== '' ? Number(req.body.budget) : null;

  const result = await analyzeVisualSetup({
    imageBuffer: req.file.buffer,
    mimeType: detectedMime,
    message,
    budget: Number.isFinite(budget) && budget > 0 ? budget : null,
    userId: req.user?._id || null,
  });
  res.json(result);
}

export async function confirmCopilotCart(req, res) {
  const { productId, qty = 1 } = req.body;
  const result = await confirmCopilotCartItem(productId, qty);
  res.json(result);
}

export async function aiPricingAdvisor(req, res) {
  const limit = req.body?.limit ?? req.query?.limit ?? 40;
  const result = await runPricingAdvisor({ limit });
  res.json(result);
}

export async function aiCartRescue(req, res) {
  const { items = [], couponCode = '' } = req.body || {};
  const result = await runCartRescue({ items, couponCode });
  res.json(result);
}

export async function aiOrderRisk(req, res) {
  const orderId = req.body?.orderId || req.query?.orderId || null;
  const candidate = req.body?.candidate || null;
  const limit = req.body?.limit ?? req.query?.limit ?? 40;
  const result = await runOrderRiskAnalysis({ orderId, candidate, limit });
  res.json(result);
}

export async function aiReviewsSummary(req, res) {
  const productId = req.query?.productId || null;
  const result = await runReviewsSummary({ productId });
  res.json(result);
}

export async function aiAdminQuery(req, res) {
  const { prompt } = req.body || {};
  const result = await runAdminCommandQuery({ prompt });
  res.json(result);
}
