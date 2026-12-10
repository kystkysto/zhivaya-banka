import { CONFIG } from '../config.js?v=7';

/**
 * Проверка ключа доступа с определением уровня тарифа ('base' | 'pro' | null).
 */
export function normalizeCode(raw) {
  return String(raw || '').trim().toUpperCase();
}

export function resolveAccessTier(code) {
  const normalized = normalizeCode(code);
  if (!normalized) return null;
  if (CONFIG.accessCodes.pro.some((valid) => normalizeCode(valid) === normalized)) {
    return 'pro';
  }
  if (CONFIG.accessCodes.base.some((valid) => normalizeCode(valid) === normalized)) {
    return 'base';
  }
  return null;
}

export function isValidAccessCode(code) {
  return resolveAccessTier(code) !== null;
}

/**
 * Проверяет query-параметр ?key= или ?access= при загрузке страницы.
 * Возвращает { code, tier } и аккуратно убирает параметр из адресной строки.
 */
export function checkUrlAccessKey() {
  try {
    const url = new URL(window.location.href);
    const param = url.searchParams.get('key') || url.searchParams.get('access');
    const tier = resolveAccessTier(param);
    if (param && tier) {
      url.searchParams.delete('key');
      url.searchParams.delete('access');
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
      return { code: normalizeCode(param), tier };
    }
  } catch {
    // ignore URL errors
  }
  return null;
}
