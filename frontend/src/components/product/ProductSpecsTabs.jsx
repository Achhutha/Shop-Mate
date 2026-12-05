import { useState } from 'react';
import { FaMicrochip, FaShieldAlt, FaTruck, FaUndo, FaCheckCircle } from 'react-icons/fa';

const TABS = [
  { id: 'specs', label: 'Specifications', icon: FaMicrochip },
  { id: 'warranty', label: 'Warranty & Care', icon: FaShieldAlt },
  { id: 'shipping', label: 'Shipping & Returns', icon: FaTruck },
];

export default function ProductSpecsTabs({ specifications = [], description = '' }) {
  const [tab, setTab] = useState('specs');

  return (
    <section className="card overflow-hidden border-white/10 bg-[#13152b] ring-1 ring-violet-500/20">
      <div className="flex flex-wrap gap-1 border-b border-white/10 bg-[#090a14]/60 p-2">
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
                active
                  ? 'bg-violet-600 text-white shadow-sm shadow-violet-950/50'
                  : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
              }`}
            >
              <Icon className="text-xs" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      <div className="p-5 sm:p-6">
        {tab === 'specs' && (
          <div className="space-y-5">
            {specifications.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {specifications.map((s, i) => (
                  <div
                    key={`${s.key}-${i}`}
                    className="flex flex-col justify-between rounded-lg border border-white/10 bg-[#090a14]/60 px-4 py-3"
                  >
                    <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
                      {s.key}
                    </span>
                    <span className="mt-1 text-sm font-semibold text-slate-100">
                      {s.value}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-400">
                No detailed technical specifications listed for this product.
              </p>
            )}
            {description && (
              <div className="rounded-lg border border-white/10 bg-[#090a14]/40 p-4">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-violet-400">
                  Product Overview
                </h4>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-300">
                  {description}
                </p>
              </div>
            )}
          </div>
        )}

        {tab === 'warranty' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-white/10 bg-[#090a14]/60 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <FaShieldAlt className="text-violet-400" />
                <span>Standard Coverage</span>
              </div>
              <p className="mt-2 text-sm text-slate-400">
                Backed by manufacturer warranty against manufacturing defects. Keep your Shopmate order invoice for seamless claim support.
              </p>
            </div>
            <div className="rounded-lg border border-white/10 bg-[#090a14]/60 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <FaCheckCircle className="text-emerald-400" />
                <span>Quality Assurance</span>
              </div>
              <p className="mt-2 text-sm text-slate-400">
                Every unit undergoes multi-point inspection before dispatch to ensure authentic, defect-free delivery.
              </p>
            </div>
          </div>
        )}

        {tab === 'shipping' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-white/10 bg-[#090a14]/60 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <FaTruck className="text-violet-400" />
                <span>Fast & Tracked Dispatch</span>
              </div>
              <p className="mt-2 text-sm text-slate-400">
                Orders are processed within 24 hours with real-time tracking updates. Supports both online payment and Cash on Delivery (COD).
              </p>
            </div>
            <div className="rounded-lg border border-white/10 bg-[#090a14]/60 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <FaUndo className="text-violet-400" />
                <span>7-Day Easy Replacement</span>
              </div>
              <p className="mt-2 text-sm text-slate-400">
                Eligible for hassle-free replacement within 7 days of delivery for damaged, defective, or mismatched items.
              </p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
