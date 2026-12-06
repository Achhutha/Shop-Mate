export const money = (n) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n || 0);
export const dateFmt = (d) => new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
export const discountPct = (p) => (p.discountPrice > 0 && p.discountPrice < p.price ? Math.round((1 - p.discountPrice / p.price) * 100) : 0);
export const availableStock = (p) => Math.max(0, Number(p?.stock || 0) - Number(p?.reservedStock || 0));
export const STATUS_COLORS = {
  Pending: 'bg-amber-100 text-amber-700', Confirmed: 'bg-blue-100 text-blue-700', Processing: 'bg-indigo-100 text-indigo-700',
  Shipped: 'bg-purple-100 text-purple-700', Delivered: 'bg-green-100 text-green-700', Cancelled: 'bg-red-100 text-red-700',
  Paid: 'bg-green-100 text-green-700', Failed: 'bg-red-100 text-red-700', 'Refund Pending': 'bg-orange-100 text-orange-700',
};
