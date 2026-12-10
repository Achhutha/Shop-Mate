import { useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import {
  ResponsiveContainer,
  ComposedChart,
  BarChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts';
import {
  Users,
  ClipboardList,
  Eye,
  Pencil,
  ShieldBan,
  ShieldCheck,
  Trash2,
  X,
  Truck,
  Sparkles,
  ShieldAlert,
} from 'lucide-react';
import api, { errMsg, getAiOrderRisk } from '../../services/api';
import useFetch from '../../hooks/useFetch';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { Spinner } from '../../components/ui';
import { money, dateFmt } from '../../utils/helpers';
import { Badge } from '../Orders';
import { HomeActionButton } from '../../components/home/HomeActionButton';
import {
  CommandPanel,
  CommandStatTile,
  CommandStatusBadge,
  CommandChartTooltip,
  CommandDataTable,
  hudInputCls,
  hudLabelCls,
} from '../../components/CommandHUD';

export function AdminUsers() {
  const { isDark } = useTheme();
  const [q, setQ] = useState('');
  const { data, loading, reload } = useFetch('/admin/users', { q });
  const { user: me } = useAuth();
  const [detail, setDetail] = useState(null);
  const [edit, setEdit] = useState(null);

  const act = async (fn) => {
    try {
      await fn();
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  const view = async (u) => {
    try {
      setDetail((await api.get(`/admin/users/${u._id}`)).data);
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  const users = data?.users || [];

  const userActivityChart = useMemo(() => {
    const active = users.filter((u) => !u.isBlocked && u.isVerified).length;
    const unverified = users.filter((u) => !u.isBlocked && !u.isVerified).length;
    const blocked = users.filter((u) => u.isBlocked).length;
    const admins = users.filter((u) => u.role === 'admin').length;
    return [
      { group: 'Active', count: active, fill: '#34d399' },
      { group: 'Unverified', count: unverified, fill: '#fbbf24' },
      { group: 'Blocked', count: blocked, fill: '#f472b6' },
      { group: 'Admins', count: admins, fill: '#22d3ee' },
    ];
  }, [users]);

  const columns = useMemo(
    () => [
      {
        accessorKey: 'name',
        header: 'Operator',
        cell: ({ row }) => {
          const u = row.original;
          return (
            <div className="flex items-center gap-2 font-semibold">
              <span>{u.name}</span>
              {u.role === 'admin' && <CommandStatusBadge value="Featured" isDark={isDark} />}
              {u._id === me._id && <span className="text-[11px] opacity-60">(you)</span>}
            </div>
          );
        },
      },
      { accessorKey: 'email', header: 'Email' },
      { accessorKey: 'phone', header: 'Phone' },
      {
        accessorKey: 'createdAt',
        header: 'Joined',
        cell: ({ row }) => <span className="text-xs opacity-80">{dateFmt(row.original.createdAt)}</span>,
      },
      {
        id: 'status',
        header: 'Status',
        cell: ({ row }) => {
          const u = row.original;
          const label = u.isBlocked ? 'Blocked' : u.isVerified ? 'Active' : 'Unverified';
          return <CommandStatusBadge value={label} isDark={isDark} />;
        },
      },
      {
        id: 'actions',
        header: 'Actions',
        enableSorting: false,
        cell: ({ row }) => {
          const u = row.original;
          return (
            <div className="flex flex-wrap items-center gap-1.5 whitespace-nowrap">
              <HomeActionButton type="button" shape="skewTrigger" variant="cyan" size="xs" isDark={isDark} onClick={() => view(u)}>
                <Eye className="h-3 w-3" />
                <span>Inspect</span>
              </HomeActionButton>
              {u.role !== 'admin' && (
                <>
                  <HomeActionButton
                    type="button"
                    shape="skewTrigger"
                    variant="violet"
                    size="xs"
                    isDark={isDark}
                    onClick={() => setEdit({ _id: u._id, name: u.name, phone: u.phone })}
                  >
                    <Pencil className="h-3 w-3" />
                    <span>Edit</span>
                  </HomeActionButton>
                  <HomeActionButton
                    type="button"
                    shape="skewTrigger"
                    variant={u.isBlocked ? 'emerald' : 'amber'}
                    size="xs"
                    isDark={isDark}
                    onClick={() => act(() => api.patch(`/admin/users/${u._id}/block`, { blocked: !u.isBlocked }))}
                  >
                    {u.isBlocked ? <ShieldCheck className="h-3 w-3" /> : <ShieldBan className="h-3 w-3" />}
                    <span>{u.isBlocked ? 'Unblock' : 'Block'}</span>
                  </HomeActionButton>
                  <HomeActionButton
                    type="button"
                    shape="skewTrigger"
                    variant="rose"
                    size="xs"
                    isDark={isDark}
                    onClick={() =>
                      confirm('Deactivate this account? Order history is kept.') &&
                      act(() => api.delete(`/admin/users/${u._id}`))
                    }
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>Purge Entry</span>
                  </HomeActionButton>
                </>
              )}
            </div>
          );
        },
      },
    ],
    [isDark, me._id] // eslint-disable-line react-hooks/exhaustive-deps
  );

  return (
    <div className="space-y-6">
      <CommandPanel variant="cyan" isDark={isDark} innerClassName="p-5 sm:p-6">
        <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-cyan-400">
          <Users className="h-3.5 w-3.5" />
          <span>Operator Directory</span>
        </div>
        <h1 className={`mt-1 text-2xl font-extrabold sm:text-3xl ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
          Users ({users.length})
        </h1>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <CommandStatTile
            label="Active Operators"
            value={users.filter((u) => !u.isBlocked && u.isVerified).length}
            icon={ShieldCheck}
            variant="emerald"
            isDark={isDark}
          />
          <CommandStatTile
            label="Unverified"
            value={users.filter((u) => !u.isBlocked && !u.isVerified).length}
            icon={Users}
            variant="amber"
            isDark={isDark}
          />
          <CommandStatTile
            label="Blocked"
            value={users.filter((u) => u.isBlocked).length}
            icon={ShieldBan}
            variant="rose"
            isDark={isDark}
          />
        </div>
      </CommandPanel>

      {/* User Activity & Status Distribution Chart */}
      <CommandPanel variant="violet" isDark={isDark} innerClassName="p-5">
        <h2 className={`mb-3 text-base font-extrabold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
          User Activity &amp; Status Distribution
        </h2>
        <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={userActivityChart} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={isDark ? 'rgba(34,211,238,0.1)' : 'rgba(99,102,241,0.12)'} vertical={false} />
              <XAxis dataKey="group" stroke={isDark ? '#a5f3fc' : '#312e81'} fontSize={11} tickLine={false} axisLine={false} />
              <YAxis stroke={isDark ? '#c4b5fd' : '#4338ca'} fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
              <Tooltip content={<CommandChartTooltip />} />
              <Bar dataKey="count" name="Users" radius={[6, 6, 0, 0]}>
                {userActivityChart.map((entry) => (
                  <Cell key={entry.group} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CommandPanel>

      {/* Search & Table */}
      <CommandPanel variant="cyan" isDark={isDark} innerClassName="p-5 space-y-4">
        <input
          className={hudInputCls(isDark, 'max-w-sm text-xs')}
          placeholder="Search name, email, phone…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        {loading ? (
          <Spinner />
        ) : (
          <CommandDataTable data={users} columns={columns} emptyMessage="No users found." isDark={isDark} />
        )}
      </CommandPanel>

      {/* Edit Modal */}
      {edit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <CommandPanel variant="cyan" isDark={isDark} className="w-full max-w-sm" innerClassName="p-5">
            <form
              className="space-y-3"
              onSubmit={async (e) => {
                e.preventDefault();
                await act(() => api.put(`/admin/users/${edit._id}`, edit));
                setEdit(null);
              }}
            >
              <h2 className="text-base font-extrabold">Edit Operator</h2>
              <div>
                <label className={hudLabelCls(isDark)}>Name</label>
                <input className={hudInputCls(isDark)} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
              </div>
              <div>
                <label className={hudLabelCls(isDark)}>Phone</label>
                <input className={hudInputCls(isDark)} value={edit.phone} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} />
              </div>
              <div className="flex gap-2 pt-2">
                <HomeActionButton type="submit" shape="angledRight" variant="emerald" size="xs" isDark={isDark}>
                  <span>Commit Settings</span>
                </HomeActionButton>
                <HomeActionButton type="button" shape="angledLeft" variant="rose" size="xs" isDark={isDark} onClick={() => setEdit(null)}>
                  <span>Cancel</span>
                </HomeActionButton>
              </div>
            </form>
          </CommandPanel>
        </div>
      )}

      {/* User Inspector Modal */}
      {detail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <CommandPanel variant="violet" isDark={isDark} className="w-full max-w-lg" innerClassName="max-h-[85vh] overflow-y-auto p-5 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-extrabold">{detail.user.name}</h2>
                <p className="text-xs opacity-75">
                  {detail.user.email} · {detail.user.phone}
                </p>
              </div>
              <button type="button" onClick={() => setDetail(null)} aria-label="Close">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-400">
                Order History ({detail.orders.length})
              </h3>
              {detail.orders.map((o) => (
                <div
                  key={o._id}
                  className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs ${
                    isDark ? 'border-cyan-400/15 bg-slate-900/60' : 'border-indigo-200 bg-indigo-50/50'
                  }`}
                >
                  <span>
                    <b className="font-mono text-cyan-400">#{o._id.slice(-8).toUpperCase()}</b> · {dateFmt(o.createdAt)}
                  </span>
                  <span className="flex items-center gap-2 font-bold">
                    {money(o.total)} <Badge v={o.status} />
                  </span>
                </div>
              ))}
              {!detail.orders.length && <p className="text-xs opacity-70">No orders placed yet.</p>}
            </div>
            <HomeActionButton type="button" shape="angledLeft" variant="cyan" size="xs" isDark={isDark} onClick={() => setDetail(null)}>
              <span>Close Inspector</span>
            </HomeActionButton>
          </CommandPanel>
        </div>
      )}
    </div>
  );
}

const STATUSES = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];

export function AdminOrders() {
  const { isDark } = useTheme();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [payment, setPayment] = useState('');
  const { data, loading, reload } = useFetch('/admin/orders', { q, status, payment });
  const { data: riskData } = useFetch('/ai/order-risk');
  const [sel, setSel] = useState(null);

  const orders = data?.orders || [];
  const riskMap = useMemo(() => {
    const m = new Map();
    for (const r of riskData?.orders || []) {
      if (r.orderId) m.set(String(r.orderId), r);
    }
    return m;
  }, [riskData]);

  const update = async (id, body) => {
    try {
      const r = await api.put(`/admin/orders/${id}`, body);
      toast.success('Dispatch status updated');
      setSel(r.data.order);
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  const open = async (o) => {
    try {
      setSel((await api.get(`/admin/orders/${o._id}`)).data.order);
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  const statusChartData = useMemo(() => {
    return STATUSES.map((st) => {
      const matching = orders.filter((o) => o.status === st);
      const value = matching.reduce((s, o) => s + (o.total || 0), 0);
      return { status: st, count: matching.length, value };
    });
  }, [orders]);

  const columns = useMemo(
    () => [
      {
        accessorKey: '_id',
        header: 'Order ID',
        cell: ({ row }) => (
          <span className="font-mono text-xs font-bold text-cyan-400">
            #{row.original._id.slice(-8).toUpperCase()}
          </span>
        ),
      },
      {
        id: 'customer',
        accessorFn: (row) => row.user?.name || 'Guest',
        header: 'Customer',
      },
      {
        accessorKey: 'createdAt',
        header: 'Date',
        cell: ({ row }) => <span className="text-xs opacity-80">{dateFmt(row.original.createdAt)}</span>,
      },
      {
        accessorKey: 'total',
        header: 'Total',
        cell: ({ row }) => <span className="font-bold text-emerald-300">{money(row.original.total)}</span>,
      },
      {
        id: 'payment',
        header: 'Payment',
        cell: ({ row }) => {
          const o = row.original;
          return (
            <span className="inline-flex items-center gap-1.5 text-xs">
              <span>{o.paymentMethod}</span>
              <Badge v={o.paymentStatus} />
            </span>
          );
        },
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <Badge v={row.original.status} />,
      },
      {
        id: 'risk',
        header: 'AI Risk Radar',
        enableSorting: false,
        cell: ({ row }) => {
          const r = riskMap.get(String(row.original._id));
          if (!r) return <span className="text-xs opacity-50">—</span>;
          const badgeVal = r.riskTier === 'High' ? 'Blocked' : r.riskTier === 'Elevated' ? 'Pending' : 'Active';
          return (
            <div className="space-y-0.5" title={(r.reasonCodes || []).join(', ')}>
              <CommandStatusBadge value={`${r.riskTier} (${r.riskScore})`} isDark={isDark} className={badgeVal === 'Blocked' ? 'border-rose-400/60 text-rose-200' : badgeVal === 'Pending' ? 'border-amber-400/60 text-amber-200' : 'border-emerald-400/60 text-emerald-200'} />
              <div className="max-w-[140px] truncate font-mono text-[10px] opacity-70">
                {(r.reasonCodes || [])[0] || 'NORMAL_BASELINE'}
              </div>
            </div>
          );
        },
      },
      {
        id: 'actions',
        header: 'Inspector',
        enableSorting: false,
        cell: ({ row }) => (
          <HomeActionButton
            type="button"
            shape="skewTrigger"
            variant="cyan"
            size="xs"
            isDark={isDark}
            onClick={() => open(row.original)}
          >
            <Eye className="h-3 w-3" />
            <span>Inspect</span>
          </HomeActionButton>
        ),
      },
    ],
    [isDark, riskMap] // eslint-disable-line react-hooks/exhaustive-deps
  );

  return (
    <div className="space-y-6">
      <CommandPanel variant="cyan" isDark={isDark} innerClassName="p-5 sm:p-6">
        <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-cyan-400">
          <ClipboardList className="h-3.5 w-3.5" />
          <span>Dispatch Ledger</span>
        </div>
        <h1 className={`mt-1 text-2xl font-extrabold sm:text-3xl ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
          Orders ({orders.length})
        </h1>
        {riskData?.radar && (
          <div className="mt-4 grid gap-3 sm:grid-cols-4">
            <CommandStatTile label="High Risk" value={riskData.radar.highRiskCount} icon={ShieldAlert} variant="rose" isDark={isDark} />
            <CommandStatTile label="Elevated Risk" value={riskData.radar.elevatedRiskCount} icon={Sparkles} variant="amber" isDark={isDark} />
            <CommandStatTile label="Cancel Rate" value={`${riskData.radar.cancellationRatePercent}%`} icon={ClipboardList} variant="violet" isDark={isDark} />
            <CommandStatTile label="COD Share" value={`${riskData.radar.codSharePercent}%`} icon={Truck} variant="cyan" isDark={isDark} />
          </div>
        )}
      </CommandPanel>

      {/* Order Status & Ticket Value Chart */}
      <CommandPanel variant="emerald" isDark={isDark} innerClassName="p-5">
        <div className="mb-3">
          <h2 className={`text-base font-extrabold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
            Order Status &amp; Ticket Value Chart
          </h2>
          <p className={`text-xs ${isDark ? 'text-violet-200/75' : 'text-indigo-700/80'}`}>
            Order volume &amp; total ticket value across fulfillment stages
          </p>
        </div>
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={statusChartData} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={isDark ? 'rgba(34,211,238,0.1)' : 'rgba(99,102,241,0.12)'} vertical={false} />
              <XAxis dataKey="status" stroke={isDark ? '#a5f3fc' : '#312e81'} fontSize={11} tickLine={false} axisLine={false} />
              <YAxis yAxisId="left" stroke="#22d3ee" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
              <YAxis
                yAxisId="right"
                orientation="right"
                stroke="#34d399"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : v)}
              />
              <Tooltip
                content={
                  <CommandChartTooltip
                    formatter={(val, name) => (name === 'Ticket Value' ? money(val) : val)}
                  />
                }
              />
              <Bar yAxisId="left" dataKey="count" name="Orders" fill="#22d3ee" radius={[6, 6, 0, 0]} />
              <Line yAxisId="right" type="monotone" dataKey="value" name="Ticket Value" stroke="#34d399" strokeWidth={2.5} dot={{ r: 4 }} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </CommandPanel>

      {/* Filters & @tanstack/react-table Ledger */}
      <CommandPanel variant="violet" isDark={isDark} innerClassName="p-5 space-y-4">
        <div className="flex flex-wrap gap-3">
          <input
            className={hudInputCls(isDark, 'max-w-xs text-xs')}
            placeholder="Search order ID, customer, phone…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <select className={hudInputCls(isDark, 'max-w-[175px] text-xs')} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <select className={hudInputCls(isDark, 'max-w-[175px] text-xs')} value={payment} onChange={(e) => setPayment(e.target.value)}>
            <option value="">All payments</option>
            {['Pending', 'Paid', 'Failed', 'Refund Pending'].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>

        {loading ? (
          <Spinner />
        ) : (
          <CommandDataTable data={orders} columns={columns} emptyMessage="No orders found." isDark={isDark} />
        )}
      </CommandPanel>

      {sel && <OrderModal o={sel} onClose={() => setSel(null)} onSave={update} isDark={isDark} />}
    </div>
  );
}

function OrderModal({ o, onClose, onSave, isDark }) {
  const [status, setStatus] = useState(o.status);
  const [note, setNote] = useState(o.trackingNote || '');
  const [a, setA] = useState(o.shippingAddress || {});
  const locked = o.status === 'Cancelled';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-end bg-black/60 backdrop-blur-sm">
      <CommandPanel
        variant="cyan"
        isDark={isDark}
        className="h-full w-full max-w-xl"
        innerClassName="h-full overflow-y-auto p-6 space-y-5"
      >
        <div className="flex items-center justify-between border-b border-cyan-400/20 pb-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-cyan-400">
              <Sparkles className="h-3.5 w-3.5" /> Order Inspector
            </div>
            <h2 className="text-xl font-extrabold">
              Order <span className="font-mono text-cyan-400">#{o._id.slice(-8).toUpperCase()}</span>
            </h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close inspector" className="rounded-lg border border-cyan-400/30 p-1.5">
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-xs opacity-80">
          {o.user?.name || 'Guest'} · {o.user?.email} · {o.user?.phone}
        </p>

        <div className={`divide-y rounded-xl border text-sm ${isDark ? 'divide-cyan-400/15 border-cyan-400/20 bg-slate-900/60' : 'divide-indigo-100 border-indigo-200 bg-indigo-50/50'}`}>
          {o.items.map((i, k) => (
            <div key={k} className="flex justify-between p-3">
              <span>
                {i.name} × {i.qty}
              </span>
              <span className="font-bold">{money(i.price * i.qty)}</span>
            </div>
          ))}
          <div className="flex justify-between p-3 font-extrabold text-cyan-300">
            <span>
              Total ({o.paymentMethod} · {o.paymentStatus})
            </span>
            <span>{money(o.total)}</span>
          </div>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2">
          {['fullName', 'phone', 'line1', 'line2', 'city', 'state', 'pincode'].map((k) => (
            <input
              key={k}
              className={hudInputCls(isDark, 'text-xs')}
              placeholder={k}
              value={a[k] || ''}
              disabled={locked}
              onChange={(e) => setA({ ...a, [k]: e.target.value })}
            />
          ))}
        </div>

        <div>
          <label className={hudLabelCls(isDark)}>Tracking / Dispatch Note</label>
          <input
            className={hudInputCls(isDark)}
            placeholder="Shipping / tracking note (visible to customer)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <select
            className={hudInputCls(isDark, '!w-auto text-xs')}
            disabled={locked}
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            {STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>

          <HomeActionButton
            type="button"
            shape="angledRight"
            variant="emerald"
            size="sm"
            isDark={isDark}
            onClick={() => onSave(o._id, { status, trackingNote: note, shippingAddress: a })}
          >
            <Truck className="h-4 w-4" />
            <span>Dispatch Order</span>
          </HomeActionButton>

          {status === 'Cancelled' && !locked && (
            <span className="text-xs font-semibold text-rose-400">Cancelling restores stock.</span>
          )}
        </div>
      </CommandPanel>
    </div>
  );
}
