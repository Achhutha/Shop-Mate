import { Link, useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { CheckCircle2, ArrowLeft, Package, Truck, XCircle } from 'lucide-react';
import api, { errMsg, imgUrl, onImgError } from '../services/api';
import useFetch from '../hooks/useFetch';
import { useTheme } from '../context/ThemeContext';
import { Spinner, ErrorBox, Empty } from '../components/ui';
import { money, dateFmt } from '../utils/helpers';
import { HomeActionButton, HOME_CLIP_SHAPES } from '../components/home/HomeActionButton';
import { CommandPanel, CommandStatusBadge } from '../components/CommandHUD';

export const Badge = ({ v }) => <CommandStatusBadge value={v} />;
const STEPS = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered'];

export function Orders() {
  const { isDark } = useTheme();
  const { data, loading, error } = useFetch('/orders/mine');
  if (loading) return <Spinner />;
  if (error) return <ErrorBox msg={error} />;
  if (!data.orders.length) {
    return (
      <div className="pb-28">
        <Empty>
          <p className={isDark ? 'text-violet-200' : 'text-indigo-800'}>You haven&apos;t placed any orders yet.</p>
          <div className="mt-4 flex justify-center">
            <HomeActionButton to="/products" shape="angledRight" variant="cyan" isDark={isDark}>
              <span>← Back to Showroom</span>
            </HomeActionButton>
          </div>
        </Empty>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-28">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className={`text-2xl font-extrabold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
          All Orders ({data.orders.length})
        </h1>
        <HomeActionButton to="/products" shape="angledLeft" variant="violet" size="xs" isDark={isDark}>
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>← Back to Showroom</span>
        </HomeActionButton>
      </div>

      <div className="space-y-3">
        {data.orders.map((o) => (
          <Link key={o._id} to={`/orders/${o._id}`} className="block">
            <CommandPanel variant="cyan" small isDark={isDark} innerClassName="flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <div className="font-mono text-sm font-bold text-cyan-400">#{o._id.slice(-8).toUpperCase()}</div>
                <div className={`text-xs ${isDark ? 'text-violet-200/75' : 'text-indigo-700/80'}`}>
                  {dateFmt(o.createdAt)} · {o.items.length} item(s)
                </div>
              </div>
              <div className="flex -space-x-2">
                {o.items.slice(0, 3).map((i, k) => (
                  <img
                    key={k}
                    src={imgUrl(i.image)}
                    onError={onImgError}
                    className={`h-10 w-10 rounded-full border-2 object-cover ${
                      isDark ? 'border-slate-900 bg-slate-950' : 'border-white bg-indigo-50'
                    }`}
                    alt=""
                  />
                ))}
              </div>
              <div className="text-right">
                <div className={`font-extrabold ${isDark ? 'text-emerald-200' : 'text-emerald-700'}`}>{money(o.total)}</div>
                <div className="mt-1">
                  <Badge v={o.status} />
                </div>
              </div>
            </CommandPanel>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function OrderDetails() {
  const { id } = useParams();
  const { isDark } = useTheme();
  const { data, loading, error, reload } = useFetch(`/orders/${id}`);
  if (loading) return <Spinner />;
  if (error) return <ErrorBox msg={error} />;
  const o = data.order;
  const cancel = async () => {
    if (!confirm('Cancel this order?')) return;
    try {
      await api.post(`/orders/${id}/cancel`);
      toast.success('Order cancelled');
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };
  const idx = STEPS.indexOf(o.status);
  const a = o.shippingAddress;

  return (
    <div className="space-y-5 pb-28">
      <HomeActionButton to="/orders" shape="angledLeft" variant="violet" size="xs" isDark={isDark}>
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>All Orders</span>
      </HomeActionButton>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className={`text-2xl font-extrabold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
          Order <span className="font-mono text-cyan-400">#{o._id.slice(-8).toUpperCase()}</span>
        </h1>
        <Badge v={o.status} />
      </div>

      {o.status !== 'Cancelled' ? (
        <CommandPanel variant="cyan" small isDark={isDark} innerClassName="p-5">
          <div className="flex justify-between gap-2">
            {STEPS.map((s, i) => (
              <div key={s} className="flex flex-1 flex-col items-center text-center text-xs">
                <div
                  style={{ clipPath: HOME_CLIP_SHAPES.chamferedHex }}
                  className={`mb-1.5 flex h-6 w-6 items-center justify-center text-[10px] font-bold ${
                    i <= idx
                      ? 'bg-cyan-400 text-slate-950 shadow-[0_0_12px_rgba(34,211,238,0.6)]'
                      : isDark
                      ? 'bg-slate-800 text-violet-300/60'
                      : 'bg-indigo-100 text-indigo-400'
                  }`}
                >
                  {i + 1}
                </div>
                <span className={i <= idx ? (isDark ? 'font-bold text-cyan-200' : 'font-bold text-indigo-950') : 'opacity-50'}>
                  {s}
                </span>
              </div>
            ))}
          </div>
        </CommandPanel>
      ) : (
        <CommandPanel variant="rose" small isDark={isDark} innerClassName="p-4 text-sm text-rose-300">
          This order was cancelled.{o.paymentStatus === 'Refund Pending' && ' Your refund is being processed.'}
        </CommandPanel>
      )}

      {o.trackingNote && (
        <CommandPanel variant="amber" small isDark={isDark} innerClassName="flex items-center gap-2 p-4 text-sm">
          <Truck className="h-4 w-4 text-amber-400" />
          <span>
            <b className="text-amber-300">Dispatch Update:</b> {o.trackingNote}
          </span>
        </CommandPanel>
      )}

      <div className="grid gap-5 md:grid-cols-[1fr_340px]">
        <CommandPanel variant="violet" small isDark={isDark} innerClassName="divide-y divide-cyan-400/15">
          {o.items.map((i, k) => (
            <div key={k} className="flex items-center gap-3 p-3.5">
              <img
                src={imgUrl(i.image)}
                onError={onImgError}
                className="h-16 w-16 rounded-lg border border-cyan-400/20 object-contain p-1"
                alt=""
              />
              <div className="flex-1 text-sm">
                <div className={`font-bold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>{i.name}</div>
                <div className={`text-xs ${isDark ? 'text-violet-200/75' : 'text-indigo-700/80'}`}>
                  {money(i.price)} × {i.qty}
                </div>
              </div>
              <div className={`font-extrabold ${isDark ? 'text-emerald-200' : 'text-emerald-700'}`}>
                {money(i.price * i.qty)}
              </div>
            </div>
          ))}
        </CommandPanel>

        <div className="space-y-4">
          <CommandPanel variant="cyan" small isDark={isDark} innerClassName="space-y-2 p-4 text-sm">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>{money(o.subtotal)}</span>
            </div>
            {o.discount > 0 && (
              <div className="flex justify-between text-emerald-400">
                <span>Discount {o.coupon && `(${o.coupon})`}</span>
                <span>−{money(o.discount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>Shipping</span>
              <span>{o.shipping ? money(o.shipping) : 'FREE'}</span>
            </div>
            <div className="flex justify-between border-t border-cyan-400/20 pt-2 font-extrabold">
              <span>Total</span>
              <span className="text-cyan-400">{money(o.total)}</span>
            </div>
            <div className="flex items-center justify-between pt-2 text-xs">
              <span>Payment</span>
              <span className="inline-flex items-center gap-2">
                {o.paymentMethod} <Badge v={o.paymentStatus} />
              </span>
            </div>
          </CommandPanel>

          <CommandPanel variant="violet" small isDark={isDark} innerClassName="p-4 text-sm">
            <div className="mb-1 text-xs font-bold uppercase tracking-wider text-cyan-400">Ship To</div>
            <div className="font-semibold">{a.fullName} · {a.phone}</div>
            <div className="mt-1 text-xs opacity-80">
              {a.line1}{a.line2 && `, ${a.line2}`}<br />
              {a.city}, {a.state} {a.pincode}
            </div>
          </CommandPanel>

          {['Pending', 'Confirmed'].includes(o.status) && (
            <HomeActionButton type="button" fullWidth shape="skewTrigger" variant="rose" size="sm" isDark={isDark} onClick={cancel}>
              <XCircle className="h-4 w-4" />
              <span>Abort Order</span>
            </HomeActionButton>
          )}
        </div>
      </div>

      {o.status === 'Delivered' && (
        <p className={`text-sm ${isDark ? 'text-violet-200/80' : 'text-indigo-700'}`}>
          Loved it? Open any product from this order to leave a review:{' '}
          {o.items.map((i) => (
            <Link key={i.product} to={`/products/${i.product}`} className="mr-2 font-semibold text-cyan-400 underline">
              {i.name}
            </Link>
          ))}
        </p>
      )}
    </div>
  );
}

export function OrderConfirmation() {
  const { id } = useParams();
  const { isDark } = useTheme();
  const { data, loading } = useFetch(`/orders/${id}`);
  if (loading) return <Spinner />;
  const o = data?.order;

  return (
    <div className="mx-auto max-w-lg py-10 pb-28 text-center">
      <CommandPanel variant="emerald" isDark={isDark} innerClassName="p-8">
        <CheckCircle2 className="mx-auto h-16 w-16 text-emerald-400" />
        <h1 className={`mt-4 text-2xl font-extrabold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
          Dispatch Authorized!
        </h1>
        {o && (
          <p className={`mt-2 text-sm ${isDark ? 'text-violet-200/85' : 'text-indigo-700'}`}>
            Order <span className="font-mono font-bold text-cyan-400">#{o._id.slice(-8).toUpperCase()}</span> ·{' '}
            {money(o.total)} · {o.paymentMethod === 'COD' ? 'Pay on delivery' : o.paymentStatus}
          </p>
        )}
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <HomeActionButton to={`/orders/${id}`} shape="angledRight" variant="emerald" size="sm" isDark={isDark}>
            <Package className="h-4 w-4" />
            <span>Track Order</span>
          </HomeActionButton>
          <HomeActionButton to="/products" shape="angledLeft" variant="cyan" size="sm" isDark={isDark}>
            <span>← Back to Showroom</span>
          </HomeActionButton>
        </div>
      </CommandPanel>
    </div>
  );
}
