import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import {
  Settings,
  Store,
  Truck,
  Image as ImageIcon,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import api, { errMsg, imgUrl, onImgError } from '../../services/api';
import { useTheme } from '../../context/ThemeContext';
import { Spinner } from '../../components/ui';
import { money } from '../../utils/helpers';
import { HomeActionButton, HOME_CLIP_SHAPES } from '../../components/home/HomeActionButton';
import {
  CommandPanel,
  CommandStatusBadge,
  hudInputCls,
  hudLabelCls,
} from '../../components/CommandHUD';

const SIM_PRESETS = [499, 899, 1899];

export default function AdminSettings() {
  const { isDark } = useTheme();
  const [s, setS] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [simCart, setSimCart] = useState(899);

  useEffect(() => {
    api.get('/settings').then((r) => setS(r.data.settings));
  }, []);

  if (!s) return <Spinner />;

  const set = (k) => (e) => {
    setDirty(true);
    setS({ ...s, [k]: e.target.value });
  };

  const ban = (i, k, v) => {
    setDirty(true);
    setS({ ...s, banners: s.banners.map((b, j) => (j === i ? { ...b, [k]: v } : b)) });
  };

  const moveBanner = (i, dir) => {
    const target = i + dir;
    if (target < 0 || target >= s.banners.length) return;
    const next = [...s.banners];
    [next[i], next[target]] = [next[target], next[i]];
    setDirty(true);
    setS({ ...s, banners: next });
  };

  const up = async (i, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('images', file);
    try {
      const { data } = await api.post('/admin/upload', fd);
      ban(i, 'image', data.urls[0]);
      toast.success(`Banner slot #${i + 1} image uploaded`);
    } catch (er) {
      toast.error(errMsg(er));
    }
  };

  const saveSettings = async (e, msg = 'Settings committed') => {
    if (e) e.preventDefault();
    setBusy(true);
    try {
      await api.put('/admin/settings', s);
      setDirty(false);
      toast.success(msg);
    } catch (er) {
      toast.error(errMsg(er));
    } finally {
      setBusy(false);
    }
  };

  const flatCharge = Number(s.shippingCharge || 0);
  const freeAbove = Number(s.freeShippingAbove || 0);
  const simShipping = simCart >= freeAbove && freeAbove > 0 ? 0 : flatCharge;
  const simTotal = simCart + simShipping;

  return (
    <form onSubmit={(e) => saveSettings(e)} className="max-w-5xl space-y-6">
      {/* Header */}
      <CommandPanel variant="cyan" isDark={isDark} innerClassName="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-cyan-400">
              <Settings className="h-3.5 w-3.5" />
              <span>Storefront Control Matrix</span>
            </div>
            <h1 className={`mt-1 text-2xl font-extrabold sm:text-3xl ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
              Store Settings
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {dirty ? (
              <span
                style={{ clipPath: HOME_CLIP_SHAPES.skewTrigger }}
                className="inline-flex items-center gap-1.5 border border-amber-400/50 bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-200"
              >
                <AlertCircle className="h-3.5 w-3.5" /> Unsaved Changes
              </span>
            ) : (
              <span
                style={{ clipPath: HOME_CLIP_SHAPES.skewTrigger }}
                className="inline-flex items-center gap-1.5 border border-emerald-400/40 bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-300"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Synced
              </span>
            )}

            <HomeActionButton type="submit" disabled={busy} shape="chamferedHex" variant="emerald" size="sm" isDark={isDark}>
              <span>{busy ? 'Committing...' : 'Commit Settings'}</span>
            </HomeActionButton>
          </div>
        </div>
      </CommandPanel>

      {/* 1. Store Information */}
      <CommandPanel variant="violet" isDark={isDark} innerClassName="p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-cyan-400/15 pb-3">
          <div className="flex items-center gap-2">
            <Store className="h-4 w-4 text-cyan-400" />
            <h2 className={`text-base font-extrabold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
              Store Information
            </h2>
          </div>
          <HomeActionButton type="submit" disabled={busy} shape="angledRight" variant="cyan" size="xs" isDark={isDark}>
            <span>Commit Settings</span>
          </HomeActionButton>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {[
            ['storeName', 'STORE NAME'],
            ['tagline', 'TAGLINE'],
            ['email', 'CONTACT EMAIL'],
            ['phone', 'PHONE'],
            ['address', 'ADDRESS'],
            ['promoText', 'PROMO BAR TEXT'],
          ].map(([k, l]) => (
            <div key={k}>
              <label className={hudLabelCls(isDark)}>{l}</label>
              <input className={hudInputCls(isDark)} value={s[k] || ''} onChange={set(k)} />
            </div>
          ))}
        </div>
      </CommandPanel>

      {/* 2. Shipping Charges & Live Cart Shipping Simulator */}
      <CommandPanel variant="emerald" isDark={isDark} innerClassName="p-5 sm:p-6 space-y-5">
        <div className="flex items-center gap-2 border-b border-cyan-400/15 pb-3">
          <Truck className="h-4 w-4 text-emerald-400" />
          <h2 className={`text-base font-extrabold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
            Shipping Charges &amp; Live Cart Shipping Simulator
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={hudLabelCls(isDark)}>FLAT SHIPPING CHARGE (₹)</label>
            <input type="number" min="0" className={hudInputCls(isDark)} value={s.shippingCharge ?? 0} onChange={set('shippingCharge')} />
          </div>
          <div>
            <label className={hudLabelCls(isDark)}>FREE SHIPPING ABOVE (₹)</label>
            <input type="number" min="0" className={hudInputCls(isDark)} value={s.freeShippingAbove ?? 0} onChange={set('freeShippingAbove')} />
          </div>
        </div>

        {/* Live Cart Shipping Simulator */}
        <div
          className={`rounded-xl border p-4 space-y-3 ${
            isDark ? 'border-emerald-400/25 bg-slate-900/70' : 'border-emerald-200 bg-emerald-50/60'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-400">
              <Sparkles className="h-3.5 w-3.5" /> Live Cart Shipping Simulator
            </span>
            <div className="flex flex-wrap gap-2">
              {SIM_PRESETS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setSimCart(amt)}
                  style={{ clipPath: HOME_CLIP_SHAPES.skewTrigger }}
                  className={`border px-3 py-1 text-xs font-bold transition ${
                    simCart === amt
                      ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200'
                      : isDark
                      ? 'border-cyan-400/25 bg-slate-950 text-cyan-200 hover:border-cyan-400/60'
                      : 'border-indigo-300 bg-white text-indigo-900'
                  }`}
                >
                  {money(amt)}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className={hudLabelCls(isDark)}>Test Cart Subtotal (₹)</label>
              <input
                type="number"
                min="0"
                className={hudInputCls(isDark, 'text-xs')}
                value={simCart}
                onChange={(e) => setSimCart(Math.max(0, Number(e.target.value || 0)))}
              />
            </div>
            <div className={`rounded-lg border p-2.5 text-xs ${isDark ? 'border-cyan-400/15 bg-slate-950/70' : 'border-indigo-200 bg-white'}`}>
              <div className="opacity-70">Calculated Shipping</div>
              <div className={`mt-1 text-base font-extrabold ${simShipping === 0 ? 'text-emerald-400' : 'text-amber-300'}`}>
                {simShipping === 0 ? 'FREE (₹0)' : money(simShipping)}
              </div>
            </div>
            <div className={`rounded-lg border p-2.5 text-xs ${isDark ? 'border-cyan-400/15 bg-slate-950/70' : 'border-indigo-200 bg-white'}`}>
              <div className="opacity-70">Simulated Total</div>
              <div className="mt-1 text-base font-extrabold text-cyan-300">{money(simTotal)}</div>
            </div>
          </div>
        </div>
      </CommandPanel>

      {/* 3. Homepage Banners (max 6) -> Banner Slot Studio */}
      <CommandPanel variant="amber" isDark={isDark} innerClassName="p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cyan-400/15 pb-3">
          <div className="flex items-center gap-2">
            <ImageIcon className="h-4 w-4 text-amber-400" />
            <h2 className={`text-base font-extrabold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
              Banner Slot Studio (max 6 · {s.banners.length}/6)
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            {s.banners.length < 6 && (
              <HomeActionButton
                type="button"
                shape="angledRight"
                variant="cyan"
                size="xs"
                isDark={isDark}
                onClick={() => {
                  setDirty(true);
                  setS({
                    ...s,
                    banners: [...s.banners, { title: '', subtitle: '', image: '', link: '/products' }],
                  });
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Slot</span>
              </HomeActionButton>
            )}
            <HomeActionButton
              type="button"
              disabled={busy}
              shape="chamferedHex"
              variant="amber"
              size="xs"
              isDark={isDark}
              onClick={() => saveSettings(null, 'Banners synced to live storefront')}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Sync Banners</span>
            </HomeActionButton>
          </div>
        </div>

        <div className="space-y-3">
          {s.banners.map((b, i) => (
            <div
              key={i}
              style={{ clipPath: HOME_CLIP_SHAPES.notchedCorner }}
              className={`grid items-center gap-3 border p-3.5 sm:grid-cols-[110px_1fr_1fr_1fr_auto] ${
                isDark ? 'border-cyan-400/20 bg-slate-900/70' : 'border-indigo-200 bg-indigo-50/50'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase text-cyan-400">
                  <span>Slot #{i + 1}</span>
                  <CommandStatusBadge value={b.image ? 'Active' : 'Paused'} isDark={isDark} />
                </div>
                {b.image ? (
                  <img
                    src={imgUrl(b.image)}
                    onError={onImgError}
                    className="h-16 w-28 rounded-lg border border-cyan-400/25 object-cover"
                    alt={b.title || `Banner ${i + 1}`}
                  />
                ) : (
                  <div className={`flex h-16 w-28 items-center justify-center rounded-lg border border-dashed text-[10px] opacity-60 ${isDark ? 'border-cyan-400/30' : 'border-indigo-300'}`}>
                    No Image
                  </div>
                )}
              </div>

              <input className={hudInputCls(isDark, 'text-xs')} placeholder="Title" value={b.title || ''} onChange={(e) => ban(i, 'title', e.target.value)} />
              <input className={hudInputCls(isDark, 'text-xs')} placeholder="Subtitle" value={b.subtitle || ''} onChange={(e) => ban(i, 'subtitle', e.target.value)} />
              <input className={hudInputCls(isDark, 'text-xs')} placeholder="Link (e.g. /products)" value={b.link || ''} onChange={(e) => ban(i, 'link', e.target.value)} />

              <div className="flex flex-col gap-1.5 text-xs">
                <input type="file" accept="image/*" onChange={(e) => up(i, e)} className="w-40 text-[11px]" />
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={i === 0}
                    onClick={() => moveBanner(i, -1)}
                    className="rounded border border-cyan-400/30 p-1 hover:bg-cyan-400/15 disabled:opacity-35"
                    title="Move up"
                  >
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    disabled={i === s.banners.length - 1}
                    onClick={() => moveBanner(i, 1)}
                    className="rounded border border-cyan-400/30 p-1 hover:bg-cyan-400/15 disabled:opacity-35"
                    title="Move down"
                  >
                    <ArrowDown className="h-3 w-3" />
                  </button>
                  <HomeActionButton
                    type="button"
                    shape="skewTrigger"
                    variant="rose"
                    size="xs"
                    isDark={isDark}
                    onClick={() => {
                      setDirty(true);
                      setS({ ...s, banners: s.banners.filter((_, j) => j !== i) });
                    }}
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>Purge Entry</span>
                  </HomeActionButton>
                </div>
              </div>
            </div>
          ))}
        </div>
      </CommandPanel>

      <div className="flex justify-end">
        <HomeActionButton type="submit" disabled={busy} shape="chamferedHex" variant="emerald" size="md" isDark={isDark}>
          <span>{busy ? 'Committing...' : 'Commit Settings'}</span>
        </HomeActionButton>
      </div>
    </form>
  );
}
