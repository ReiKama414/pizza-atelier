import { useCallback, useSyncExternalStore } from 'react';
import { translate, type Key } from '../i18n';
import { useStore, type Theme } from '../store/useStore';

export function useT(): (key: Key, params?: Record<string, string | number>) => string {
  const lang = useStore((s) => s.lang);
  return useCallback((key, params) => translate(lang, key, params), [lang]);
}

function mq(query: string) {
  return {
    subscribe: (cb: () => void) => {
      const m = window.matchMedia(query);
      m.addEventListener('change', cb);
      return () => m.removeEventListener('change', cb);
    },
    get: () => window.matchMedia(query).matches,
  };
}
const dark = mq('(prefers-color-scheme: dark)');
const reduced = mq('(prefers-reduced-motion: reduce)');

export function resolveTheme(theme: Theme, systemDark: boolean): 'dark' | 'light' {
  return theme === 'system' ? (systemDark ? 'dark' : 'light') : theme;
}

export function useResolvedTheme(): 'dark' | 'light' {
  const theme = useStore((s) => s.theme);
  const sys = useSyncExternalStore(dark.subscribe, dark.get, () => true);
  return resolveTheme(theme, sys);
}

export function useReducedMotion(): boolean {
  return useSyncExternalStore(reduced.subscribe, reduced.get, () => false);
}

export function download(data: Blob | string, filename: string, mime = 'application/json'): void {
  const blob = typeof data === 'string' ? new Blob([data], { type: mime }) : data;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
