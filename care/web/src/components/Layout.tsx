import { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import NotificationBell from './NotificationBell';
import { useI18n, SUPPORTED_LOCALES, LOCALE_LABELS } from '../i18n';
import type { Locale } from '../i18n';

const nav = [
  { to: '/', label: 'Vision Board' },
  { to: '/affirmations', label: 'Affirmations' },
  { to: '/gratitude', label: 'Gratitude Journal' },
  { to: '/dream-goals', label: 'Dream Goals' },
  { to: '/settings', label: 'Settings' },
];

function useDarkMode() {
  const [dark, setDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem('bloom-dark') === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (dark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('bloom-dark', String(dark));
    } catch {
      // ignore
    }
  }, [dark]);

  const toggle = () => {
    document.documentElement.classList.toggle('dark');
    setDark((prev) => !prev);
  };

  return { dark, toggle };
}

export default function Layout() {
  const { dark, toggle } = useDarkMode();
  const { locale, setLocale } = useI18n();

  return (
    <div className="min-h-screen flex bg-white dark:bg-gray-50 text-google-800 dark:text-gray-900">
      <aside className="w-56 bg-gray-50 dark:bg-gray-100 border-r border-google-200 dark:border-gray-200 flex flex-col">
        {/* Sidebar header */}
        <div className="px-4 py-4 border-b border-google-200 dark:border-gray-200 flex items-center justify-between">
          <div>
            <div className="font-semibold text-google-800 dark:text-gray-900">Bloom</div>
            <div className="text-xs text-google-400 dark:text-gray-500">Manifestation App</div>
          </div>
          <div className="flex items-center gap-1">
            {/* Language selector - Google-style dropdown */}
            <div className="relative">
              <select
                value={locale}
                onChange={(e) => setLocale(e.target.value as Locale)}
                aria-label="Select language"
                className="appearance-none bg-white dark:bg-gray-200 text-xs pl-5 pr-1 py-1 rounded-md
                           hover:bg-google-100 dark:hover:bg-gray-300
                           text-google-700 dark:text-gray-700 transition-colors cursor-pointer
                           border border-google-200 dark:border-gray-300 focus:outline-none focus:ring-2
                           focus:ring-google-500"
              >
                {SUPPORTED_LOCALES.map((l) => (
                  <option key={l} value={l}>{LOCALE_LABELS[l]}</option>
                ))}
              </select>
              {/* Globe icon positioned over the select */}
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-3.5 w-3.5 absolute left-1 top-1/2 -translate-y-1/2 pointer-events-none
                           text-google-500 dark:text-gray-500"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path strokeLinecap="round" strokeLinejoin="round"
                  d="M21 12a9 9 0 11-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0
                     01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657
                     0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
              </svg>
            </div>
            {/* Dark / light toggle - Google Material style */}
            <button
              onClick={toggle}
              aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-1.5 rounded-full hover:bg-google-100 dark:hover:bg-gray-300
                         text-google-700 dark:text-gray-700 transition-colors"
            >
              {dark ? (
                /* Sun icon - light mode */
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none"
                     viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round"
                    d="M12 3v1m0 16v1m8.66-9H21M3 12H2m15.364-6.364l-.707.707
                       M6.343 17.657l-.707.707m12.728 0l-.707-.707M6.343
                       6.343l-.707-.707M12 8a4 4 0 100 8 4 4 0 000-8z" />
                </svg>
              ) : (
                /* Moon icon - dark mode */
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none"
                     viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round"
                    d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" />
                </svg>
              )}
            </button>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-2 space-y-1 overflow-y-auto">
          {nav.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.to === '/'}
              className={({ isActive }) =>
                isActive ? 'nav-link nav-link-active' : 'nav-link'
              }
            >
              {n.label}
            </NavLink>
          ))}
        </nav>

        <div className="px-4 py-3 border-t border-google-200 dark:border-gray-200 space-y-2">
          <div className="text-xs text-google-400 dark:text-gray-500 text-center">
            Bloom — Manifest your dreams
          </div>
        </div>
      </aside>

      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top header bar - Google Material style */}
        <header className="h-10 flex items-center justify-end px-4 border-b border-google-200 dark:border-gray-200 bg-gray-50 dark:bg-gray-200 shrink-0">
          <NotificationBell />
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto bg-white dark:bg-gray-100">
          <Outlet />
        </main>
      </div>
    </div>
  );
}