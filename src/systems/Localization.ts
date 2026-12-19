import tr from '../data/i18n/tr.json';
import en from '../data/i18n/en.json';
import { save } from './SaveManager';

const TABLES: Record<string, Record<string, string>> = { tr, en };

export function t(key: string, params: Record<string, string | number> = {}): string {
  const lang = save().data.settings.lang;
  const s = TABLES[lang][key] ?? TABLES.tr[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k) => String(params[k] ?? ''));
}

/** Turkish-aware uppercase (i -> İ, ı -> I) */
export const upper = (s: string) => s.toLocaleUpperCase(save().data.settings.lang === 'tr' ? 'tr-TR' : 'en-US');
