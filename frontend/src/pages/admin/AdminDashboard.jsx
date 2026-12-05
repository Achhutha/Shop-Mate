import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  DollarSign,
  ShoppingBag,
  Package,
  Users,
  TrendingUp,
  Download,
  ArrowUpRight,
  AlertTriangle,
  Search,
  Eye,
  Plus,
  Sparkles,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import api, { errMsg } from '../../services/api';
import useFetch from '../../hooks/useFetch';
import { Spinner, ErrorBox } from '../../components/ui';
import { money, dateFmt } from '../../utils/helpers';

const PIE_COLORS = ['#8b5cf6', '#6366f1', '#ec4899', '#14b8a6', '#f59e0b', '#3b82f6'];

const ORDER_BADGE_STYLES = {
  Completed: 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30',
  Delivered: 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30',
  Pending: 'bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30',
  Shipped: 'bg-violet-500/15 text-violet-300 ring-1 ring-violet-500/30',
  Processing: 'bg-indigo-500/15 text-indigo-300 ring-1 ring-indigo-500/30',
  Confirmed: 'bg-sky-500/15 text-sky-300 ring-1 ring-sky-500/30',
  Cancelled: 'bg-rose-500/15 text-rose-300 ring-1 ring-rose-500/30',
};

function FulfillmentRing({ percentage, delivered, total }) {
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percentage));
  const strokeDashoffset = circumference - (clamped / 100) * circumference;

  return (
    <div className="card relative overflow-hidden border-white/10 bg-[#13152b] p-5 text-slate-100 ring-1 ring-violet-500/20">
      <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-violet-600/20 blur-2xl" />
      <div className="flex items-center justify-between gap-4">
        <div>
          <span className="badge bg-violet-500/15 text-violet-300 ring-1 ring-violet-500/30">
            Store Health
          </span>
          <h3 className="mt-2 text-sm font-medium text-slate-400">Fulfillment Rate</h3>
          <p className="mt-1 text-2xl font-bold text-white">{clamped}%</p>
          <p className="mt-1 text-xs text-slate-400">
            {delivered} of {total} orders delivered
          </p>
        </div>
        <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
          <svg className="h-28 w-28 -rotate-90" viewBox="0 0 110 110">
            <defs>
              <linearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#a78bfa" />
                <stop offset="100%" stopColor="#7c3aed" />
              </linearGradient>
            </defs>
            <circle
              cx="55"
              cy="55"
              r={radius}
              fill="none"
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="10"
            />
            <circle
              cx="55"
              cy="55"
              r={radius}
              fill="none"
              stroke="url(#ringGrad)"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-all duration-700"
            />
          </svg>
          <div className="absolute flex flex-col items-center">
            <CheckCircle2 className="h-4 w-4 text-violet-400" />
            <span className="mt-0.5 text-xs font-semibold text-slate-200">{clamped}%</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function RevenueTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-xl border border-white/10 bg-[#090a14]/95 px-3.5 py-2.5 text-xs shadow-xl ring-1 ring-violet-500/20 backdrop-blur">
      <p className="font-semibold text-violet-300">{label}</p>
      <p className="mt-1 text-sm font-bold text-white">{money(item.revenue)}</p>
      <p className="text-slate-400">{item.orders} orders</p>
    </div>
  );
}

function CategoryTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const item = payload[0];
  return (
    <div className="rounded-xl border border-white/10 bg-[#090a14]/95 px-3 py-2 text-xs shadow-xl ring-1 ring-violet-500/20 backdrop-blur">
      <p className="font-semibold text-white">{item.name}</p>
      <p className="text-violet-300">{item.value} products</p>
    </div>
  );
}

export default function AdminDashboard() {
  const { data: d, loading, error } = useFetch('/admin/stats');
  const { data: productsData } = useFetch('/admin/products');
  const [orderSearch, setOrderSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  const monthlyData = useMemo(() => {
    if (!d?.monthly?.length) return [];
    return d.monthly.map((m) => ({
      ...m,
      shortLabel: m.label.slice(2),
    }));
  }, [d]);

  const revenueGrowth = useMemo(() => {
    if (!d?.monthly || d.monthly.length < 2) return null;
    const prev = d.monthly[d.monthly.length - 2]?.revenue || 0;
    const curr = d.monthly[d.monthly.length - 1]?.revenue || 0;
    if (prev === 0) return curr > 0 ? 100 : 0;
    return Math.round(((curr - prev) / prev) * 100);
  }, [d]);

  const categoryData = useMemo(() => {
    const list = productsData?.products || [];
    if (!list.length) return [];
    const counts = new Map();
    for (const p of list) {
      const catName = p.category?.name || 'Uncategorized';
      counts.set(catName, (counts.get(catName) || 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);
  }, [productsData]);

  const filteredOrders = useMemo(() => {
    const recent = d?.recent || [];
    const q = orderSearch.trim().toLowerCase();
    return recent.filter((o) => {
      const matchesStatus = statusFilter === 'All' || o.status === statusFilter;
      const matchesQuery =
        !q ||
        o._id.toLowerCase().includes(q) ||
        (o.user?.name || '').toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [d, orderSearch, statusFilter]);

  if (loading) return <Spinner />;
  if (error) return <ErrorBox msg={error} />;

  const fulfillmentRate = d.orders > 0 ? Math.round((d.delivered / d.orders) * 100) : 0;

  const exportCsv = async () => {
    try {
      const r = await api.get('/admin/reports/sales.csv', { responseType: 'blob' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(r.data);
      a.download = 'sales-report.csv';
      a.click();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  const statCards = [
    {
      title: 'Total Revenue',
      value: money(d.revenue),
      icon: DollarSign,
      delta: revenueGrowth !== null ? `${revenueGrowth >= 0 ? '+' : ''}${revenueGrowth}% vs last mo` : 'Live total',
      positive: revenueGrowth === null || revenueGrowth >= 0,
      glow: 'from-violet-600/20 to-indigo-600/5',
      iconBg: 'bg-violet-600/20 text-violet-300 ring-1 ring-violet-500/30',
    },
    {
      title: 'Total Orders',
      value: d.orders,
      icon: ShoppingBag,
      delta: `${d.pending} pending`,
      positive: true,
      glow: 'from-indigo-600/20 to-violet-600/5',
      iconBg: 'bg-indigo-600/20 text-indigo-300 ring-1 ring-indigo-500/30',
    },
    {
      title: 'Active Products',
      value: d.products,
      icon: Package,
      delta: `${d.lowStock.length} low stock`,
      positive: d.lowStock.length === 0,
      glow: 'from-fuchsia-600/20 to-violet-600/5',
      iconBg: 'bg-fuchsia-600/20 text-fuchsia-300 ring-1 ring-fuchsia-500/30',
    },
    {
      title: 'Total Customers',
      value: d.users,
      icon: Users,
      delta: 'Registered users',
      positive: true,
      glow: 'from-emerald-600/20 to-teal-600/5',
      iconBg: 'bg-emerald-600/20 text-emerald-300 ring-1 ring-emerald-500/30',
    },
  ];

  return (
    <div className="min-h-screen space-y-6 rounded-2xl bg-[#090a14] p-4 text-slate-100 ring-1 ring-white/10 sm:p-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-600/10 px-3 py-1 text-xs font-medium text-violet-300">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Shop-Mate Analytics</span>
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Admin Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Real-time store revenue, fulfillment health, and inventory overview.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/admin/products/new"
            className="btn border border-white/10 bg-white/5 text-slate-200 hover:bg-white/10"
          >
            <Plus className="h-4 w-4 text-violet-400" />
            <span>Add Product</span>
          </Link>
          <button
            type="button"
            onClick={exportCsv}
            className="btn-primary shadow-lg shadow-violet-600/25 ring-1 ring-violet-400/30"
          >
            <Download className="h-4 w-4" />
            <span>Export Sales CSV</span>
          </button>
        </div>
      </div>

      {/* Store Performance Metrics Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {statCards.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="card relative overflow-hidden border-white/10 bg-[#13152b] p-5 text-slate-100 ring-1 ring-violet-500/15 transition hover:ring-violet-500/40"
            >
              <div className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${item.glow} opacity-60`} />
              <div className="relative flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                    {item.title}
                  </p>
                  <p className="mt-2 text-2xl font-bold text-white">{item.value}</p>
                </div>
                <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${item.iconBg}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
              <div className="relative mt-4 flex items-center gap-1.5">
                <span
                  className={`badge inline-flex items-center gap-1 ${
                    item.positive
                      ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30'
                      : 'bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30'
                  }`}
                >
                  <TrendingUp className="h-3 w-3" />
                  {item.delta}
                </span>
              </div>
            </div>
          );
        })}

        <FulfillmentRing
          percentage={fulfillmentRate}
          delivered={d.delivered}
          total={d.orders}
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Sales & Revenue Trends AreaChart */}
        <div className="card border-white/10 bg-[#13152b] p-5 text-slate-100 ring-1 ring-violet-500/20 lg:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-white">Sales & Revenue Trends</h2>
              <p className="text-xs text-slate-400">Monthly revenue performance (last 12 months)</p>
            </div>
            <span className="badge bg-violet-600/20 text-violet-300 ring-1 ring-violet-500/30">
              {monthlyData.length} months tracked
            </span>
          </div>

          {monthlyData.length === 0 ? (
            <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-white/10 text-sm text-slate-400">
              No sales data recorded yet.
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="violetRevenueFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.45} />
                      <stop offset="95%" stopColor="#7c3aed" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis
                    dataKey="shortLabel"
                    stroke="#94a3b8"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="#94a3b8"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : v)}
                  />
                  <Tooltip content={<RevenueTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="#8b5cf6"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#violetRevenueFill)"
                    activeDot={{ r: 5, fill: '#a78bfa', stroke: '#090a14', strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Category Distribution Donut Chart */}
        <div className="card border-white/10 bg-[#13152b] p-5 text-slate-100 ring-1 ring-violet-500/20">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-white">Catalog by Category</h2>
            <p className="text-xs text-slate-400">Product distribution across top categories</p>
          </div>

          {categoryData.length === 0 ? (
            <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-white/10 text-sm text-slate-400">
              No category data available.
            </div>
          ) : (
            <>
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={4}
                      stroke="none"
                    >
                      {categoryData.map((entry, idx) => (
                        <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip content={<CategoryTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {categoryData.map((entry, idx) => (
                  <div
                    key={entry.name}
                    className="flex items-center justify-between rounded-lg border border-white/5 bg-white/[0.03] px-2.5 py-1.5 text-xs"
                  >
                    <span className="flex items-center gap-2 truncate text-slate-300">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                      />
                      <span className="truncate">{entry.name}</span>
                    </span>
                    <span className="font-semibold text-white">{entry.value}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Recent Orders & Low Stock Grid */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Recent Orders Table */}
        <div className="card border-white/10 bg-[#13152b] p-5 text-slate-100 ring-1 ring-violet-500/20 xl:col-span-2">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-white">Recent Orders</h2>
              <p className="text-xs text-slate-400">Latest customer transactions and fulfillment status</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="Filter by ID or customer..."
                  className="input h-9 w-48 border-white/10 bg-[#090a14] pl-8 text-xs text-white placeholder-slate-500"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="input h-9 w-auto border-white/10 bg-[#090a14] text-xs text-slate-200"
                aria-label="Filter order status"
              >
                <option value="All">All Statuses</option>
                <option value="Pending">Pending</option>
                <option value="Confirmed">Confirmed</option>
                <option value="Processing">Processing</option>
                <option value="Shipped">Shipped</option>
                <option value="Delivered">Delivered</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-white/10">
                  <th className="th text-slate-400">Order</th>
                  <th className="th text-slate-400">Customer</th>
                  <th className="th text-slate-400">Date</th>
                  <th className="th text-slate-400">Amount</th>
                  <th className="th text-slate-400">Status</th>
                  <th className="th text-right text-slate-400">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredOrders.map((o) => {
                  const badgeStyle =
                    ORDER_BADGE_STYLES[o.status] ||
                    'bg-slate-500/15 text-slate-300 ring-1 ring-slate-500/30';
                  return (
                    <tr key={o._id} className="transition hover:bg-white/[0.03]">
                      <td className="td font-mono text-xs font-semibold text-violet-300">
                        #{o._id.slice(-6).toUpperCase()}
                      </td>
                      <td className="td text-slate-200">{o.user?.name || 'Guest'}</td>
                      <td className="td text-xs text-slate-400">{dateFmt(o.createdAt)}</td>
                      <td className="td font-semibold text-white">{money(o.total)}</td>
                      <td className="td">
                        <span className={`badge ${badgeStyle}`}>{o.status}</span>
                      </td>
                      <td className="td text-right">
                        <Link
                          to="/admin/orders"
                          className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-medium text-slate-200 transition hover:border-violet-500/40 hover:bg-violet-600/20 hover:text-white"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Manage</span>
                        </Link>
                      </td>
                    </tr>
                  );
                })}
                {filteredOrders.length === 0 && (
                  <tr>
                    <td colSpan={6} className="td py-8 text-center text-slate-400">
                      No matching orders found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Low-Stock Inventory Alerts */}
        <div className="card border-white/10 bg-[#13152b] p-5 text-slate-100 ring-1 ring-violet-500/20">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-white">Low-Stock Alerts</h2>
              <p className="text-xs text-slate-400">Products with 5 or fewer units left</p>
            </div>
            <span className="badge bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30">
              {d.lowStock.length} items
            </span>
          </div>

          {d.lowStock.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/10 py-10 text-center">
              <CheckCircle2 className="h-8 w-8 text-emerald-400" />
              <p className="mt-2 text-sm font-medium text-slate-200">Inventory healthy</p>
              <p className="text-xs text-slate-400">All products are well stocked.</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {d.lowStock.map((p) => (
                <Link
                  key={p._id}
                  to={`/admin/products/${p._id}/edit`}
                  className="flex items-center justify-between rounded-xl border border-white/5 bg-white/[0.03] px-3.5 py-2.5 transition hover:border-violet-500/40 hover:bg-violet-600/10"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    {p.stock === 0 ? (
                      <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
                    ) : (
                      <Clock className="h-4 w-4 shrink-0 text-amber-400" />
                    )}
                    <span className="truncate text-sm font-medium text-slate-200">{p.name}</span>
                  </div>
                  <div className="ml-3 flex shrink-0 items-center gap-2">
                    <span
                      className={`badge ${
                        p.stock === 0
                          ? 'bg-rose-500/15 text-rose-300 ring-1 ring-rose-500/30'
                          : 'bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30'
                      }`}
                    >
                      {p.stock === 0 ? 'Out of stock' : `${p.stock} left`}
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
