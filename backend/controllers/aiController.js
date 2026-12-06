import { runIntentSearch } from '../services/ai/intentSearch.js';
import { getPersonalizedRecommendations } from '../services/ai/recommendations.js';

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
