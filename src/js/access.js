import { CONFIG } from '../config.js';

/**
 * Проверка ключа доступа из URL (?key=...) или ручного ввода.
 */
export function normalizeCode(raw) {
  return String(raw || '').trim().toUpperCase();
}

export function isValidAccessCode(code) {
  const normalized = normalizeCode(code);
  if (!normalized) return false;
  return CONFIG.accessCodes.some((valid) => normalizeCode(valid) === normalized);
}

/**
 * Проверяет query-параметр ?key= или ?access= при загрузке страницы.
 * Если ключ валиден — возвращает код и аккуратно убирает параметр из адресной строки.
 */
export function checkUrlAccessKey() {
  try {
    const url = new URL(window.location.href);
    const param = url.searchParams.get('key') || url.searchParams.get('access');
    if (param && isValidAccessCode(param)) {
      url.searchParams.delete('key');
      url.searchParams.delete('access');
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
      return normalizeCode(param);
    }
  } catch {
    // ignore URL errors
  }
  return null;
}
