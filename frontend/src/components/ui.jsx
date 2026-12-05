import { Navigate, useLocation } from 'react-router-dom';
import { FaStar, FaRegStar } from 'react-icons/fa';
import { useAuth } from '../context/AuthContext';

export const Spinner = ({ className = 'py-20' }) => (
  <div className={`flex justify-center ${className}`}><div className="h-9 w-9 animate-spin rounded-full border-4 border-brand-100 border-t-brand-600" /></div>
);
export const ErrorBox = ({ msg }) => msg ? <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300 dark:border dark:border-red-900/50">{msg}</div> : null;
export const Empty = ({ children }) => <div className="py-16 text-center text-slate-500 dark:text-slate-400">{children}</div>;

export const Stars = ({ value = 0, count }) => (
  <span className="inline-flex items-center gap-0.5 text-amber-400 text-sm">
    {[1, 2, 3, 4, 5].map((i) => (value >= i - 0.25 ? <FaStar key={i} /> : <FaRegStar key={i} />))}
    {count !== undefined && <span className="ml-1 text-xs text-slate-500">({count})</span>}
  </span>
);

export const Logo = ({ light }) => (
  <span className="inline-flex items-center gap-2 font-extrabold text-xl">
    <svg width="30" height="30" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#4f46e5" /><path d="M18 20h28L26 44h20" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" /></svg>
    <span className={light ? 'text-white' : 'text-slate-900 dark:text-white'}>Shopmate</span>
  </span>
);

export function Protected({ children, admin }) {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to={admin ? '/admin/login' : '/login'} state={{ from: loc.pathname + loc.search }} replace />;
  if (admin && user.role !== 'admin') return <Navigate to="/" replace />;
  return children;
}

export const Pagination = ({ page, pages, onChange }) => pages > 1 && (
  <div className="mt-8 flex flex-wrap justify-center gap-1">
    {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
      <button key={p} onClick={() => onChange(p)} className={`h-9 w-9 rounded-lg text-sm font-semibold transition-colors ${p === page ? 'bg-brand-600 text-white dark:bg-violetAccent-600' : 'border border-slate-200 bg-white hover:bg-slate-100 dark:border-dark-border dark:bg-dark-card dark:text-slate-200 dark:hover:bg-dark-surface'}`}>{p}</button>
    ))}
  </div>
);
