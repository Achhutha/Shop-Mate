import { useTheme } from '../context/ThemeContext';
import { FiSun, FiMoon } from 'react-icons/fi';

export default function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();

  return (
    <button
      onClick={toggleTheme}
      type="button"
      className="relative inline-flex h-9 items-center gap-2 rounded-full border border-slate-300 bg-slate-100 px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-200 dark:border-white/15 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
      aria-label="Toggle theme"
    >
      {theme === 'dark' ? (
        <>
          <FiSun className="h-4 w-4 text-amber-400"/>
          <span>Light</span>
        </>
      ) : (
        <>
          <FiMoon className="h-4 w-4 text-violet-400"/>
          <span>Dark</span>
        </>
      )}
    </button>
  );
}
