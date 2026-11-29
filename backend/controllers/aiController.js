import { runIntentSearch } from '../services/ai/intentSearch.js';

export async function aiSearchProducts(req, res) {
  const { query, page = 1, limit = 12 } = req.body;
  const result = await runIntentSearch(query, { page, limit });
  res.json(result);
}
