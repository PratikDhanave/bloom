import { useEffect, useState } from 'react';

export function useDarkMode() {
  const [dark, setDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem('bloom-dark') === 'true';
    } catch {
      // Default to system preference
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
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