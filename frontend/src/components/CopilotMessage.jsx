import { useState } from 'react';
import { motion } from 'framer-motion';
import { FaRobot, FaUser, FaCheckCircle, FaTimesCircle, FaShoppingCart, FaBalanceScale, FaLayerGroup } from 'react-icons/fa';
import { imgUrl, onImgError } from '../services/api';
import { money } from '../utils/helpers';
import CopilotProductCard from './CopilotProductCard';

function ComparisonTable({ comparison }) {
  if (!comparison?.products?.length) return null;
  const { products, specKeys = [] } = comparison;

  return (
    <div className="mt-2 overflow-x-auto rounded-xl border border-slate-200 bg-white text-xs dark:border-dark-border dark:bg-dark-card">
      <div className="flex items-center gap-1.5 border-b border-slate-200 px-3 py-2 font-semibold text-slate-800 dark:border-dark-border dark:text-slate-100">
        <FaBalanceScale className="text-brand-600 dark:text-violetAccent-500" />
        <span>Product Comparison</span>
      </div>
      <table className="w-full min-w-[300px] border-collapse text-left">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50 dark:border-dark-border dark:bg-dark-surface">
            <th className="p-2 font-medium text-slate-500 dark:text-slate-400">Feature</th>
            {products.map((p) => (
              <th key={p._id} className="p-2 font-semibold text-slate-800 dark:text-slate-100">
                <span className="line-clamp-2">{p.name}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-white/5">
          <tr>
            <td className="p-2 font-medium text-slate-500 dark:text-slate-400">Price</td>
            {products.map((p) => (
              <td key={p._id} className="p-2 font-bold text-brand-600 dark:text-violet-400">
                {money(p.finalPrice)}
              </td>
            ))}
          </tr>
          <tr>
            <td className="p-2 font-medium text-slate-500 dark:text-slate-400">Brand</td>
            {products.map((p) => (
              <td key={p._id} className="p-2 text-slate-700 dark:text-slate-200">{p.brand || '—'}</td>
            ))}
          </tr>
          <tr>
            <td className="p-2 font-medium text-slate-500 dark:text-slate-400">Rating</td>
            {products.map((p) => (
              <td key={p._id} className="p-2 text-slate-700 dark:text-slate-200">
                {p.ratingAvg > 0 ? `${Number(p.ratingAvg).toFixed(1)} ★ (${p.ratingCount})` : 'No ratings yet'}
              </td>
            ))}
          </tr>
          <tr>
            <td className="p-2 font-medium text-slate-500 dark:text-slate-400">Availability</td>
            {products.map((p) => (
              <td key={p._id} className="p-2 text-emerald-600 dark:text-emerald-400">
                {p.availableStock > 0 ? `${p.availableStock} in stock` : 'Out of stock'}
              </td>
            ))}
          </tr>
          {specKeys.map((key) => (
            <tr key={key}>
              <td className="p-2 font-medium text-slate-500 dark:text-slate-400">{key}</td>
              {products.map((p) => (
                <td key={p._id} className="p-2 text-slate-700 dark:text-slate-300">
                  {p.specs?.[key] || '—'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function BundleSummary({ bundle }) {
  if (!bundle) return null;
  const { budget, totalPrice, remainingBudget, withinBudget, alternatives = [] } = bundle;

  return (
    <div className="mt-2 rounded-xl border border-brand-200 bg-brand-50/70 p-3 text-xs dark:border-violetAccent-600/30 dark:bg-violetAccent-600/10">
      <div className="flex items-center gap-1.5 font-semibold text-brand-700 dark:text-violet-300">
        <FaLayerGroup />
        <span>Bundle Summary</span>
      </div>
      <div className="mt-2 space-y-1 text-slate-700 dark:text-slate-200">
        <div className="flex justify-between">
          <span>Bundle Total ({bundle.items?.length || 0} items)</span>
          <span className="font-bold">{money(totalPrice)}</span>
        </div>
        {budget !== null && (
          <>
            <div className="flex justify-between">
              <span>Target Budget</span>
              <span>{money(budget)}</span>
            </div>
            <div className={`flex justify-between font-semibold ${withinBudget ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
              <span>{withinBudget ? 'Remaining Budget' : 'Budget Status'}</span>
              <span>{withinBudget ? money(remainingBudget) : 'Exceeded — alternatives shown'}</span>
            </div>
          </>
        )}
      </div>
      {alternatives.length > 0 && (
        <div className="mt-2 border-t border-brand-200/70 pt-2 text-[11px] text-slate-600 dark:border-white/10 dark:text-slate-300">
          <span className="font-semibold">Other options in catalog: </span>
          {alternatives.map((a) => `${a.name} (${money(a.finalPrice)})`).join(' · ')}
        </div>
      )}
    </div>
  );
}

function CartConfirmationBox({ action, status, onConfirm, onCancel }) {
  const [qty, setQty] = useState(action.qty || 1);
  const [busy, setBusy] = useState(false);
  const maxQty = Math.min(10, action.availableStock || action.product?.stock || 1);
  const unitPrice = action.unitPrice ?? action.product?.finalPrice ?? 0;

  const handleConfirm = async () => {
    setBusy(true);
    try {
      await onConfirm(action.product, qty);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-2 rounded-xl border border-amber-300 bg-amber-50/80 p-3 text-xs dark:border-amber-500/30 dark:bg-amber-500/10">
      <div className="font-semibold text-slate-900 dark:text-slate-100">Confirm Add to Cart</div>
      <div className="mt-2 flex items-center gap-2.5">
        <img
          src={imgUrl(action.product?.images?.[0])}
          onError={onImgError}
          alt={action.product?.name}
          className="h-12 w-12 shrink-0 rounded-lg bg-white object-contain p-1 dark:bg-dark-bg"
        />
        <div className="min-w-0 flex-1">
          <div className="line-clamp-2 font-semibold text-slate-800 dark:text-slate-100">{action.product?.name}</div>
          <div className="mt-0.5 text-slate-600 dark:text-slate-300">
            Unit: {money(unitPrice)} · Total: <span className="font-bold text-slate-900 dark:text-white">{money(unitPrice * qty)}</span>
          </div>
        </div>
      </div>

      {status === 'confirmed' ? (
        <div className="mt-2.5 flex items-center gap-1.5 font-semibold text-emerald-600 dark:text-emerald-400">
          <FaCheckCircle />
          <span>Added {qty} × {action.product?.name} to cart.</span>
        </div>
      ) : status === 'cancelled' ? (
        <div className="mt-2.5 flex items-center gap-1.5 font-medium text-slate-500 dark:text-slate-400">
          <FaTimesCircle />
          <span>Cancelled adding to cart.</span>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center rounded-lg border border-slate-300 bg-white dark:border-dark-border dark:bg-dark-card">
            <button
              type="button"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              className="px-2.5 py-1 font-bold text-slate-700 dark:text-slate-200"
            >
              −
            </button>
            <span className="w-7 text-center font-semibold text-slate-900 dark:text-white">{qty}</span>
            <button
              type="button"
              onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
              className="px-2.5 py-1 font-bold text-slate-700 dark:text-slate-200"
            >
              +
            </button>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onCancel}
              disabled={busy}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-dark-border dark:bg-dark-card dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={busy}
              className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-1.5 font-semibold text-white hover:bg-brand-700 disabled:opacity-50 dark:bg-violetAccent-600 dark:hover:bg-violetAccent-500"
            >
              <FaShoppingCart className="text-[10px]" />
              <span>{busy ? 'Adding…' : 'Confirm'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CopilotMessage({ msg, onRequestCart, onConfirmCart, onCancelCart, onViewDetails }) {
  const isUser = msg.role === 'user';

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className={`flex gap-2.5 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
    >
      <div
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs ${
          isUser
            ? 'bg-brand-600 text-white dark:bg-violetAccent-600'
            : 'bg-slate-200 text-brand-700 dark:bg-dark-card dark:text-violet-400'
        }`}
      >
        {isUser ? <FaUser /> : <FaRobot />}
      </div>

      <div className={`min-w-0 max-w-[85%] space-y-2 ${isUser ? 'items-end text-right' : 'items-start'}`}>
        <div
          className={`inline-block rounded-2xl px-3.5 py-2 text-left text-xs leading-relaxed sm:text-sm ${
            isUser
              ? 'rounded-tr-sm bg-brand-600 text-white dark:bg-violetAccent-600'
              : msg.error
                ? 'rounded-tl-sm border border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300'
                : 'rounded-tl-sm border border-slate-200 bg-slate-100 text-slate-800 dark:border-dark-border dark:bg-dark-card dark:text-slate-100'
          }`}
        >
          {msg.content}
        </div>

        {msg.bundle && <BundleSummary bundle={msg.bundle} />}
        {msg.comparison && <ComparisonTable comparison={msg.comparison} />}

        {msg.pendingCartAction && (
          <CartConfirmationBox
            action={msg.pendingCartAction}
            status={msg.cartStatus}
            onConfirm={(product, qty) => onConfirmCart(msg.id, product, qty)}
            onCancel={() => onCancelCart(msg.id)}
          />
        )}

        {Array.isArray(msg.products) && msg.products.length > 0 && (
          <div className="space-y-2 pt-0.5 text-left">
            {msg.products.map((p) => (
              <CopilotProductCard
                key={p._id}
                p={p}
                onRequestCart={onRequestCart}
                onViewDetails={onViewDetails}
              />
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}
