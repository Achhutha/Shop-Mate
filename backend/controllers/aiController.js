import { runIntentSearch } from '../services/ai/intentSearch.js';
import { getPersonalizedRecommendations } from '../services/ai/recommendations.js';
import { runCopilotTurn, confirmCopilotCartItem } from '../services/ai/copilotService.js';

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
  const { message, history = [], contextProductIds = [] } = req.body;
  const result = await runCopilotTurn({
    message,
    history,
    contextProductIds,
    userId: req.user?._id || null,
  });
  res.json(result);
}

export async function confirmCopilotCart(req, res) {
  const { productId, qty = 1 } = req.body;
  const result = await confirmCopilotCartItem(productId, qty);
  res.json(result);
}
