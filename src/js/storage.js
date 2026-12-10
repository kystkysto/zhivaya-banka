/**
 * Хранение прогресса ученицы в localStorage браузера.
 */

const STORAGE_KEY = 'zhivaya_banka_state_v2';

function defaultState() {
  return {
    unlocked: false,
    tier: 'base', // 'base' | 'pro'
    accessCodeUsed: null,
    activeModule: 'starter', // 'starter' | 'tartine' | 'bonuses'
    activeDay: 1,
    portionScale: 'economy', // 'economy' (50 г) | 'classic' (100 г)
    startDate: null,
    kitchenTemp: 26,
    prepDone: {},
    days: {},
    day7Checks: {},
    starterName: '',
    tartineLoaves: 1, // 1 (350 г муки) | 2 (750 г муки)
    tartineHydration: 70, // 70 | 74
    tartineDone: {}, // { 1: true, ... }
    tartineFolds: [false, false, false, false],
    questions: [],
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('zhivaya_banka_state_v1');
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    return {
      ...defaultState(),
      ...parsed,
      prepDone: { ...(parsed.prepDone || {}) },
      days: { ...(parsed.days || {}) },
      day7Checks: { ...(parsed.day7Checks || {}) },
      tartineDone: { ...(parsed.tartineDone || {}) },
      tartineFolds:
        Array.isArray(parsed.tartineFolds) && parsed.tartineFolds.length === 4
          ? parsed.tartineFolds
          : [false, false, false, false],
      questions: Array.isArray(parsed.questions) ? parsed.questions : [],
    };
  } catch {
    return defaultState();
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function resetProgress(state) {
  const fresh = defaultState();
  fresh.unlocked = state.unlocked;
  fresh.tier = state.tier;
  fresh.accessCodeUsed = state.accessCodeUsed;
  saveState(fresh);
  return fresh;
}

export function todayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDayDate(startDateIso, dayNumber) {
  if (!startDateIso) return '';
  const parts = startDateIso.split('-').map(Number);
  if (parts.length !== 3) return '';
  const dt = new Date(parts[0], parts[1] - 1, parts[2] + (dayNumber - 1));
  return dt.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
}

export function formatFullDate(dateObj = new Date()) {
  return dateObj.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}
