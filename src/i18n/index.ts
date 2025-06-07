import en, { type Key } from './en';
import zh from './zh';
import ja from './ja';

export type Lang = 'zh-TW' | 'en' | 'ja';
export const LANGS: { id: Lang; label: string }[] = [
  { id: 'zh-TW', label: '繁體中文' },
  { id: 'en', label: 'English' },
  { id: 'ja', label: '日本語' },
];
export const DICTS = { 'zh-TW': zh, en, ja } as const;
export type { Key };

export function detectLang(nav = typeof navigator !== 'undefined' ? navigator.language : 'en'): Lang {
  const l = nav.toLowerCase();
  if (l.startsWith('ja')) return 'ja';
  if (l.startsWith('zh')) return 'zh-TW';
  return 'en';
}

export function translate(lang: Lang, key: Key, params?: Record<string, string | number>): string {
  let s: string = DICTS[lang][key] ?? en[key] ?? key;
  if (params) for (const [k, v] of Object.entries(params)) s = s.split(`{${k}}`).join(String(v));
  return s;
}
