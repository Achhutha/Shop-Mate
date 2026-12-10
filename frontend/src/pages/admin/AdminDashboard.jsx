import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import gsap from 'gsap';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  ComposedChart,
  Line,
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
  Download,
  ArrowUpRight,
  AlertTriangle,
  Search,
  Eye,
  Plus,
  Sparkles,
  CheckCircle2,
  Clock,
  Terminal,
  Send,
} from 'lucide-react';
import api, { errMsg, runAiAdminQuery } from '../../services/api';
import useFetch from '../../hooks/useFetch';
import { useTheme } from '../../context/ThemeContext';
import { Spinner, ErrorBox } from '../../components/ui';
import { money, dateFmt } from '../../utils/helpers';
import { HomeActionButton, HOME_CLIP_SHAPES } from '../../components/home/HomeActionButton';
import {
  CommandPanel,
  CommandStatTile,
  CommandStatusBadge,
  CommandChartTooltip,
  hudInputCls,
} from '../../components/CommandHUD';

const PIE_COLORS = ['#22d3ee', '#8b5cf6', '#34d399', '#f59e0b', '#f472b6', '#38bdf8'];

export default function AdminDashboard() {
  const { isDark } = useTheme();
  const { data: d, loading, error } = useFetch('/admin/stats');
  const { data: analytics } = useFetch('/admin/analytics');
  const { data: productsData } = useFetch('/admin/products');
  const { data: ordersData } = useFetch('/admin/orders');
  const [orderSearch, setOrderSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [cmdPrompt, setCmdPrompt] = useState('');
  const [cmdLoading, setCmdLoading] = useState(false);
  const [cmdResult, setCmdResult] = useState(null);
  const rootRef = useRef(null);

  useEffect(() => {
    if (loading || !rootRef.current) return undefined;
    const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (prefersReducedMotion) return undefined;

    const ctx = gsap.context(() => {
      gsap.from('.dash-kpi', {
        y: 16,
        opacity: 0,
        duration: 0.5,
        stagger: 0.08,
        ease: 'power3.out',
      });
    }, rootRef);
    return () => ctx.revert();
  }, [loading]);

  const monthlyData = useMemo(() => {
    if (!d?.monthly?.length) return [];
    return d.monthly.map((m) => ({
      ...m,
      shortLabel: m.label.slice(2),
      avgOrder: m.orders > 0 ? Math.round(m.revenue / m.orders) : 0,
    }));
  }, [d]);

  const revenueGrowth = useMemo(() => {
    if (!d?.monthly || d.monthly.length < 2) return null;
    const prev = d.monthly[d.monthly.length - 2]?.revenue || 0;
    const curr = d.monthly[d.monthly.length - 1]?.revenue || 0;
    if (prev === 0) return curr > 0 ? 100 : 0;
    return Math.round(((curr - prev) / prev) * 100);
  }, [d]);

  const fulfillmentBreakdown = useMemo(() => {
    const all = ordersData?.orders || d?.recent || [];
    const completed = all.filter((o) => o.status === 'Delivered' || o.status === 'Completed').length;
    const cancelled = all.filter((o) => o.status === 'Cancelled').length;
    const active = Math.max(0, all.length - completed - cancelled);
    return [
      { name: 'Completed', count: completed, fill: '#34d399' },
      { name: 'Active', count: active, fill: '#22d3ee' },
      { name: 'Cancelled', count: cancelled, fill: '#f472b6' },
    ];
  }, [ordersData, d]);

  const categoryData = useMemo(() => {
    const list = productsData?.products || [];
    if (!list.length) return [];
    const counts = new Map();
    for (const p of list) {
      const catName = p.category?.name || 'Uncategorized';
      const entry = counts.get(catName) || { name: catName, value: 0, stockValue: 0 };
      entry.value += 1;
      entry.stockValue += (p.finalPrice || p.price || 0) * Math.max(1, p.stock || 0);
      counts.set(catName, entry);
    }
    return Array.from(counts.values())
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

  const demandChartData = useMemo(() => {
    const list = analytics?.demandVsStock || [];
    return list.slice(0, 8).map((item) => ({
      name: item.name.length > 14 ? `${item.name.slice(0, 14)}…` : item.name,
      stock: item.availableStock ?? item.stock,
      sold: item.sold || 0,
      pressureStatus: item.pressureStatus,
    }));
  }, [analytics]);

  const categoryPerfData = useMemo(() => {
    const list = analytics?.categoryPerformance || [];
    return list.slice(0, 8).map((c) => ({
      name: c.name.length > 12 ? `${c.name.slice(0, 12)}…` : c.name,
      revenue: c.revenue || 0,
      unitsSold: c.unitsSold || 0,
      skus: c.activeSkuCount || 0,
    }));
  }, [analytics]);

  const executeAdminQuery = async (text) => {
    const q = (text ?? cmdPrompt).trim();
    if (q.length < 2) {
      toast.info('Enter a command query (at least 2 characters)');
      return;
    }
    setCmdPrompt(q);
    setCmdLoading(true);
    try {
      const res = await runAiAdminQuery({ prompt: q });
      setCmdResult(res);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setCmdLoading(false);
    }
  };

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
      toast.success('Sales snapshot exported');
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  return (
    <div ref={rootRef} className="space-y-6">
      {/* Header */}
      <CommandPanel variant="cyan" isDark={isDark} innerClassName="p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-cyan-400">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Command Telemetry Overview</span>
            </div>
            <h1 className={`mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
              Admin Dashboard
            </h1>
            <p className={`mt-1 text-xs sm:text-sm ${isDark ? 'text-violet-200/80' : 'text-indigo-700/80'}`}>
              Real-time revenue velocity, fulfillment health, and category share analytics.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <HomeActionButton to="/admin/products/new" shape="angledRight" variant="violet" size="sm" isDark={isDark}>
              <Plus className="h-4 w-4" />
              <span>Deploy Product</span>
            </HomeActionButton>
            <HomeActionButton type="button" onClick={exportCsv} shape="chamferedHex" variant="emerald" size="sm" isDark={isDark}>
              <Download className="h-4 w-4" />
              <span>Export Snapshot</span>
            </HomeActionButton>
          </div>
        </div>
      </CommandPanel>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <div className="dash-kpi">
          <CommandStatTile
            label="Total Revenue"
            value={money(d.revenue)}
            sub={revenueGrowth !== null ? `${revenueGrowth >= 0 ? '+' : ''}${revenueGrowth}% vs last mo` : 'Live total'}
            icon={DollarSign}
            variant="cyan"
            isDark={isDark}
          />
        </div>
        <div className="dash-kpi">
          <CommandStatTile
            label="Total Orders"
            value={d.orders}
            sub={`${d.pending} pending`}
            icon={ShoppingBag}
            variant="violet"
            isDark={isDark}
          />
        </div>
        <div className="dash-kpi">
          <CommandStatTile
            label="Active Products"
            value={d.products}
            sub={`${d.lowStock.length} low stock`}
            icon={Package}
            variant={d.lowStock.length > 0 ? 'amber' : 'emerald'}
            isDark={isDark}
          />
        </div>
        <div className="dash-kpi">
          <CommandStatTile
            label="Total Customers"
            value={d.users}
            sub="Registered operators"
            icon={Users}
            variant="emerald"
            isDark={isDark}
          />
        </div>
        <div className="dash-kpi">
          <CommandStatTile
            label="Fulfillment Rate"
            value={`${fulfillmentRate}%`}
            sub={`${d.delivered} of ${d.orders} delivered`}
            icon={CheckCircle2}
            variant="rose"
            isDark={isDark}
          />
        </div>
      </div>

      {/* 3 Interactive Recharts Graphs */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* 1) Revenue & Order Value Trend Chart */}
        <CommandPanel variant="cyan" isDark={isDark} className="lg:col-span-2" innerClassName="p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className={`text-base font-extrabold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
                Revenue &amp; Order Value Trend
              </h2>
              <p className={`text-xs ${isDark ? 'text-violet-200/75' : 'text-indigo-700/80'}`}>
                Monthly revenue &amp; average order value (last 12 months)
              </p>
            </div>
            <CommandStatusBadge value={`${monthlyData.length} Months`} isDark={isDark} />
          </div>

          {monthlyData.length === 0 ? (
            <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-cyan-400/20 text-sm opacity-70">
              No sales data recorded yet.
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="cmdRevFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.45} />
                      <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? 'rgba(34,211,238,0.1)' : 'rgba(99,102,241,0.12)'} vertical={false} />
                  <XAxis dataKey="shortLabel" stroke={isDark ? '#a5f3fc' : '#312e81'} fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis
                    stroke={isDark ? '#c4b5fd' : '#4338ca'}
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : v)}
                  />
                  <Tooltip content={<CommandChartTooltip formatter={(v) => money(v)} />} />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    name="Revenue"
                    stroke="#22d3ee"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#cmdRevFill)"
                    activeDot={{ r: 5, fill: '#22d3ee', stroke: '#060712', strokeWidth: 2 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="avgOrder"
                    name="Avg Order"
                    stroke="#a78bfa"
                    strokeWidth={2}
                    fillOpacity={0}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </CommandPanel>

        {/* 2) Order Fulfillment Breakdown */}
        <CommandPanel variant="emerald" isDark={isDark} innerClassName="p-5 flex flex-col justify-between">
          <div>
            <h2 className={`text-base font-extrabold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
              Order Fulfillment Breakdown
            </h2>
            <p className={`text-xs ${isDark ? 'text-violet-200/75' : 'text-indigo-700/80'}`}>
              Completed vs. Active vs. Cancelled dispatches
            </p>
          </div>

          <div className="my-3 h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={fulfillmentBreakdown} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <XAxis dataKey="name" stroke={isDark ? '#a5f3fc' : '#312e81'} fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke={isDark ? '#c4b5fd' : '#4338ca'} fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip content={<CommandChartTooltip />} />
                <Bar dataKey="count" name="Orders" radius={[6, 6, 0, 0]}>
                  {fulfillmentBreakdown.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            {fulfillmentBreakdown.map((b) => (
              <div
                key={b.name}
                className={`rounded-lg border px-2 py-1.5 ${
                  isDark ? 'border-cyan-400/15 bg-slate-900/60' : 'border-indigo-200 bg-indigo-50/70'
                }`}
              >
                <div className="text-[10px] uppercase opacity-75">{b.name}</div>
                <div className="font-extrabold" style={{ color: b.fill }}>{b.count}</div>
              </div>
            ))}
          </div>
        </CommandPanel>
      </div>

      {/* 3) Category Revenue & Deal Share + Recent Orders + Low Stock */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Category Share Chart */}
        <CommandPanel variant="violet" isDark={isDark} innerClassName="p-5">
          <div className="mb-3">
            <h2 className={`text-base font-extrabold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
              Category Revenue &amp; Deal Share
            </h2>
            <p className={`text-xs ${isDark ? 'text-violet-200/75' : 'text-indigo-700/80'}`}>
              Product count &amp; inventory share across top categories
            </p>
          </div>

          {categoryData.length === 0 ? (
            <div className="flex h-56 items-center justify-center rounded-xl border border-dashed border-cyan-400/20 text-sm opacity-70">
              No category telemetry yet.
            </div>
          ) : (
            <>
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={74}
                      paddingAngle={4}
                      stroke="none"
                    >
                      {categoryData.map((entry, idx) => (
                        <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip content={<CommandChartTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {categoryData.map((entry, idx) => (
                  <div
                    key={entry.name}
                    className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs ${
                      isDark ? 'border-cyan-400/15 bg-slate-900/60' : 'border-indigo-200 bg-indigo-50/70'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }} />
                      <span className="truncate">{entry.name}</span>
                    </span>
                    <span className="font-bold">{entry.value}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </CommandPanel>

        {/* Recent Orders */}
        <CommandPanel variant="cyan" isDark={isDark} innerClassName="p-5">
          <div className="mb-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <h2 className={`text-base font-extrabold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
              Recent Orders
            </h2>
            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-cyan-400" />
                <input
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="ID or customer..."
                  className={hudInputCls(isDark, 'h-8 w-36 pl-8 text-xs')}
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className={hudInputCls(isDark, 'h-8 w-auto text-xs')}
                aria-label="Filter order status"
              >
                <option value="All">All</option>
                <option value="Pending">Pending</option>
                <option value="Confirmed">Confirmed</option>
                <option value="Processing">Processing</option>
                <option value="Shipped">Shipped</option>
                <option value="Delivered">Delivered</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>
          </div>

          <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
            {filteredOrders.map((o) => (
              <div
                key={o._id}
                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs ${
                  isDark ? 'border-cyan-400/15 bg-slate-900/60' : 'border-indigo-200 bg-indigo-50/50'
                }`}
              >
                <div className="min-w-0">
                  <div className="font-mono font-bold text-cyan-400">#{o._id.slice(-6).toUpperCase()}</div>
                  <div className="truncate opacity-80">{o.user?.name || 'Guest'} · {dateFmt(o.createdAt)}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold">{money(o.total)}</span>
                  <CommandStatusBadge value={o.status} isDark={isDark} />
                  <Link
                    to="/admin/orders"
                    style={{ clipPath: HOME_CLIP_SHAPES.skewTrigger }}
                    className="border border-cyan-400/35 bg-cyan-500/10 p-1.5 text-cyan-300 hover:bg-cyan-500/20"
                    title="Manage Order"
                  >
                    <Eye className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            ))}
            {filteredOrders.length === 0 && (
              <p className="py-8 text-center text-xs opacity-70">No matching orders found.</p>
            )}
          </div>
        </CommandPanel>

        {/* Low-Stock Alerts */}
        <CommandPanel variant="amber" isDark={isDark} innerClassName="p-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className={`text-base font-extrabold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
                Low-Stock Alerts
              </h2>
              <p className={`text-xs ${isDark ? 'text-violet-200/75' : 'text-indigo-700/80'}`}>
                5 or fewer units remaining
              </p>
            </div>
            <CommandStatusBadge value={`${d.lowStock.length} Items`} isDark={isDark} />
          </div>

          {d.lowStock.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-emerald-400/25 py-10 text-center">
              <CheckCircle2 className="h-8 w-8 text-emerald-400" />
              <p className="mt-2 text-sm font-bold text-emerald-300">Inventory Nominal</p>
            </div>
          ) : (
            <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {d.lowStock.map((p) => (
                <Link
                  key={p._id}
                  to={`/admin/products/${p._id}/edit`}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-xs transition ${
                    isDark
                      ? 'border-cyan-400/15 bg-slate-900/60 hover:border-cyan-400/45'
                      : 'border-indigo-200 bg-indigo-50/50 hover:border-indigo-400'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    {p.stock === 0 ? (
                      <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
                    ) : (
                      <Clock className="h-4 w-4 shrink-0 text-amber-400" />
                    )}
                    <span className="truncate font-semibold">{p.name}</span>
                  </div>
                  <div className="ml-2 flex shrink-0 items-center gap-2">
                    <CommandStatusBadge value={p.stock === 0 ? 'Blocked' : `${p.stock} Left`} isDark={isDark} />
                    <ArrowUpRight className="h-3.5 w-3.5 opacity-70" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CommandPanel>
      </div>

      {/* AI Command Query Console */}
      <CommandPanel variant="violet" isDark={isDark} innerClassName="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-violet-300">
              <Terminal className="h-3.5 w-3.5 text-cyan-400" />
              <span>AI Command Query Console</span>
            </div>
            <h2 className={`mt-1 text-base font-extrabold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
              Natural-Language Read-Only Store Intelligence
            </h2>
          </div>
          {cmdResult && (
            <CommandStatusBadge
              value={`${cmdResult.mode === 'ai' ? 'AI' : 'Heuristic'} · ${cmdResult.count} ${cmdResult.resource}`}
              isDark={isDark}
            />
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            executeAdminQuery(cmdPrompt);
          }}
          className="mt-4 flex flex-col gap-2.5 sm:flex-row"
        >
          <input
            value={cmdPrompt}
            onChange={(e) => setCmdPrompt(e.target.value)}
            placeholder="Ask e.g. 'Show low stock items under ₹1500' or 'Cancelled orders this month'..."
            className={hudInputCls(isDark, 'flex-1')}
          />
          <HomeActionButton type="submit" disabled={cmdLoading} shape="angledRight" variant="cyan" size="sm" isDark={isDark}>
            <Send className="h-3.5 w-3.5" />
            <span>{cmdLoading ? 'Querying...' : 'Run Command'}</span>
          </HomeActionButton>
        </form>

        <div className="mt-3 flex flex-wrap gap-2">
          {[
            'Show low stock items under ₹1500',
            'Cancelled orders this month',
            'Products with highest discount',
            'Active coupons',
          ].map((chip) => (
            <HomeActionButton
              key={chip}
              type="button"
              shape="skewTrigger"
              variant="violet"
              size="xs"
              isDark={isDark}
              onClick={() => executeAdminQuery(chip)}
            >
              <span>{chip}</span>
            </HomeActionButton>
          ))}
        </div>

        {cmdResult && (
          <div className="mt-4 space-y-2 border-t border-cyan-400/20 pt-3">
            <p className={`text-xs font-semibold ${isDark ? 'text-cyan-200' : 'text-indigo-900'}`}>
              {cmdResult.summary}
            </p>
            {cmdResult.records?.length > 0 && (
              <div className="grid max-h-56 gap-2 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
                {cmdResult.records.slice(0, 12).map((rec, idx) => (
                  <div
                    key={rec._id || idx}
                    className={`rounded-lg border px-3 py-2 text-xs ${
                      isDark ? 'border-cyan-400/20 bg-slate-900/70' : 'border-indigo-200 bg-indigo-50/70'
                    }`}
                  >
                    <div className="truncate font-bold text-cyan-300">
                      {rec.name || rec.code || rec.customer || `#${String(rec._id || idx).slice(-6)}`}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center justify-between gap-1 opacity-85">
                      {rec.finalPrice !== undefined && <span>{money(rec.finalPrice)} · Stock: {rec.stock}</span>}
                      {rec.total !== undefined && <span>{money(rec.total)} · {rec.status}</span>}
                      {rec.percent !== undefined && <span>{rec.percent}% off · Min {money(rec.minOrder || 0)}</span>}
                      {rec.email && rec.total === undefined && <span className="truncate">{rec.email}</span>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </CommandPanel>

      {/* Demand vs Stock Pressure Matrix & Category Revenue Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <CommandPanel variant="amber" isDark={isDark} innerClassName="p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className={`text-base font-extrabold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
                Demand vs. Stock Pressure Matrix
              </h2>
              <p className={`text-xs ${isDark ? 'text-violet-200/75' : 'text-indigo-700/80'}`}>
                Available inventory vs. units sold across top SKUs
              </p>
            </div>
            <CommandStatusBadge value={`${demandChartData.length} SKUs`} isDark={isDark} />
          </div>
          {demandChartData.length === 0 ? (
            <div className="flex h-60 items-center justify-center rounded-xl border border-dashed border-cyan-400/20 text-sm opacity-70">
              No product demand telemetry yet.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={demandChartData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? 'rgba(34,211,238,0.1)' : 'rgba(99,102,241,0.12)'} vertical={false} />
                  <XAxis dataKey="name" stroke={isDark ? '#a5f3fc' : '#312e81'} fontSize={10} tickLine={false} axisLine={false} />
                  <YAxis stroke={isDark ? '#c4b5fd' : '#4338ca'} fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                  <Tooltip content={<CommandChartTooltip />} />
                  <Bar dataKey="stock" name="Available Stock" fill="#22d3ee" radius={[6, 6, 0, 0]} />
                  <Line type="monotone" dataKey="sold" name="Units Sold" stroke="#fbbf24" strokeWidth={2.5} dot={{ r: 4, fill: '#fbbf24' }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}
        </CommandPanel>

        <CommandPanel variant="emerald" isDark={isDark} innerClassName="p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className={`text-base font-extrabold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
                Category Revenue &amp; Velocity Breakdown
              </h2>
              <p className={`text-xs ${isDark ? 'text-violet-200/75' : 'text-indigo-700/80'}`}>
                Live revenue &amp; unit throughput grouped by category
              </p>
            </div>
            <CommandStatusBadge value={`${categoryPerfData.length} Categories`} isDark={isDark} />
          </div>
          {categoryPerfData.length === 0 ? (
            <div className="flex h-60 items-center justify-center rounded-xl border border-dashed border-cyan-400/20 text-sm opacity-70">
              No category revenue telemetry yet.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryPerfData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? 'rgba(34,211,238,0.1)' : 'rgba(99,102,241,0.12)'} vertical={false} />
                  <XAxis dataKey="name" stroke={isDark ? '#a5f3fc' : '#312e81'} fontSize={10} tickLine={false} axisLine={false} />
                  <YAxis stroke={isDark ? '#c4b5fd' : '#4338ca'} fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : v)} />
                  <Tooltip content={<CommandChartTooltip formatter={(v, name) => (name === 'Revenue' ? money(v) : v)} />} />
                  <Bar dataKey="revenue" name="Revenue" fill="#34d399" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CommandPanel>
      </div>
    </div>
  );
}
