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
export default api;
