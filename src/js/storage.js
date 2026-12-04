/**
 * Хранение прогресса ученицы в localStorage браузера.
 * Все отметки кормления, роста, заметок, температуры, чек-листов и вопросов сохраняются автоматически.
 */

const STORAGE_KEY = 'zhivaya_banka_state_v1';

function defaultState() {
  return {
    unlocked: false,
    accessCodeUsed: null,
    activeDay: 1,
    startDate: null, // ISO 'YYYY-MM-DD'
    kitchenTemp: 24,
    prepDone: {}, // { jar: true, ... }
    days: {}, // { 1: { fed: true, growth: 'x1.5', note: '...' }, ... }
    day7Checks: {}, // { doubles: true, ... }
    starterName: '',
    questions: [], // [{ id, date, name, day, temp, text, sentVia }]
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    return {
      ...defaultState(),
      ...parsed,
      prepDone: { ...(parsed.prepDone || {}) },
      days: { ...(parsed.days || {}) },
      day7Checks: { ...(parsed.day7Checks || {}) },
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
    // Ignore storage quota / private mode errors gracefully
  }
}

export function resetProgress(state) {
  const fresh = defaultState();
  fresh.unlocked = state.unlocked;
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
