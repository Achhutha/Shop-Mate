import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
  User,
  MapPin,
  Heart,
  Package,
  ShoppingBag,
  Activity,
  Wallet,
  KeyRound,
  Plus,
  Pencil,
  Trash2,
  ArrowLeft,
  Sparkles,
} from 'lucide-react';
import api, { errMsg } from '../services/api';
import useFetch from '../hooks/useFetch';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Spinner } from '../components/ui';
import { money } from '../utils/helpers';
import { Badge } from './Orders';
import { HomeActionButton, HOME_CLIP_SHAPES } from '../components/home/HomeActionButton';
import {
  CommandPanel,
  CommandStatTile,
  CommandStatusBadge,
  hudInputCls,
  hudLabelCls,
} from '../components/CommandHUD';

export function UserDashboard() {
  const { user } = useAuth();
  const { isDark } = useTheme();
  const { data, loading } = useFetch('/orders/mine');
  if (loading) return <Spinner />;
  const orders = data?.orders || [];
  const spent = orders.filter((o) => o.status !== 'Cancelled').reduce((s, o) => s + o.total, 0);
  const activeCount = orders.filter((o) => !['Delivered', 'Cancelled'].includes(o.status)).length;

  return (
    <div className="space-y-6 pb-28">
      <CommandPanel variant="cyan" isDark={isDark} innerClassName="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-cyan-400">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Operator Command Hub</span>
            </div>
            <h1 className={`mt-1 text-2xl font-extrabold sm:text-3xl ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
              Welcome back, {user.name}
            </h1>
          </div>
          <HomeActionButton to="/products" shape="angledLeft" variant="violet" size="sm" isDark={isDark}>
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>← Back to Showroom</span>
          </HomeActionButton>
        </div>
      </CommandPanel>

      <div className="grid gap-4 sm:grid-cols-3">
        <CommandStatTile label="Total Orders" value={orders.length} icon={ShoppingBag} variant="cyan" isDark={isDark} />
        <CommandStatTile label="Active Dispatches" value={activeCount} icon={Activity} variant="amber" isDark={isDark} />
        <CommandStatTile label="Total Spent" value={money(spent)} icon={Wallet} variant="emerald" isDark={isDark} />
      </div>

      <div className="flex flex-wrap gap-3">
        <HomeActionButton to="/profile" shape="notchedCorner" variant="cyan" size="sm" isDark={isDark}>
          <User className="h-3.5 w-3.5" />
          <span>My Profile</span>
        </HomeActionButton>
        <HomeActionButton to="/addresses" shape="angledRight" variant="violet" size="sm" isDark={isDark}>
          <MapPin className="h-3.5 w-3.5" />
          <span>Addresses</span>
        </HomeActionButton>
        <HomeActionButton to="/wishlist" shape="chamferedHex" variant="rose" size="sm" isDark={isDark}>
          <Heart className="h-3.5 w-3.5" />
          <span>Wishlist</span>
        </HomeActionButton>
        <HomeActionButton to="/orders" shape="angledLeft" variant="emerald" size="sm" isDark={isDark}>
          <Package className="h-3.5 w-3.5" />
          <span>All Orders</span>
        </HomeActionButton>
      </div>

      <CommandPanel variant="violet" isDark={isDark} innerClassName="p-5">
        <h2 className={`mb-4 text-base font-extrabold uppercase tracking-wider ${isDark ? 'text-cyan-200' : 'text-indigo-950'}`}>
          Recent Dispatch Telemetry
        </h2>
        <div className="space-y-2.5">
          {orders.slice(0, 5).map((o) => (
            <Link
              key={o._id}
              to={`/orders/${o._id}`}
              style={{ clipPath: HOME_CLIP_SHAPES.skewTrigger }}
              className={`flex flex-wrap items-center justify-between gap-3 border px-4 py-3 text-sm transition ${
                isDark
                  ? 'border-cyan-400/20 bg-slate-900/65 hover:border-cyan-400/50'
                  : 'border-indigo-200 bg-indigo-50/60 hover:border-indigo-400'
              }`}
            >
              <span className="font-mono font-bold text-cyan-400">#{o._id.slice(-8).toUpperCase()}</span>
              <span className={`font-bold ${isDark ? 'text-emerald-200' : 'text-emerald-700'}`}>{money(o.total)}</span>
              <Badge v={o.status} />
            </Link>
          ))}
          {!orders.length && (
            <p className={`py-4 text-sm ${isDark ? 'text-violet-300/75' : 'text-indigo-700/80'}`}>No orders staged yet.</p>
          )}
        </div>
      </CommandPanel>
    </div>
  );
}

export function Profile() {
  const { user, setUser } = useAuth();
  const { isDark } = useTheme();
  const [p, setP] = useState({ name: user.name, phone: user.phone });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });

  const saveP = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.put('/users/profile', p);
      setUser(data.user);
      toast.success('Profile updated');
    } catch (er) {
      toast.error(errMsg(er));
    }
  };

  const savePw = async (e) => {
    e.preventDefault();
    try {
      await api.put('/users/password', pw);
      toast.success('Password changed');
      setPw({ currentPassword: '', newPassword: '' });
    } catch (er) {
      toast.error(errMsg(er));
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-28">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className={`text-2xl font-extrabold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
          Operator Profile
        </h1>
        <div className="flex gap-2">
          <HomeActionButton to="/addresses" shape="skewTrigger" variant="violet" size="xs" isDark={isDark}>
            <span>Addresses</span>
          </HomeActionButton>
          <HomeActionButton to="/orders" shape="skewTrigger" variant="cyan" size="xs" isDark={isDark}>
            <span>All Orders</span>
          </HomeActionButton>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <CommandPanel variant="cyan" isDark={isDark} innerClassName="p-5 sm:p-6">
          <form onSubmit={saveP} className="space-y-4">
            <div className="flex items-center gap-2 border-b border-cyan-400/15 pb-3">
              <User className="h-4 w-4 text-cyan-400" />
              <h2 className={`font-bold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>Personal Identity</h2>
            </div>
            <div>
              <label className={hudLabelCls(isDark)}>Full Name</label>
              <input className={hudInputCls(isDark)} required value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} />
            </div>
            <div>
              <label className={hudLabelCls(isDark)}>Email (Locked)</label>
              <input className={hudInputCls(isDark, 'opacity-65 cursor-not-allowed')} disabled value={user.email} />
            </div>
            <div>
              <label className={hudLabelCls(isDark)}>Phone</label>
              <input className={hudInputCls(isDark)} required value={p.phone} onChange={(e) => setP({ ...p, phone: e.target.value })} />
            </div>
            <HomeActionButton type="submit" shape="angledRight" variant="emerald" size="sm" isDark={isDark}>
              <span>Commit Settings</span>
            </HomeActionButton>
          </form>
        </CommandPanel>

        <CommandPanel variant="violet" isDark={isDark} innerClassName="p-5 sm:p-6">
          <form onSubmit={savePw} className="space-y-4">
            <div className="flex items-center gap-2 border-b border-cyan-400/15 pb-3">
              <KeyRound className="h-4 w-4 text-violet-400" />
              <h2 className={`font-bold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>Security Credentials</h2>
            </div>
            <div>
              <label className={hudLabelCls(isDark)}>Current Password</label>
              <input
                type="password"
                className={hudInputCls(isDark)}
                placeholder="Current password"
                required
                value={pw.currentPassword}
                onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })}
              />
            </div>
            <div>
              <label className={hudLabelCls(isDark)}>New Password</label>
              <input
                type="password"
                className={hudInputCls(isDark)}
                placeholder="Min 8 chars, include a number"
                required
                value={pw.newPassword}
                onChange={(e) => setPw({ ...pw, newPassword: e.target.value })}
              />
            </div>
            <HomeActionButton type="submit" shape="chamferedHex" variant="cyan" size="sm" isDark={isDark}>
              <span>Rotate Password</span>
            </HomeActionButton>
          </form>
        </CommandPanel>
      </div>
    </div>
  );
}

const blank = { label: 'Home', fullName: '', phone: '', line1: '', line2: '', city: '', state: '', pincode: '', isDefault: false };

export function Addresses() {
  const { isDark } = useTheme();
  const { data, loading, reload } = useFetch('/users/addresses');
  const [f, setF] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const save = async (e) => {
    e.preventDefault();
    try {
      f._id ? await api.put(`/users/addresses/${f._id}`, f) : await api.post('/users/addresses', f);
      toast.success('Address saved');
      setF(null);
      reload();
    } catch (er) {
      toast.error(errMsg(er));
    }
  };

  const del = async (id) => {
    if (!confirm('Delete this address?')) return;
    await api.delete(`/users/addresses/${id}`);
    reload();
  };

  if (loading) return <Spinner />;

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-28">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className={`text-2xl font-extrabold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
            Delivery Coordinates
          </h1>
          <p className={`text-xs ${isDark ? 'text-violet-200/75' : 'text-indigo-700/80'}`}>
            Manage saved dispatch destinations for rapid checkout.
          </p>
        </div>
        <HomeActionButton type="button" shape="angledRight" variant="cyan" size="sm" isDark={isDark} onClick={() => setF(blank)}>
          <Plus className="h-3.5 w-3.5" />
          <span>Add Coordinates</span>
        </HomeActionButton>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {data.addresses.map((a) => (
          <CommandPanel key={a._id} variant={a.isDefault ? 'emerald' : 'violet'} small isDark={isDark} innerClassName="p-4 text-sm">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className={`font-bold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>{a.label}</span>
              {a.isDefault && <CommandStatusBadge value="Active" isDark={isDark} />}
            </div>
            <div className={`font-semibold ${isDark ? 'text-violet-100' : 'text-indigo-900'}`}>
              {a.fullName} · <span className="text-cyan-400">{a.phone}</span>
            </div>
            <div className={`mt-1 text-xs leading-relaxed ${isDark ? 'text-violet-200/75' : 'text-indigo-700/80'}`}>
              {a.line1}
              {a.line2 && `, ${a.line2}`}
              <br />
              {a.city}, {a.state} {a.pincode}
            </div>
            <div className="mt-3 flex gap-2">
              <HomeActionButton type="button" shape="skewTrigger" variant="cyan" size="xs" isDark={isDark} onClick={() => setF(a)}>
                <Pencil className="h-3 w-3" />
                <span>Edit</span>
              </HomeActionButton>
              <HomeActionButton type="button" shape="skewTrigger" variant="rose" size="xs" isDark={isDark} onClick={() => del(a._id)}>
                <Trash2 className="h-3 w-3" />
                <span>Purge Entry</span>
              </HomeActionButton>
            </div>
          </CommandPanel>
        ))}
        {!data.addresses.length && (
          <p className={`text-sm ${isDark ? 'text-violet-300/75' : 'text-indigo-700/80'}`}>No saved addresses.</p>
        )}
      </div>

      {f && (
        <CommandPanel variant="cyan" isDark={isDark} innerClassName="p-5 sm:p-6">
          <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
            <h2 className={`font-extrabold sm:col-span-2 ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
              {f._id ? 'Edit Coordinates' : 'New Coordinates'}
            </h2>
            <input className={hudInputCls(isDark)} placeholder="Label (Home / Work)" value={f.label} onChange={set('label')} />
            <input className={hudInputCls(isDark)} placeholder="Full name" required value={f.fullName} onChange={set('fullName')} />
            <input className={hudInputCls(isDark)} placeholder="Phone" required value={f.phone} onChange={set('phone')} />
            <input className={hudInputCls(isDark)} placeholder="Pincode" required value={f.pincode} onChange={set('pincode')} />
            <input className={hudInputCls(isDark, 'sm:col-span-2')} placeholder="Address line 1" required value={f.line1} onChange={set('line1')} />
            <input className={hudInputCls(isDark, 'sm:col-span-2')} placeholder="Address line 2" value={f.line2 || ''} onChange={set('line2')} />
            <input className={hudInputCls(isDark)} placeholder="City" required value={f.city} onChange={set('city')} />
            <input className={hudInputCls(isDark)} placeholder="State" required value={f.state} onChange={set('state')} />
            <label className={`flex items-center gap-2 text-sm sm:col-span-2 ${isDark ? 'text-violet-200' : 'text-indigo-800'}`}>
              <input type="checkbox" checked={!!f.isDefault} onChange={set('isDefault')} className="accent-cyan-400" />
              <span>Set as primary coordinates</span>
            </label>
            <div className="flex gap-2 sm:col-span-2">
              <HomeActionButton type="submit" shape="angledRight" variant="emerald" size="sm" isDark={isDark}>
                <span>Commit Settings</span>
              </HomeActionButton>
              <HomeActionButton type="button" shape="angledLeft" variant="rose" size="sm" isDark={isDark} onClick={() => setF(null)}>
                <span>Cancel</span>
              </HomeActionButton>
            </div>
          </form>
        </CommandPanel>
      )}
    </div>
  );
}
