import { useMemo, useState } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  flexRender,
} from '@tanstack/react-table';
import { ArrowUpDown, ArrowUp, ArrowDown, Search } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { HOME_CLIP_SHAPES } from './home/HomeActionButton';

export const HUD_PANEL_CLIP =
  'polygon(16px 0%, calc(100% - 16px) 0%, 100% 16px, 100% calc(100% - 16px), calc(100% - 16px) 100%, 16px 100%, 0% calc(100% - 16px), 0% 16px)';

export const HUD_PANEL_CLIP_SM =
  'polygon(10px 0%, calc(100% - 10px) 0%, 100% 10px, 100% calc(100% - 10px), calc(100% - 10px) 100%, 10px 100%, 0% calc(100% - 10px), 0% 10px)';

const RIM_GRADIENTS = {
  cyan: 'from-cyan-400/55 via-sky-500/35 to-violet-500/45',
  violet: 'from-violet-400/55 via-fuchsia-500/35 to-cyan-400/45',
  emerald: 'from-emerald-400/55 via-teal-400/35 to-cyan-400/45',
  amber: 'from-amber-400/55 via-orange-400/35 to-rose-400/45',
  rose: 'from-rose-400/55 via-pink-500/35 to-violet-500/45',
};

const LIGHT_RIM_GRADIENTS = {
  cyan: 'from-cyan-500/45 via-indigo-400/35 to-violet-400/40',
  violet: 'from-violet-500/45 via-fuchsia-400/35 to-cyan-400/40',
  emerald: 'from-emerald-500/45 via-teal-400/35 to-cyan-400/40',
  amber: 'from-amber-500/45 via-orange-400/35 to-rose-400/40',
  rose: 'from-rose-500/45 via-pink-400/35 to-violet-400/40',
};

export function hudInputCls(isDark, extra = '') {
  return `w-full rounded-lg border px-3 py-2 text-sm outline-none transition duration-300 ${
    isDark
      ? 'border-cyan-400/25 bg-slate-950/80 text-cyan-100 placeholder-violet-300/40 focus:border-cyan-300/75 focus:ring-2 focus:ring-cyan-400/20'
      : 'border-indigo-300/70 bg-white/90 text-indigo-950 placeholder-indigo-400/60 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-400/20'
  } ${extra}`;
}

export function hudLabelCls(isDark) {
  return `mb-1 block text-[11px] font-bold uppercase tracking-wider ${
    isDark ? 'text-violet-200/90' : 'text-indigo-800'
  }`;
}

/**
 * Chamfered HUD Panel with obsidian-glass surface in dark mode & frosted glass in light mode.
 */
export function CommandPanel({
  children,
  variant = 'cyan',
  small = false,
  className = '',
  innerClassName = '',
  glow = true,
  isDark: isDarkProp,
}) {
  const theme = useTheme();
  const isDark = isDarkProp ?? theme?.isDark ?? true;
  const clip = small ? HUD_PANEL_CLIP_SM : HUD_PANEL_CLIP;
  const rim = isDark
    ? RIM_GRADIENTS[variant] || RIM_GRADIENTS.cyan
    : LIGHT_RIM_GRADIENTS[variant] || LIGHT_RIM_GRADIENTS.cyan;

  return (
    <div
      style={{ clipPath: clip }}
      className={`relative bg-gradient-to-br ${rim} p-[1px] transition-all duration-500 ${
        glow && isDark ? 'shadow-[0_0_28px_rgba(34,211,238,0.08)]' : ''
      } ${className}`}
    >
      <div
        style={{ clipPath: clip }}
        className={`relative h-full w-full overflow-hidden backdrop-blur-xl transition-colors duration-300 ${
          isDark
            ? 'bg-slate-950/80 text-cyan-100'
            : 'bg-white/90 text-indigo-950'
        } ${innerClassName}`}
      >
        {glow && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-40"
            style={{
              backgroundImage: isDark
                ? 'radial-gradient(circle at 85% 15%, rgba(34,211,238,0.12), transparent 42%), radial-gradient(circle at 12% 88%, rgba(167,139,250,0.1), transparent 45%)'
                : 'radial-gradient(circle at 85% 15%, rgba(56,189,248,0.12), transparent 42%), radial-gradient(circle at 12% 88%, rgba(139,92,246,0.1), transparent 45%)',
            }}
          />
        )}
        <div className="relative z-10">{children}</div>
      </div>
    </div>
  );
}

const STAT_ACCENTS = {
  cyan: {
    text: 'text-cyan-200',
    lightText: 'text-cyan-900',
    sub: 'text-cyan-300/80',
    lightSub: 'text-cyan-700',
    icon: 'bg-cyan-500/15 text-cyan-300 border border-cyan-400/30',
    lightIcon: 'bg-cyan-100 text-cyan-700 border border-cyan-300',
  },
  violet: {
    text: 'text-violet-200',
    lightText: 'text-violet-900',
    sub: 'text-violet-300/80',
    lightSub: 'text-violet-700',
    icon: 'bg-violet-500/15 text-violet-300 border border-violet-400/30',
    lightIcon: 'bg-violet-100 text-violet-700 border border-violet-300',
  },
  emerald: {
    text: 'text-emerald-200',
    lightText: 'text-emerald-900',
    sub: 'text-emerald-300/80',
    lightSub: 'text-emerald-700',
    icon: 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30',
    lightIcon: 'bg-emerald-100 text-emerald-700 border border-emerald-300',
  },
  amber: {
    text: 'text-amber-200',
    lightText: 'text-amber-900',
    sub: 'text-amber-300/80',
    lightSub: 'text-amber-700',
    icon: 'bg-amber-500/15 text-amber-300 border border-amber-400/30',
    lightIcon: 'bg-amber-100 text-amber-700 border border-amber-300',
  },
  rose: {
    text: 'text-rose-200',
    lightText: 'text-rose-900',
    sub: 'text-rose-300/80',
    lightSub: 'text-rose-700',
    icon: 'bg-rose-500/15 text-rose-300 border border-rose-400/30',
    lightIcon: 'bg-rose-100 text-rose-700 border border-rose-300',
  },
};

export function CommandStatTile({
  label,
  value,
  sub,
  icon: Icon,
  variant = 'cyan',
  className = '',
  isDark: isDarkProp,
}) {
  const theme = useTheme();
  const isDark = isDarkProp ?? theme?.isDark ?? true;
  const acc = STAT_ACCENTS[variant] || STAT_ACCENTS.cyan;

  return (
    <CommandPanel variant={variant} small isDark={isDark} className={className} innerClassName="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={`text-[11px] font-bold uppercase tracking-widest ${isDark ? acc.sub : acc.lightSub}`}>
            {label}
          </p>
          <p className={`mt-1.5 truncate text-2xl font-extrabold tracking-tight ${isDark ? acc.text : acc.lightText}`}>
            {value}
          </p>
          {sub && (
            <p className={`mt-1 text-xs ${isDark ? 'text-violet-200/70' : 'text-indigo-700/80'}`}>
              {sub}
            </p>
          )}
        </div>
        {Icon && (
          <span
            style={{ clipPath: HOME_CLIP_SHAPES.chamferedHex }}
            className={`flex h-10 w-10 shrink-0 items-center justify-center ${isDark ? acc.icon : acc.lightIcon}`}
          >
            <Icon className="h-4 w-4" />
          </span>
        )}
      </div>
    </CommandPanel>
  );
}

const BADGE_PALETTES = {
  Pending: 'bg-amber-500/15 text-amber-200 border-amber-400/40',
  Confirmed: 'bg-sky-500/15 text-sky-200 border-sky-400/40',
  Processing: 'bg-indigo-500/15 text-indigo-200 border-indigo-400/40',
  Shipped: 'bg-violet-500/15 text-violet-200 border-violet-400/40',
  Delivered: 'bg-emerald-500/15 text-emerald-200 border-emerald-400/40',
  Completed: 'bg-emerald-500/15 text-emerald-200 border-emerald-400/40',
  Cancelled: 'bg-rose-500/15 text-rose-200 border-rose-400/40',
  Paid: 'bg-emerald-500/15 text-emerald-200 border-emerald-400/40',
  Failed: 'bg-rose-500/15 text-rose-200 border-rose-400/40',
  'Refund Pending': 'bg-amber-500/15 text-amber-200 border-amber-400/40',
  Active: 'bg-emerald-500/15 text-emerald-200 border-emerald-400/40',
  Blocked: 'bg-rose-500/15 text-rose-200 border-rose-400/40',
  Unverified: 'bg-amber-500/15 text-amber-200 border-amber-400/40',
  Paused: 'bg-slate-500/20 text-violet-200 border-violet-400/30',
  Featured: 'bg-amber-500/15 text-amber-200 border-amber-400/40',
  Hidden: 'bg-rose-500/15 text-rose-200 border-rose-400/40',
};

const LIGHT_BADGE_PALETTES = {
  Pending: 'bg-amber-100 text-amber-800 border-amber-300',
  Confirmed: 'bg-sky-100 text-sky-800 border-sky-300',
  Processing: 'bg-indigo-100 text-indigo-800 border-indigo-300',
  Shipped: 'bg-violet-100 text-violet-800 border-violet-300',
  Delivered: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  Completed: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  Cancelled: 'bg-rose-100 text-rose-800 border-rose-300',
  Paid: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  Failed: 'bg-rose-100 text-rose-800 border-rose-300',
  'Refund Pending': 'bg-amber-100 text-amber-800 border-amber-300',
  Active: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  Blocked: 'bg-rose-100 text-rose-800 border-rose-300',
  Unverified: 'bg-amber-100 text-amber-800 border-amber-300',
  Paused: 'bg-slate-100 text-slate-700 border-slate-300',
  Featured: 'bg-amber-100 text-amber-800 border-amber-300',
  Hidden: 'bg-rose-100 text-rose-800 border-rose-300',
};

export function CommandStatusBadge({ value, className = '', isDark: isDarkProp }) {
  const theme = useTheme();
  const isDark = isDarkProp ?? theme?.isDark ?? true;
  const cls = isDark
    ? BADGE_PALETTES[value] || 'bg-cyan-500/15 text-cyan-200 border-cyan-400/35'
    : LIGHT_BADGE_PALETTES[value] || 'bg-indigo-100 text-indigo-800 border-indigo-300';

  return (
    <span
      style={{ clipPath: HOME_CLIP_SHAPES.skewTrigger }}
      className={`inline-flex items-center border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${cls} ${className}`}
    >
      {value}
    </span>
  );
}

/**
 * Shared Recharts dark/light glass tooltip.
 */
export function CommandChartTooltip({ active, payload, label, formatter }) {
  const { isDark } = useTheme();
  if (!active || !payload?.length) return null;

  return (
    <div
      style={{ clipPath: HUD_PANEL_CLIP_SM }}
      className={`border px-3.5 py-2.5 text-xs shadow-2xl backdrop-blur-xl ${
        isDark
          ? 'border-cyan-400/35 bg-slate-950/95 text-cyan-100'
          : 'border-indigo-300 bg-white/95 text-indigo-950'
      }`}
    >
      {label !== undefined && (
        <p className={`mb-1 font-bold uppercase tracking-wider ${isDark ? 'text-cyan-300' : 'text-indigo-700'}`}>
          {label}
        </p>
      )}
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color || '#22d3ee' }}
              />
              <span className={isDark ? 'text-violet-200/85' : 'text-indigo-700'}>
                {entry.name}:
              </span>
            </span>
            <span className={`font-bold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
              {formatter ? formatter(entry.value, entry.name, entry.payload) : entry.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * @tanstack/react-table powered Command Showroom data table.
 */
export function CommandDataTable({
  data = [],
  columns = [],
  searchPlaceholder = 'Filter records...',
  searchable = false,
  emptyMessage = 'No telemetry records found.',
  isDark: isDarkProp,
}) {
  const theme = useTheme();
  const isDark = isDarkProp ?? theme?.isDark ?? true;
  const [sorting, setSorting] = useState([]);
  const [globalFilter, setGlobalFilter] = useState('');

  const safeData = useMemo(() => (Array.isArray(data) ? data : []), [data]);

  const table = useReactTable({
    data: safeData,
    columns,
    state: { sorting, globalFilter },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  });

  const rows = table.getRowModel().rows;

  return (
    <div className="space-y-3">
      {searchable && (
        <div className="relative max-w-xs">
          <Search
            className={`pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 ${
              isDark ? 'text-cyan-300/70' : 'text-indigo-500'
            }`}
          />
          <input
            value={globalFilter ?? ''}
            onChange={(e) => setGlobalFilter(e.target.value)}
            placeholder={searchPlaceholder}
            className={hudInputCls(isDark, 'pl-8 text-xs')}
          />
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            {table.getHeaderGroups().map((hg) => (
              <tr
                key={hg.id}
                className={`border-b ${
                  isDark ? 'border-cyan-400/20 bg-slate-900/70' : 'border-indigo-200 bg-indigo-50/80'
                }`}
              >
                {hg.headers.map((header) => {
                  const canSort = header.column.getCanSort();
                  const sorted = header.column.getIsSorted();
                  return (
                    <th
                      key={header.id}
                      onClick={canSort ? header.column.getToggleSortingHandler() : undefined}
                      className={`px-3.5 py-2.5 text-[11px] font-bold uppercase tracking-wider ${
                        canSort ? 'cursor-pointer select-none' : ''
                      } ${isDark ? 'text-cyan-300' : 'text-indigo-800'}`}
                    >
                      <div className="inline-flex items-center gap-1.5">
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        {canSort && (
                          <span className="opacity-70">
                            {sorted === 'asc' ? (
                              <ArrowUp className="h-3 w-3" />
                            ) : sorted === 'desc' ? (
                              <ArrowDown className="h-3 w-3" />
                            ) : (
                              <ArrowUpDown className="h-3 w-3" />
                            )}
                          </span>
                        )}
                      </div>
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody className={`divide-y ${isDark ? 'divide-cyan-400/10' : 'divide-indigo-100'}`}>
            {rows.map((row) => (
              <tr
                key={row.id}
                className={`transition-colors duration-200 ${
                  isDark ? 'hover:bg-cyan-400/[0.05]' : 'hover:bg-indigo-50/70'
                }`}
              >
                {row.getVisibleCells().map((cell) => (
                  <td
                    key={cell.id}
                    className={`px-3.5 py-3 text-sm ${
                      isDark ? 'text-violet-100' : 'text-indigo-950'
                    }`}
                  >
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td
                  colSpan={columns.length || 1}
                  className={`px-4 py-10 text-center text-sm ${
                    isDark ? 'text-violet-300/70' : 'text-indigo-600/80'
                  }`}
                >
                  {emptyMessage}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
