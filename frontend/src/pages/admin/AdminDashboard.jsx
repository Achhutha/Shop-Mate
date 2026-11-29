import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import api, { errMsg } from '../../services/api';
import useFetch from '../../hooks/useFetch';
import { Spinner, ErrorBox } from '../../components/ui';
import { money, dateFmt } from '../../utils/helpers';
import { Badge } from '../Orders';

export default function AdminDashboard() {
  const { data: d, loading, error } = useFetch('/admin/stats');
  if (loading) return <Spinner />;
  if (error) return <ErrorBox msg={error} />;
  const max = Math.max(1, ...d.monthly.map((m) => m.revenue));
  const exportCsv = async () => {
    try {
      const r = await api.get('/admin/reports/sales.csv', { responseType: 'blob' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(r.data); a.download = 'sales-report.csv'; a.click();
    } catch (e) { toast.error(errMsg(e)); }
  };
  const cards = [['Total users', d.users], ['Total products', d.products], ['Total orders', d.orders], ['Total revenue', money(d.revenue)], ['Pending orders', d.pending], ['Delivered orders', d.delivered]];
  return (
    <div className="space-y-6"><div className="flex items-center justify-between"><h1 className="text-2xl font-bold">Dashboard</h1><button className="btn-outline" onClick={exportCsv}>Download sales report (CSV)</button></div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">{cards.map(([t, v]) => <div key={t} className="card p-4"><div className="text-xs text-slate-500">{t}</div><div className="mt-1 text-xl font-bold">{v}</div></div>)}</div>
      <div className="card p-5"><h2 className="mb-4 font-semibold">Monthly revenue (last 12 months)</h2>
        {d.monthly.length === 0 ? <p className="text-sm text-slate-500">No sales yet.</p> : (
          <div className="flex h-48 items-end gap-2 overflow-x-auto">{d.monthly.map((m) => (
            <div key={m.label} className="flex min-w-[48px] flex-1 flex-col items-center justify-end gap-1" title={`${m.label}: ${money(m.revenue)} · ${m.orders} orders`}>
              <span className="text-[10px] text-slate-500">{money(m.revenue)}</span><div className="w-full rounded-t bg-brand-500" style={{ height: `${Math.max(4, (m.revenue / max) * 130)}px` }} /><span className="text-[10px] text-slate-400">{m.label.slice(2)}</span></div>))}</div>)}</div>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-5"><h2 className="mb-3 font-semibold">Recent orders</h2>
          {d.recent.map((o) => <Link key={o._id} to="/admin/orders" className="flex items-center justify-between border-b py-2 text-sm last:border-0"><span>#{o._id.slice(-6).toUpperCase()} · {o.user?.name}<span className="ml-2 text-xs text-slate-400">{dateFmt(o.createdAt)}</span></span><span className="flex items-center gap-2">{money(o.total)} <Badge v={o.status} /></span></Link>)}
          {!d.recent.length && <p className="text-sm text-slate-500">No orders yet.</p>}</div>
        <div className="card p-5"><h2 className="mb-3 font-semibold">Low-stock products (≤ 5)</h2>
          {d.lowStock.map((p) => <Link key={p._id} to={`/admin/products/${p._id}/edit`} className="flex justify-between border-b py-2 text-sm last:border-0"><span>{p.name}</span><span className={p.stock === 0 ? 'font-bold text-red-600' : 'text-orange-600'}>{p.stock} left</span></Link>)}
          {!d.lowStock.length && <p className="text-sm text-slate-500">All products are well stocked.</p>}</div></div>
    </div>
  );
}
