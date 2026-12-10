import axios from 'axios';

const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const api = axios.create({ baseURL: BASE + '/api', withCredentials: true });

api.interceptors.request.use((c) => {
  const t = localStorage.getItem('token') || sessionStorage.getItem('token');
  if (t) c.headers.Authorization = `Bearer ${t}`;
  return c;
});

export const errMsg = (e) => e?.response?.data?.message || e?.message || 'Something went wrong';
export const FALLBACK_IMG = 'https://placehold.co/600x600?text=No+Image';
export const imgUrl = (u) => (!u ? FALLBACK_IMG : /^https?:/.test(u) ? u : BASE + u);
export const onImgError = (e) => {
  e.currentTarget.onerror = null;
  e.currentTarget.src = FALLBACK_IMG;
};
export const aiSearchProducts = (payload) => api.post('/ai/search', payload).then((r) => r.data);
export const getRecommendations = (params = {}) => api.get('/ai/recommendations', { params }).then((r) => r.data);
export const recordProductView = (productId) => api.post('/users/history', { productId }).then((r) => r.data);
export const copilotChat = (payload) => api.post('/ai/copilot', payload).then((r) => r.data);
export const copilotAnalyzeSetup = (formData, onUploadProgress) =>
  api.post('/ai/copilot/analyze-setup', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress,
  }).then((r) => r.data);
export const copilotConfirmCart = (payload) => api.post('/ai/copilot/cart-confirm', payload).then((r) => r.data);
export const runAiPricingAdvisor = (payload = {}) => api.post('/ai/pricing-advisor', payload).then((r) => r.data);
export const runAiCartRescue = (payload) => api.post('/ai/cart-rescue', payload).then((r) => r.data);
export const getAiOrderRisk = (params = {}) => api.get('/ai/order-risk', { params }).then((r) => r.data);
export const getAiReviewsSummary = (params = {}) => api.get('/ai/reviews-summary', { params }).then((r) => r.data);
export const runAiAdminQuery = (payload) => api.post('/ai/admin-query', payload).then((r) => r.data);
export const getRecentEvents = (params = {}) => api.get('/events/recent', { params }).then((r) => r.data);
export const getAdminAnalytics = (params = {}) => api.get('/admin/analytics', { params }).then((r) => r.data);
export const getEventStreamUrl = () => {
  const t = localStorage.getItem('token') || sessionStorage.getItem('token');
  const qs = t ? `?token=${encodeURIComponent(t)}` : '';
  return `${BASE}/api/events/stream${qs}`;
};
export default api;
