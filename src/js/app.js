import { CONFIG } from '../config.js?v=7';
import { STAGES } from '../data/days.js';
import { PANIC_CARDS } from '../data/panic.js';
import { PREP_ITEMS, DAY7_CHECKLIST, getTempGuidance } from '../data/prep.js';
import {
  WHY_CARDS,
  BREAD_PRESETS,
  calculateBreadFormula,
  getTartineFormula,
  getTartineSteps,
  BONUS_RECIPES,
  DISCARD_RECIPES,
} from '../data/bread.js';
import {
  loadState,
  saveState,
  resetProgress,
  todayIso,
  formatDayDate,
  formatFullDate,
} from './storage.js';
import { resolveAccessTier, checkUrlAccessKey, normalizeCode } from './access.js';
import { downloadStarterPassport } from './passport.js';
import { downloadGiftCertificate } from './gift-certificate.js?v=7';

let state = loadState();
let currentView = 'landing'; // 'landing' | 'workspace'
let landingPreviewDay = 1;
let openPanicId = null;
let prepOpen = false;

// Локальное состояние бесплатного калькулятора на Витрине
const calcState = {
  presetId: BREAD_PRESETS[0].id,
  flour: BREAD_PRESETS[0].defaultFlour,
  hydration: BREAD_PRESETS[0].hydration,
  startTime: '08:30',
};

// Локальное состояние конструктора подарочного сертификата
const giftState = {
  tierId: 'pro',
  recipientName: 'Кате',
  senderNote: 'Пусть на твоей кухне всегда пахнет уютом, тишиной и свежим хлебом по утрам.',
};

const GROWTH_OPTIONS = [
  { id: 'none', label: 'Пока тихо' },
  { id: 'slight', label: '+20–30%' },
  { id: 'x15', label: 'В 1.5 раза' },
  { id: 'x2', label: '×2 и выше!' },
];

/* =========================================================
   ИНИЦИАЛИЗАЦИЯ
   ========================================================= */
document.addEventListener('DOMContentLoaded', () => {
  applyConfigText();

  const urlAccess = checkUrlAccessKey();
  if (urlAccess) {
    state.unlocked = true;
    state.tier = urlAccess.tier;
    state.accessCodeUsed = urlAccess.code;
    saveState(state);
    currentView = 'workspace';
    showToast(
      urlAccess.tier === 'pro'
        ? 'Полный доступ открыт: закваска, первый тартин и бонусы.'
        : 'Доступ открыт. Добро пожаловать в дневник закваски.'
    );
  } else if (state.unlocked) {
    currentView = 'workspace';
  }

  const prepCount = Object.values(state.prepDone).filter(Boolean).length;
  prepOpen = prepCount < PREP_ITEMS.length && state.activeDay === 1;

  renderWhyCards();
  bindStaticEvents();
  renderCalculator();
  renderGiftBuilder();
  renderAll();
});

function applyConfigText() {
  document.title = `${CONFIG.brandName} — ${CONFIG.lessonTitle}`;

  setText('[data-brand-name]', CONFIG.brandName);
  setText('[data-lesson-badge]', CONFIG.lessonBadge);
  setText('[data-author-name]', CONFIG.authorName);
  setText('[data-author-signature]', CONFIG.authorSignature);
  setText('[data-author-quote]', CONFIG.authorQuote);

  setText('[data-price-base]', `${CONFIG.tiers.base.priceRub.toLocaleString('ru-RU')} ₽`);
  setText('[data-old-price-base]', `${CONFIG.tiers.base.oldPriceRub.toLocaleString('ru-RU')} ₽`);
  setText('[data-price-pro]', `${CONFIG.tiers.pro.priceRub.toLocaleString('ru-RU')} ₽`);
  setText('[data-old-price-pro]', `${CONFIG.tiers.pro.oldPriceRub.toLocaleString('ru-RU')} ₽`);

  setText('[data-tg-name]', CONFIG.telegramChannelName);
  setText('[data-tg-handle]', CONFIG.telegramHandle);

  setHref('[data-payment-base]', CONFIG.tiers.base.paymentUrl);
  setHref('[data-payment-pro]', CONFIG.tiers.pro.paymentUrl);
  setHref('[data-payment-gift]', CONFIG.giftPaymentUrl);
  setHref('[data-tg-link]', CONFIG.telegramChannelUrl);
  document.querySelectorAll('[data-ig-link]').forEach((el) => {
    if (CONFIG.instagramUrl) {
      el.setAttribute('href', CONFIG.instagramUrl);
      el.classList.remove('hidden');
    } else {
      el.classList.add('hidden');
    }
  });

  document.querySelectorAll('[data-demo-only]').forEach((el) => {
    el.classList.toggle('hidden', !CONFIG.demoMode);
  });
}

function bindStaticEvents() {
  document.querySelectorAll('[data-action="open-access-modal"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (state.unlocked) {
        switchView('workspace');
      } else {
        openAccessModal();
      }
    });
  });

  document.querySelectorAll('[data-action="open-demo"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.unlocked = true;
      state.tier = 'pro';
      state.accessCodeUsed = 'DEMO';
      if (!state.startDate) state.startDate = todayIso();
      saveState(state);
      switchView('workspace');
      showToast('Открыт полный доступ для просмотра: закваска, тартин и бонусы.');
    });
  });

  document.querySelectorAll('[data-action="go-landing"]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      switchView('landing');
    });
  });

  document.querySelectorAll('[data-action="go-workspace"]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      if (state.unlocked) {
        switchView('workspace');
      } else {
        openAccessModal();
      }
    });
  });

  // Модалка входа по коду доступа
  const modal = document.getElementById('access-modal');
  document.getElementById('access-modal-close')?.addEventListener('click', closeAccessModal);
  modal?.addEventListener('click', (e) => {
    if (e.target === modal) closeAccessModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal && !modal.classList.contains('hidden')) {
      closeAccessModal();
    }
  });

  document.getElementById('demo-code-base')?.addEventListener('click', () => {
    const input = document.getElementById('access-code-input');
    if (input) {
      input.value = CONFIG.accessCodes.base[0] || 'ZHIVAYA2026';
      input.focus();
    }
  });

  document.getElementById('demo-code-pro')?.addEventListener('click', () => {
    const input = document.getElementById('access-code-input');
    if (input) {
      input.value = CONFIG.accessCodes.pro[0] || 'TARTINE2026';
      input.focus();
    }
  });

  document.getElementById('access-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.getElementById('access-code-input');
    const errEl = document.getElementById('access-error');
    const code = normalizeCode(input?.value);
    const tier = resolveAccessTier(code);

    if (tier) {
      state.unlocked = true;
      state.tier = tier;
      state.accessCodeUsed = code;
      if (!state.startDate) state.startDate = todayIso();
      saveState(state);
      errEl?.classList.add('hidden');
      closeAccessModal();
      switchView('workspace');
      showToast(
        tier === 'pro'
          ? 'Код принят! Открыт Расширенный тариф (Закваска + Тартин + Бонусы).'
          : 'Код принят! Открыт Базовый тариф (Закваска с нуля).'
      );
    } else if (errEl) {
      errEl.textContent = 'Код не подошёл. Проверь пробелы или скопируй код из сообщения после оплаты.';
      errEl.classList.remove('hidden');
    }
  });

  // События внутри Рабочей зоны
  document.getElementById('prep-toggle-btn')?.addEventListener('click', () => {
    prepOpen = !prepOpen;
    renderPrepSection();
  });

  document.getElementById('start-today-btn')?.addEventListener('click', () => {
    state.startDate = todayIso();
    saveState(state);
    renderWorkspaceHeader();
    renderDayTabs();
    showToast('Отсчёт старта записан! Иди в своём темпе, ориентируясь на банку.');
  });

  document.getElementById('reset-progress-btn')?.addEventListener('click', () => {
    if (window.confirm('Сбросить все отметки, чтобы начать новую банку и новый хлеб с нуля?')) {
      state = resetProgress(state);
      renderWorkspace();
      showToast('Дневник очищен. Можно запускать новую банку!');
    }
  });

  document.getElementById('kitchen-temp-slider')?.addEventListener('input', (e) => {
    state.kitchenTemp = Number(e.target.value);
    saveState(state);
    renderTempWidget();
    syncCauldronDefaults();
  });

  // Масштаб порции (50 г vs 100 г муки)
  document.querySelectorAll('[data-scale-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.portionScale = btn.dataset.scaleBtn;
      saveState(state);
      renderScaleButtons();
      renderActiveDay();
    });
  });

  // Конструктор подарочного сертификата
  document.querySelectorAll('[data-gift-tier]').forEach((btn) => {
    btn.addEventListener('click', () => {
      giftState.tierId = btn.dataset.giftTier;
      renderGiftBuilder();
    });
  });

  document.getElementById('gift-recipient-input')?.addEventListener('input', (e) => {
    giftState.recipientName = e.target.value;
    renderGiftPreviewOnly();
  });

  document.getElementById('gift-note-input')?.addEventListener('input', (e) => {
    giftState.senderNote = e.target.value;
    renderGiftPreviewOnly();
  });

  document.getElementById('gift-download-btn')?.addEventListener('click', () => {
    downloadGiftCertificate({
      tierId: giftState.tierId,
      recipientName: giftState.recipientName || 'Кате',
      senderNote: giftState.senderNote,
      promoCode: giftState.tierId === 'base' ? 'ZHIVAYA2026' : 'GIFT2026',
    });
    showToast('Открытка-сертификат PNG скачана! Её можно сразу отправить в мессенджер или распечатать.');
  });

  // Калькулятор — привязка инпутов
  document.getElementById('calc-flour-slider')?.addEventListener('input', (e) => {
    calcState.flour = Number(e.target.value);
    renderCalculator();
  });

  document.getElementById('calc-hydration-slider')?.addEventListener('input', (e) => {
    calcState.hydration = Number(e.target.value);
    renderCalculator();
  });

  document.getElementById('calc-start-time')?.addEventListener('input', (e) => {
    calcState.startTime = e.target.value || '08:30';
    renderCalculator();
  });

  document.getElementById('calc-copy-btn')?.addEventListener('click', copyCalculatorRecipe);

  // Форма «Вопросы в общий котёл»
  document.getElementById('cauldron-form')?.addEventListener('submit', handleQuestionSubmit);
}

function switchView(view) {
  currentView = view;
  renderAll();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderAll() {
  const landingEl = document.getElementById('landing-view');
  const workspaceEl = document.getElementById('workspace-view');
  const topbarLandingBtns = document.getElementById('topbar-landing-actions');
  const topbarWsBtns = document.getElementById('topbar-workspace-actions');
  const nyRibbon = document.getElementById('ny-ribbon');

  const isWs = currentView === 'workspace' && state.unlocked;
  landingEl?.classList.toggle('hidden', isWs);
  workspaceEl?.classList.toggle('hidden', !isWs);
  topbarLandingBtns?.classList.toggle('hidden', isWs);
  topbarWsBtns?.classList.toggle('hidden', !isWs);
  nyRibbon?.classList.toggle('hidden', isWs);

  if (isWs) {
    renderWorkspace();
  } else {
    renderLandingPreview();
  }
}

/* =========================================================
   ВИТРИНА: 5 КАРТОЧЕК ФИЛОСОФИИ ВИКИ
   ========================================================= */
function renderWhyCards() {
  const grid = document.getElementById('why-cards-grid');
  if (!grid) return;
  grid.innerHTML = WHY_CARDS.map(
    (c) => `
      <article class="why-row">
        <h3>${escapeHtml(c.title)}</h3>
        <p>${escapeHtml(c.text)}</p>
      </article>
    `
  ).join('');
}

/* =========================================================
   ВИТРИНА: БЕСПЛАТНЫЙ КАЛЬКУЛЯТОР ХЛЕБА НА ЗАКВАСКЕ
   ========================================================= */
function renderCalculator() {
  const presetsWrap = document.getElementById('calc-presets');
  const quickFlourWrap = document.getElementById('calc-flour-quick');
  const resultsWrap = document.getElementById('calc-results');
  if (!presetsWrap || !resultsWrap) return;

  const preset = BREAD_PRESETS.find((p) => p.id === calcState.presetId) || BREAD_PRESETS[0];

  presetsWrap.innerHTML = BREAD_PRESETS.map(
    (p) => `
      <button type="button" class="calc-preset-btn ${p.id === preset.id ? 'is-active' : ''}" data-calc-preset="${p.id}">
        <strong>${escapeHtml(p.short)}</strong>
        <span>${p.wholeWheatPct ? `${100 - p.wholeWheatPct}% в/с + ${p.wholeWheatPct}% ЦЗ` : '100% пшеничная'} · ${p.hydration}% воды</span>
      </button>
    `
  ).join('');

  presetsWrap.querySelectorAll('[data-calc-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = BREAD_PRESETS.find((p) => p.id === btn.dataset.calcPreset);
      if (next) {
        calcState.presetId = next.id;
        calcState.flour = next.defaultFlour;
        calcState.hydration = next.hydration;
        renderCalculator();
      }
    });
  });

  if (quickFlourWrap) {
    const weights = [
      { g: 350, label: '350 г · 1 тартин' },
      { g: 500, label: '500 г · большой' },
      { g: 750, label: '750 г · 2 тартина' },
      { g: 1000, label: '1000 г · семье' },
    ];
    quickFlourWrap.innerHTML = weights
      .map(
        (w) => `
          <button type="button" class="calc-chip ${calcState.flour === w.g ? 'is-active' : ''}" data-quick-flour="${w.g}">
            ${w.label}
          </button>
        `
      )
      .join('');
    quickFlourWrap.querySelectorAll('[data-quick-flour]').forEach((btn) => {
      btn.addEventListener('click', () => {
        calcState.flour = Number(btn.dataset.quickFlour);
        renderCalculator();
      });
    });
  }

  const flourSlider = document.getElementById('calc-flour-slider');
  const hydSlider = document.getElementById('calc-hydration-slider');
  const timeInput = document.getElementById('calc-start-time');
  if (flourSlider) flourSlider.value = String(calcState.flour);
  if (hydSlider) hydSlider.value = String(calcState.hydration);
  if (timeInput) timeInput.value = calcState.startTime;

  setText('#calc-flour-val', `${calcState.flour} г`);
  setText('#calc-hydration-val', `${calcState.hydration}%`);
  setText('#calc-preset-note', preset.note);

  const f = calculateBreadFormula({
    preset,
    flourGrams: calcState.flour,
    hydrationPct: calcState.hydration,
    startTime: calcState.startTime,
  });

  resultsWrap.innerHTML = `
    <div class="calc-results__top">
      <div>
        <div class="eyebrow-meta tabular">Выход ~${f.totalDough} г · ${f.loaves} ${pluralLoaf(f.loaves)} по ~${f.perLoaf} г · холод ${escapeHtml(preset.coldHours)}</div>
        <h3 style="font-size: 1.32rem; margin-top: 4px;">${escapeHtml(preset.name)}</h3>
      </div>
    </div>

    <div class="calc-formula-list">
      <div class="calc-formula-row">
        <div>
          Пшеничная мука (в/с или 1 сорт)
          <small>${100 - preset.wholeWheatPct}% (общая мука всегда = 100%)</small>
        </div>
        <strong class="tabular">${f.whiteFlour} г</strong>
      </div>
      ${
        f.wholeWheat > 0
          ? `
            <div class="calc-formula-row">
              <div>
                Цельнозерновая мука (для аромата и пользы)
                <small>${preset.wholeWheatPct}% от всей муки</small>
              </div>
              <strong class="tabular">${f.wholeWheat} г</strong>
            </div>
          `
          : ''
      }
      <div class="calc-formula-row">
        <div>
          Вода некипячёная (${f.hydration}% — в 2 этапа)
          <small>${f.mainWater} г сразу на автолиз · ${f.reserveWater} г отложить (доливать только по ощущениям!)</small>
        </div>
        <strong class="tabular">${f.totalWater} г</strong>
      </div>
      <div class="calc-formula-row">
        <div>
          Активная закваска на пике (${preset.starterPct}%)
          <small>Утром 1:2:2 смешай: ${f.levainSeed} г стартера + ${f.levainWater} г воды + ${f.levainFlour} г муки</small>
        </div>
        <strong class="tabular">${f.starter} г</strong>
      </div>
      <div class="calc-formula-row">
        <div>
          Соль (${preset.saltPct}%)
          <small>Вводим после закваски — тесто сразу перестанет липнуть к рукам</small>
        </div>
        <strong class="tabular">${f.salt} г</strong>
      </div>
    </div>

    <div class="calc-timeline">
      <div class="calc-timeline__title">Таймлайн на сутки (если кормишь закваску в ${escapeHtml(calcState.startTime)})</div>
      <div class="calc-timeline__items">
        ${f.timeline
          .map(
            (step) => `
              <div class="calc-timeline__item">
                <span class="calc-timeline__time tabular">${escapeHtml(step.time)}</span>
                <span class="calc-timeline__desc"><strong>${escapeHtml(step.title)}:</strong> ${escapeHtml(step.detail)}</span>
              </div>
            `
          )
          .join('')}
      </div>
    </div>
  `;
}

function copyCalculatorRecipe() {
  const preset = BREAD_PRESETS.find((p) => p.id === calcState.presetId) || BREAD_PRESETS[0];
  const f = calculateBreadFormula({
    preset,
    flourGrams: calcState.flour,
    hydrationPct: calcState.hydration,
    startTime: calcState.startTime,
  });

  const lines = [
    `${preset.name} (${f.loaves} ${pluralLoaf(f.loaves)}, ~${f.totalDough} г теста)`,
    `• Пшеничная мука: ${f.whiteFlour} г`,
    f.wholeWheat > 0 ? `• Цельнозерновая мука: ${f.wholeWheat} г` : null,
    `• Вода (${f.hydration}%): ${f.totalWater} г (${f.mainWater} г на автолиз + ${f.reserveWater} г после соли)`,
    `• Активная закваска: ${f.starter} г (утром 1:2:2: ${f.levainSeed} г + ${f.levainWater} г воды + ${f.levainFlour} г муки)`,
    `• Соль: ${f.salt} г`,
    `• Выпечка: ${preset.bakeTemp}`,
    ``,
    `Расчёт из калькулятора «${CONFIG.brandName}» (${CONFIG.telegramHandle})`,
  ]
    .filter((v) => v !== null)
    .join('\n');

  navigator.clipboard?.writeText(lines).then(
    () => showToast('Рецепт скопирован! Можно вставить в заметки или отправить подруге.'),
    () => showToast('Не удалось скопировать автоматически — выдели текст вручную.')
  );
}

/* =========================================================
   ВИТРИНА: КОНСТРУКТОР ПОДАРОЧНОГО СЕРТИФИКАТА
   ========================================================= */
function renderGiftBuilder() {
  document.querySelectorAll('[data-gift-tier]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.giftTier === giftState.tierId);
  });
  const recInput = document.getElementById('gift-recipient-input');
  const noteInput = document.getElementById('gift-note-input');
  if (recInput && recInput.value !== giftState.recipientName) recInput.value = giftState.recipientName;
  if (noteInput && noteInput.value !== giftState.senderNote) noteInput.value = giftState.senderNote;
  renderGiftPreviewOnly();
}

function renderGiftPreviewOnly() {
  const tier = giftState.tierId === 'base' ? CONFIG.tiers.base : CONFIG.tiers.pro;
  setText('#gift-preview-to', (giftState.recipientName || 'Кате').trim());
  setText(
    '#gift-preview-note',
    `«${(giftState.senderNote || 'Пусть на твоей кухне всегда пахнет домом и свежим хлебом по утрам.').trim()}»`
  );
  setText('#gift-preview-tier', `${tier.name} · ${tier.priceRub.toLocaleString('ru-RU')}\u00A0₽`);
  setText('#gift-preview-code', giftState.tierId === 'base' ? 'ZHIVAYA2026' : 'GIFT2026');
}

/* =========================================================
   ВИТРИНА: ИНТЕРАКТИВНОЕ ПРЕВЬЮ 7 ЭТАПОВ
   ========================================================= */
function renderLandingPreview() {
  const chipsContainer = document.getElementById('preview-day-chips');
  const panelContainer = document.getElementById('preview-day-panel');
  if (!chipsContainer || !panelContainer) return;

  chipsContainer.innerHTML = STAGES.map(
    (d) => `
      <button
        type="button"
        class="preview-day-chip ${d.day === landingPreviewDay ? 'is-active' : ''}"
        data-preview-day="${d.day}"
      >
        <span class="preview-day-chip__num">${d.shortTitle}</span>
        <span class="preview-day-chip__label">${shortTopic(d.day)}${d.video ? ' · ▶' : ''}</span>
      </button>
    `
  ).join('');

  chipsContainer.querySelectorAll('[data-preview-day]').forEach((btn) => {
    btn.addEventListener('click', () => {
      landingPreviewDay = Number(btn.dataset.previewDay);
      renderLandingPreview();
    });
  });

  const active = STAGES.find((d) => d.day === landingPreviewDay) || STAGES[0];
  panelContainer.innerHTML = `
    <div>
      <div class="eyebrow-meta">Открытое содержание · ${active.shortTitle} из 7 (${active.timingHint})</div>
      <h3 style="margin-top: 6px;">${escapeHtml(active.title)}</h3>
      <p>${escapeHtml(active.teaser)}</p>
    </div>
    <div class="preview-day-panel__lock">
      <strong>Откроется после оплаты:</strong>
      <span>
        Подробные граммы на 50 г и 100 г муки, пошаговые действия${active.video ? ', короткое видео-ориентир' : ''} и трекер роста.
      </span>
      <a href="#pricing" class="btn btn--primary btn--sm">Выбрать тариф</a>
    </div>
  `;
}

function shortTopic(day) {
  const map = {
    1: 'Ржаная',
    2: '50 / 50',
    3: '20% + пауза',
    4: 'Ритм 12ч',
    5: '1:2:2',
    6: 'Экзамен',
    7: 'В тесто!',
  };
  return map[day] || '';
}

/* =========================================================
   РАБОЧАЯ ЗОНА: МОДУЛИ (ЗАКВАСКА / ТАРТИН / БОНУСЫ)
   ========================================================= */
function renderWorkspace() {
  renderWorkspaceHeader();
  renderModuleSwitcher();

  const starterSection = document.getElementById('module-starter');
  const tartineSection = document.getElementById('module-tartine');
  const bonusesSection = document.getElementById('module-bonuses');

  starterSection?.classList.toggle('hidden', state.activeModule !== 'starter');
  tartineSection?.classList.toggle('hidden', state.activeModule !== 'tartine');
  bonusesSection?.classList.toggle('hidden', state.activeModule !== 'bonuses');

  if (state.activeModule === 'starter') {
    renderPrepSection();
    renderTempWidget();
    renderScaleButtons();
    renderDayTabs();
    renderActiveDay();
  } else if (state.activeModule === 'tartine') {
    renderTartineModule();
  } else {
    renderBonusesModule();
  }

  renderPanicSection();
  renderSavedQuestions();
  syncCauldronDefaults();
}

function renderWorkspaceHeader() {
  const completedCount = STAGES.filter((d) => state.days[d.day]?.fed).length;
  const pct = Math.round((completedCount / STAGES.length) * 100);

  setText('#ws-progress-count', `${completedCount} из 7 этапов`);
  setText('#ws-progress-pct', `${pct}%`);
  setText(
    '#ws-tier-badge',
    state.tier === 'pro' ? 'Расширенный доступ' : 'Базовый доступ'
  );

  const fill = document.getElementById('ws-progress-fill');
  if (fill) fill.style.width = `${pct}%`;

  const startLabel = document.getElementById('ws-start-date-label');
  if (startLabel) {
    if (state.startDate) {
      startLabel.textContent = `Старт: ${formatDayDate(state.startDate, 1)} · идём по состоянию банки (ориентир 7–12 дней)`;
    } else {
      startLabel.textContent = 'Нажми «Старт сегодня», чтобы запомнить дату начала';
    }
  }
}

function renderModuleSwitcher() {
  const wrap = document.getElementById('module-switcher');
  if (!wrap) return;
  const isPro = state.tier === 'pro';

  const modules = [
    { id: 'starter', kicker: '7 этапов', title: 'Закваска с нуля' },
    {
      id: 'tartine',
      kicker: isPro ? '10 шагов · 24 часа' : 'Расширенный тариф',
      title: 'Первый тартин',
    },
    {
      id: 'bonuses',
      kicker: isPro ? 'Шпаргалки и заготовка' : 'Расширенный тариф',
      title: 'Заморозка и остатки за 15 мин',
    },
  ];

  wrap.innerHTML = modules
    .map(
      (m) => `
        <button type="button" class="module-tab ${state.activeModule === m.id ? 'is-active' : ''}" data-module-id="${m.id}">
          <span class="module-tab__kicker">${m.kicker}</span>
          <span class="module-tab__title">${m.title}</span>
        </button>
      `
    )
    .join('');

  wrap.querySelectorAll('[data-module-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeModule = btn.dataset.moduleId;
      saveState(state);
      renderWorkspace();
    });
  });
}

function renderScaleButtons() {
  document.querySelectorAll('[data-scale-btn]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.scaleBtn === state.portionScale);
  });
}

function renderPrepSection() {
  const body = document.getElementById('prep-body');
  const chevron = document.getElementById('prep-chevron');
  const counter = document.getElementById('prep-counter');
  const listEl = document.getElementById('prep-checklist');
  if (!body || !listEl) return;

  const doneCount = PREP_ITEMS.filter((item) => state.prepDone[item.id]).length;
  if (counter) {
    counter.textContent = `${doneCount}/${PREP_ITEMS.length} готово`;
    counter.className = doneCount === PREP_ITEMS.length ? 'pill pill--sage' : 'pill';
  }

  body.classList.toggle('hidden', !prepOpen);
  if (chevron) chevron.style.transform = prepOpen ? 'rotate(180deg)' : 'rotate(0deg)';

  listEl.innerHTML = PREP_ITEMS.map((item) => {
    const checked = Boolean(state.prepDone[item.id]);
    return `
      <label class="prep-item ${checked ? 'is-checked' : ''}">
        <input type="checkbox" data-prep-id="${item.id}" ${checked ? 'checked' : ''} />
        <div>
          <strong>${escapeHtml(item.title)}</strong>
          <span>${escapeHtml(item.detail)}</span>
        </div>
      </label>
    `;
  }).join('');

  listEl.querySelectorAll('[data-prep-id]').forEach((checkbox) => {
    checkbox.addEventListener('change', (e) => {
      state.prepDone[e.target.dataset.prepId] = e.target.checked;
      saveState(state);
      renderPrepSection();
    });
  });
}

function renderTempWidget() {
  const slider = document.getElementById('kitchen-temp-slider');
  const valEl = document.getElementById('kitchen-temp-value');
  const boxEl = document.getElementById('kitchen-temp-advice');
  if (!slider || !valEl || !boxEl) return;

  const temp = state.kitchenTemp || 26;
  slider.value = String(temp);
  valEl.textContent = `${temp} °C`;

  const g = getTempGuidance(temp);
  const pillClass =
    g.tone === 'ideal' ? 'pill--sage' : g.tone === 'hot' ? 'pill--amber' : 'pill--accent';

  boxEl.innerHTML = `
    <div><span class="pill ${pillClass}">${escapeHtml(g.zone)}</span></div>
    <div class="temp-advice__row">
      <span>Ориентир срока:</span>
      <strong>${escapeHtml(g.speed)}</strong>
    </div>
    <div class="temp-advice__row">
      <span>Вода для кормления:</span>
      <strong class="tabular">${escapeHtml(g.waterTemp)}</strong>
    </div>
    <div><strong>Где держать банку:</strong> ${escapeHtml(g.spot)}</div>
    <div style="color: var(--ink-secondary);">${escapeHtml(g.note)}</div>
  `;
}

function renderDayTabs() {
  const container = document.getElementById('day-tabs');
  if (!container) return;

  container.innerHTML = STAGES.map((d) => {
    const isActive = d.day === state.activeDay;
    const isDone = Boolean(state.days[d.day]?.fed);

    return `
      <button
        type="button"
        class="day-tab ${isActive ? 'is-active' : ''} ${isDone ? 'is-done' : ''}"
        data-day-tab="${d.day}"
        aria-pressed="${isActive}"
      >
        <span class="day-tab__num">${d.shortTitle}</span>
        <span class="day-tab__date">${escapeHtml(shortTopic(d.day))}</span>
        <span class="day-tab__badges">
          ${d.video ? '<span class="day-tab__dot" title="Есть видео-ориентир">▶</span>' : ''}
          ${isDone ? '<span class="day-tab__dot" title="Выполнено">✓</span>' : ''}
        </span>
      </button>
    `;
  }).join('');

  container.querySelectorAll('[data-day-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeDay = Number(btn.dataset.dayTab);
      saveState(state);
      renderDayTabs();
      renderActiveDay();
      syncCauldronDefaults();
    });
  });
}

function renderActiveDay() {
  const container = document.getElementById('day-stage');
  if (!container) return;

  const d = STAGES.find((item) => item.day === state.activeDay) || STAGES[0];
  const dayState = state.days[d.day] || { fed: false, growth: '', note: '' };
  const ingredients =
    d.task.ingredientsByScale[state.portionScale] || d.task.ingredientsByScale.economy;

  const videoMarkup = d.video
    ? `
      <div class="video-card">
        <video
          class="video-card__player"
          controls
          playsinline
          preload="metadata"
          poster="${d.video.poster}"
        >
          <source src="${d.video.src}" type="video/mp4" />
        </video>
        <div class="video-card__body">
          <div class="video-card__meta">
            <span>Видео-ориентир</span>
            <span class="tabular">${d.video.duration}</span>
          </div>
          <div class="video-card__title">${escapeHtml(d.video.title)}</div>
          <p class="video-card__caption">${escapeHtml(d.video.caption)}</p>
        </div>
      </div>
    `
    : '';

  const stepBackHtml = d.stepBackCallout
    ? `
      <div class="step-back-box">
        <strong>↩ Главный принцип, если банка встала:</strong>
        ${escapeHtml(d.stepBackCallout)}
      </div>
    `
    : '';

  const panicShortcutBtn = d.panicShortcut
    ? `<button type="button" class="btn btn--soft btn--sm" data-jump-panic="${d.panicShortcut}">Открыть в «Анти-панике» →</button>`
    : `<button type="button" class="btn btn--ghost btn--sm" data-jump-panic="">Что-то пошло не так?</button>`;

  container.innerHTML = `
    <div class="day-stage__header">
      <div>
        <div class="eyebrow-meta">${d.shortTitle} из 7 · ориентир: ${escapeHtml(d.timingHint)}</div>
        <h2 class="day-stage__title">${escapeHtml(d.title)}</h2>
        <p class="day-stage__subtitle">${escapeHtml(d.subtitle)}</p>
      </div>
      <div class="day-stage__meta-line tabular">
        <span>${escapeHtml(d.ratio)}</span>
        <span>·</span>
        <span>${escapeHtml(d.feedingPerDay)}</span>
        <span>·</span>
        <span>${escapeHtml(d.task.totalTime)}</span>
      </div>
    </div>

    <div class="jar-story">
      <div class="jar-story__label">Что происходит в банке</div>
      <p class="jar-story__text">${escapeHtml(d.insideJar)}</p>
    </div>

    <div class="day-content-grid ${d.video ? '' : 'day-content-grid--single'}">
      <div class="task-box">
        <div class="task-box__head">
          <h3>Задание этапа</h3>
          <span class="eyebrow-meta tabular">
            ${state.portionScale === 'classic' ? 'Порция 100 г' : 'Бережная 50 г'}
          </span>
        </div>
        <p style="color: var(--ink-secondary); font-size: 0.94rem;">${escapeHtml(d.task.summary)}</p>

        <div class="ingredients-list">
          ${ingredients
            .map(
              (ing) => `
                <div class="ingredient-row">
                  <span class="ingredient-row__name">${escapeHtml(ing.name)}</span>
                  <span class="ingredient-row__amount tabular">${escapeHtml(ing.amount)}</span>
                </div>
              `
            )
            .join('')}
        </div>

        <ol class="steps-list">
          ${d.task.steps.map((step) => `<li>${escapeHtml(step)}</li>`).join('')}
        </ol>

        <div class="norm-box">
          <div class="norm-box__title">Как понять, что можно идти дальше</div>
          <div class="norm-grid">
            ${d.normMarkers
              .map(
                (m) => `
                  <div class="norm-row">
                    <strong>${escapeHtml(m.label)}:</strong> ${escapeHtml(m.value)}
                  </div>
                `
              )
              .join('')}
          </div>
        </div>
      </div>

      ${videoMarkup}
    </div>

    ${stepBackHtml}

    <div class="day-tip">
      <span><strong>На заметку:</strong> ${escapeHtml(d.tip)}</span>
      ${panicShortcutBtn}
    </div>

    <div class="day-checkin ${dayState.fed ? 'is-completed' : ''}" id="day-checkin-box">
      <label class="checkin-toggle">
        <input type="checkbox" id="day-fed-checkbox" ${dayState.fed ? 'checked' : ''} />
        <div>
          <span class="checkin-toggle__title">Этап выполнен — закваска накормлена, резинка стоит</span>
          <span class="checkin-toggle__sub">Отметки и заметки сохраняются автоматически</span>
        </div>
      </label>

      <div>
        <span class="growth-picker__label">Как повела себя банка (отметка роста):</span>
        <div class="growth-options">
          ${GROWTH_OPTIONS.map(
            (opt) => `
              <button
                type="button"
                class="growth-btn ${dayState.growth === opt.id ? 'is-selected' : ''}"
                data-growth="${opt.id}"
              >
                ${escapeHtml(opt.label)}
              </button>
            `
          ).join('')}
        </div>
      </div>

      <div class="field" style="margin-bottom: 0;">
        <label for="day-note-input">Заметка о твоей банке (время, запах, процент ржаной)</label>
        <input
          id="day-note-input"
          class="input"
          type="text"
          placeholder="Например: покормила в 09:00, стоит в духовке с лампочкой, пахнет яблоком..."
          value="${escapeAttr(dayState.note || '')}"
        />
      </div>
    </div>

    ${d.isFinal ? renderFinaleBlockMarkup() : ''}

    <div class="day-nav-footer">
      <button type="button" class="btn btn--ghost btn--sm" id="prev-day-btn" ${d.day === 1 ? 'disabled style="opacity:0.45;pointer-events:none;"' : ''}>
        ← Этап ${Math.max(1, d.day - 1)}
      </button>
      ${
        d.day < 7
          ? `<button type="button" class="btn btn--dark btn--sm" id="next-day-btn">К Этапу ${d.day + 1} →</button>`
          : `<button type="button" class="btn btn--primary btn--sm" id="jump-tartine-btn">Перейти к первому тартину →</button>`
      }
    </div>
  `;

  // События этапа
  document.getElementById('day-fed-checkbox')?.addEventListener('change', (e) => {
    ensureDayObj(d.day).fed = e.target.checked;
    if (e.target.checked && !state.startDate) state.startDate = todayIso();
    saveState(state);
    document.getElementById('day-checkin-box')?.classList.toggle('is-completed', e.target.checked);
    renderWorkspaceHeader();
    renderDayTabs();
    if (e.target.checked) showToast(`Этап ${d.day} отмечен! Отличный ритм.`);
  });

  container.querySelectorAll('[data-growth]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = btn.dataset.growth;
      const obj = ensureDayObj(d.day);
      obj.growth = obj.growth === val ? '' : val;
      saveState(state);
      container.querySelectorAll('[data-growth]').forEach((b) => {
        b.classList.toggle('is-selected', b.dataset.growth === obj.growth);
      });
    });
  });

  document.getElementById('day-note-input')?.addEventListener('input', (e) => {
    ensureDayObj(d.day).note = e.target.value;
    saveState(state);
  });

  container.querySelectorAll('[data-jump-panic]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.jumpPanic;
      if (targetId) {
        openPanicId = targetId;
        renderPanicSection();
      }
      document.getElementById('panic-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  document.getElementById('prev-day-btn')?.addEventListener('click', () => {
    if (state.activeDay > 1) {
      state.activeDay -= 1;
      saveState(state);
      renderDayTabs();
      renderActiveDay();
      syncCauldronDefaults();
      document.getElementById('diary-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });

  document.getElementById('next-day-btn')?.addEventListener('click', () => {
    if (state.activeDay < 7) {
      state.activeDay += 1;
      saveState(state);
      renderDayTabs();
      renderActiveDay();
      syncCauldronDefaults();
      document.getElementById('diary-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });

  document.getElementById('jump-tartine-btn')?.addEventListener('click', () => {
    state.activeModule = 'tartine';
    saveState(state);
    renderWorkspace();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  if (d.isFinal) bindFinaleEvents();
}

/* =========================================================
   МОДУЛЬ 2: ПЕРВЫЙ ТАРТИН ЗА 24 ЧАСА (10 ШАГОВ)
   ========================================================= */
function renderTartineModule() {
  const container = document.getElementById('module-tartine');
  if (!container) return;

  if (state.tier !== 'pro') {
    container.innerHTML = renderUpgradeGate(
      'Первый тартин за 24 часа (10 шагов)',
      'Пошаговая выпечка твоего первого хрустящего тартина в обычной духовке: автолиз, 2-этапная вода, 4 обминки Stretch & Fold, глютеновое окно, секрет льняной ткани и пар на двух противнях.'
    );
    bindUpgradeGateEvents(container);
    return;
  }

  const loaves = state.tartineLoaves === 2 ? 2 : 1;
  const hydration = state.tartineHydration === 74 ? 74 : 70;
  const f = getTartineFormula(loaves, hydration);
  const steps = getTartineSteps(f);
  const doneCount = steps.filter((s) => state.tartineDone[s.step]).length;

  container.innerHTML = `
    <div class="card tartine-head-card">
      <div>
        <div class="eyebrow-meta tabular">Выполнено ${doneCount} из 10 шагов</div>
        <h2 style="font-size: clamp(1.55rem, 2.8vw, 2.1rem); margin: 6px 0 8px;">Первый тартин за 24 часа</h2>
        <p style="color: var(--ink-secondary); font-size: 0.95rem;">
          Классическая формула на 90% пшеничной и 10% цельнозерновой муки. Все граммы в шагах ниже подстраиваются автоматически.
        </p>

        <div class="scale-switcher__btns" style="margin-top: 14px;">
          <button type="button" class="scale-btn ${loaves === 1 ? 'is-active' : ''}" data-tartine-loaves="1">
            1 буханка (~670 г · 350 г муки)
          </button>
          <button type="button" class="scale-btn ${loaves === 2 ? 'is-active' : ''}" data-tartine-loaves="2">
            2 буханки (~1.4 кг · 750 г муки)
          </button>
        </div>

        <div class="scale-switcher__btns" style="margin-top: 8px;">
          <button type="button" class="scale-btn ${hydration === 70 ? 'is-active' : ''}" data-tartine-hyd="70">
            70% воды (для старта)
          </button>
          <button type="button" class="scale-btn ${hydration === 74 ? 'is-active' : ''}" data-tartine-hyd="74">
            74% воды (воздушнее)
          </button>
        </div>

        <div class="tartine-formula-strip">
          <div class="tartine-stat">
            <strong class="tabular">${f.white} + ${f.ww} г</strong>
            <span>Мука — 100% (90% в/с + 10% ЦЗ)</span>
          </div>
          <div class="tartine-stat">
            <strong class="tabular">${f.waterMain} + ${f.waterReserve} г</strong>
            <span>Вода ${f.hyd}% (${f.waterReserve} г отложить на 2-й этап)</span>
          </div>
          <div class="tartine-stat">
            <strong class="tabular">${f.starter} г</strong>
            <span>Закваска (20%)</span>
          </div>
          <div class="tartine-stat">
            <strong class="tabular">${f.salt} г</strong>
            <span>Соль (~2.1%)</span>
          </div>
        </div>

        <p style="font-size: 0.84rem; color: var(--ink-muted); margin-top: 12px;">
          Ориентируйся на эти пропорции в % (мука всегда берётся за 100%, от неё считаются вода, закваска и соль) — так легко пересчитать граммы на любое количество буханок.
        </p>
      </div>

      <div style="border-radius: var(--radius-md); overflow: hidden; border: 1px solid var(--border);">
        <img
          src="assets/images/lesson2-bread.jpg"
          alt="Свежеиспечённый ремесленный тартин в разрезе с пористым мякишем"
          style="width: 100%; aspect-ratio: 4/3; object-fit: cover;"
        />
      </div>
    </div>

    <div class="tartine-steps-list">
      ${steps.map((s) => {
        const done = Boolean(state.tartineDone[s.step]);
        const foldsHtml = s.hasFoldTracker
          ? `
            <div style="margin: 10px 0;">
              <span style="font-size: 0.82rem; font-weight: 600; color: var(--ink-secondary); display: block; margin-bottom: 6px;">
                Трекер 4 обминок Stretch & Fold (каждые 40–45 мин):
              </span>
              <div class="fold-tracker">
                ${[0, 1, 2, 3]
                  .map(
                    (idx) => `
                      <button type="button" class="fold-pill ${state.tartineFolds[idx] ? 'is-done' : ''}" data-fold-idx="${idx}">
                        ${state.tartineFolds[idx] ? '✓ ' : ''}Обминка #${idx + 1}
                      </button>
                    `
                  )
                  .join('')}
              </div>
            </div>
          `
          : '';

        return `
          <article class="card tartine-step ${done ? 'is-done' : ''}">
            <div class="tartine-step__top">
              <label class="tartine-step__check">
                <input type="checkbox" data-tartine-step="${s.step}" ${done ? 'checked' : ''} />
                <div>
                  <div class="eyebrow-meta" style="margin-bottom: 4px;">Шаг ${s.step} · ${escapeHtml(s.timeTag)}</div>
                  <h3>${escapeHtml(s.title)}</h3>
                </div>
              </label>
            </div>
            <p>${escapeHtml(s.body)}</p>
            ${foldsHtml}
            <div class="tartine-step__tip"><strong>Подсказка:</strong> ${escapeHtml(s.tip)}</div>
          </article>
        `;
      }).join('')}
    </div>
  `;

  container.querySelectorAll('[data-tartine-loaves]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.tartineLoaves = Number(btn.dataset.tartineLoaves);
      saveState(state);
      renderTartineModule();
    });
  });

  container.querySelectorAll('[data-tartine-hyd]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.tartineHydration = Number(btn.dataset.tartineHyd);
      saveState(state);
      renderTartineModule();
    });
  });

  container.querySelectorAll('[data-tartine-step]').forEach((cb) => {
    cb.addEventListener('change', (e) => {
      state.tartineDone[Number(e.target.dataset.tartineStep)] = e.target.checked;
      saveState(state);
      renderTartineModule();
    });
  });

  container.querySelectorAll('[data-fold-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.foldIdx);
      state.tartineFolds[idx] = !state.tartineFolds[idx];
      saveState(state);
      renderTartineModule();
    });
  });
}

/* =========================================================
   БОНУСЫ: БАГЕТ, ЗАМОРОЗКА И ОСТАТКИ ЗА 15 МИНУТ
   ========================================================= */
function renderBonusesModule() {
  const container = document.getElementById('module-bonuses');
  if (!container) return;

  if (state.tier !== 'pro') {
    container.innerHTML = renderUpgradeGate(
      'Бонусы Расширенного тарифа',
      'Техника долгой холодной ферментации и умной заморозки хлеба впрок, плюс мини-шпаргалка «Куда деть остатки закваски за 15 минут».'
    );
    bindUpgradeGateEvents(container);
    return;
  }

  container.innerHTML = `
    <div class="bonus-grid">
      ${BONUS_RECIPES.map(
        (b) => `
          <article class="card bonus-card">
            <div class="eyebrow-meta">${escapeHtml(b.badge)} · ${escapeHtml(b.meta)}</div>
            <h3>${escapeHtml(b.title)}</h3>
            <p style="color: var(--ink-secondary); font-size: 0.95rem;">${escapeHtml(b.summary)}</p>
            <ul>
              ${b.points.map((pt) => `<li>${escapeHtml(pt)}</li>`).join('')}
            </ul>
          </article>
        `
      ).join('')}

      <article class="card bonus-card">
        <div class="eyebrow-meta">Шпаргалка</div>
        <h3>Куда деть остатки закваски за 15 минут</h3>
        <p style="color: var(--ink-secondary); font-size: 0.94rem;">
          Как только закваска вышла на приятный кисломолочный запах (с Этапа 5 и дальше), остатки после кормлений превращаются в быстрые домашние перекусы:
        </p>
        <div class="discard-grid">
          ${DISCARD_RECIPES.map(
            (r) => `
              <div class="discard-card">
                <div class="eyebrow-meta tabular">${escapeHtml(r.time)}</div>
                <h4>${escapeHtml(r.title)}</h4>
                <div class="discard-card__ing">${escapeHtml(r.ingredients)}</div>
                <p>${escapeHtml(r.steps)}</p>
              </div>
            `
          ).join('')}
        </div>
      </article>
    </div>
  `;
}

function renderUpgradeGate(title, desc) {
  return `
    <div class="card upgrade-gate">
      <span class="pill pill--accent">Доступно в Расширенном тарифе</span>
      <h3>${escapeHtml(title)}</h3>
      <p>${escapeHtml(desc)}</p>
      <div style="display: flex; gap: 10px; justify-content: center; flex-wrap: wrap;">
        <a href="${CONFIG.tiers.pro.paymentUrl}" target="_blank" rel="noopener" class="btn btn--primary">
          Открыть Расширенный доступ · ${CONFIG.tiers.pro.priceRub.toLocaleString('ru-RU')} ₽
        </a>
        ${
          CONFIG.demoMode
            ? `<button type="button" class="btn btn--soft" data-unlock-demo-pro>Посмотреть пример</button>`
            : ''
        }
      </div>
    </div>
  `;
}

function bindUpgradeGateEvents(container) {
  container.querySelector('[data-unlock-demo-pro]')?.addEventListener('click', () => {
    state.tier = 'pro';
    saveState(state);
    renderWorkspace();
    showToast('Расширенный доступ открыт для просмотра!');
  });
}

/* =========================================================
   ФИНАЛ ЭТАПА 7: ЧЕК-ЛИСТ + ПАСПОРТ ЗАКВАСКИ
   ========================================================= */
function renderFinaleBlockMarkup() {
  const checkedCount = DAY7_CHECKLIST.filter((c) => state.day7Checks[c.id]).length;
  const allReady = checkedCount === DAY7_CHECKLIST.length;
  const displayName = (state.starterName || '').trim() || 'Клава';

  return `
    <div class="finale-block" id="day7-finale">
      <div class="eyebrow-meta ${allReady ? 'is-sage' : ''}">
        ${allReady ? 'Закваска сдала экзамен и готова к тесту' : `Экзамен готовности · отмечено ${checkedCount} из ${DAY7_CHECKLIST.length}`}
      </div>
      <h3 style="font-size: 1.5rem; margin-top: 6px;">Чек-лист готовности закваски к первому тартину</h3>
      <p style="color: var(--ink-secondary); margin-top: 6px; font-size: 0.94rem;">
        Проверь банку на пике (через 5–6 часов после кормления 1:2:2). Если все 4 пункта совпадают — пора печь!
      </p>

      <div class="finale-checklist">
        ${DAY7_CHECKLIST.map((item) => {
          const checked = Boolean(state.day7Checks[item.id]);
          return `
            <label class="prep-item ${checked ? 'is-checked' : ''}">
              <input type="checkbox" data-final-check="${item.id}" ${checked ? 'checked' : ''} />
              <div>
                <strong>${escapeHtml(item.label)}</strong>
                <span>${escapeHtml(item.hint)}</span>
              </div>
            </label>
          `;
        }).join('')}
      </div>

      <div class="passport-box">
        <div>
          <h4>Дай своей закваске имя</h4>
          <p>
            У пекарей всего мира есть добрая традиция — называть свою первую закваску (Клава, Буся, Афанасий, Пышка). Впиши имя и скачай памятный паспорт для Stories!
          </p>
          <div class="passport-form">
            <input
              id="starter-name-input"
              class="input"
              type="text"
              maxlength="26"
              placeholder="Например: Клава или Буся"
              value="${escapeAttr(state.starterName || '')}"
            />
            <button type="button" class="btn btn--primary" id="download-passport-btn">
              Скачать паспорт PNG
            </button>
          </div>
        </div>
        <div class="passport-preview">
          <div class="passport-preview__badge">Паспорт живой закваски</div>
          <div class="passport-preview__name" id="passport-preview-name">${escapeHtml(displayName)}</div>
          <div class="passport-preview__meta">
            Дата рождения: ${escapeHtml(formatFullDate())}<br />
            Сдала экзамен · Готова к первому тартину
          </div>
        </div>
      </div>
    </div>
  `;
}

function bindFinaleEvents() {
  document.querySelectorAll('[data-final-check]').forEach((cb) => {
    cb.addEventListener('change', (e) => {
      state.day7Checks[e.target.dataset.finalCheck] = e.target.checked;
      saveState(state);
      renderActiveDay();
    });
  });

  const nameInput = document.getElementById('starter-name-input');
  const previewName = document.getElementById('passport-preview-name');
  nameInput?.addEventListener('input', (e) => {
    state.starterName = e.target.value;
    saveState(state);
    if (previewName) previewName.textContent = e.target.value.trim() || 'Клава';
  });

  document.getElementById('download-passport-btn')?.addEventListener('click', () => {
    const name = (state.starterName || '').trim() || 'Клава';
    downloadStarterPassport({
      starterName: name,
      birthDate: formatFullDate(),
      tempC: state.kitchenTemp,
    });
    showToast(`Паспорт для «${name}» скачан! Отмечай ${CONFIG.telegramHandle} в сторис.`);
  });
}

/* =========================================================
   ПАНЕЛЬ «АНТИ-ПАНИКА»
   ========================================================= */
function renderPanicSection() {
  const container = document.getElementById('panic-list');
  if (!container) return;

  container.innerHTML = PANIC_CARDS.map((card) => {
    const isOpen = openPanicId === card.id;
    const isDanger = card.severity === 'danger';

    return `
      <article class="panic-item ${isOpen ? 'is-open' : ''} ${isDanger ? 'panic-item--danger' : ''}" id="panic-${card.id}">
        <button
          type="button"
          class="panic-item__trigger"
          data-panic-toggle="${card.id}"
          aria-expanded="${isOpen}"
        >
          <div class="panic-item__head-text">
            ${
              isDanger
                ? '<div><span class="pill pill--danger">Важно · Безопасность</span></div>'
                : `<span class="eyebrow-meta">${escapeHtml(card.badge)}</span>`
            }
            <span class="panic-item__title">${escapeHtml(card.title)}</span>
          </div>
          <span class="panic-item__chevron" aria-hidden="true">▾</span>
        </button>

        <div class="panic-item__content ${isOpen ? '' : 'hidden'}">
          <p class="panic-item__explanation">${escapeHtml(card.explanation)}</p>
          <div class="panic-steps">
            <div class="panic-steps__label">${isDanger ? 'Что делать ради безопасности' : 'Спокойный план спасения'}</div>
            <ol>
              ${card.steps.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}
            </ol>
          </div>
          ${
            card.video
              ? `
                <div class="video-card" style="max-width: 560px;">
                  <video
                    class="video-card__player"
                    controls
                    playsinline
                    preload="metadata"
                    poster="${card.video.poster}"
                  >
                    <source src="${card.video.src}" type="video/mp4" />
                  </video>
                  <div class="video-card__body">
                    <div class="video-card__meta">
                      <span>Видео-разбор</span>
                      <span class="tabular">${card.video.duration}</span>
                    </div>
                    <div class="video-card__title">${escapeHtml(card.video.title)}</div>
                  </div>
                </div>
              `
              : ''
          }
        </div>
      </article>
    `;
  }).join('');

  container.querySelectorAll('[data-panic-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.panicToggle;
      openPanicId = openPanicId === id ? null : id;
      renderPanicSection();
    });
  });
}

/* =========================================================
   БЛОК «ВОПРОСЫ В ОБЩИЙ КОТЁЛ»
   ========================================================= */
function syncCauldronDefaults() {
  const daySelect = document.getElementById('q-day');
  const tempInput = document.getElementById('q-temp');
  if (daySelect && !daySelect.dataset.touched) {
    daySelect.value = state.activeModule === 'tartine' ? 'Первый тартин' : `Этап ${state.activeDay}`;
  }
  if (tempInput && !tempInput.dataset.touched) {
    tempInput.value = `${state.kitchenTemp} °C`;
  }
}

async function handleQuestionSubmit(e) {
  e.preventDefault();
  const nameEl = document.getElementById('q-name');
  const dayEl = document.getElementById('q-day');
  const tempEl = document.getElementById('q-temp');
  const textEl = document.getElementById('q-text');
  const statusEl = document.getElementById('q-status');
  const submitBtn = document.getElementById('q-submit-btn');

  const name = (nameEl?.value || '').trim() || 'Участница';
  const day = dayEl?.value || `Этап ${state.activeDay}`;
  const temp = (tempEl?.value || '').trim() || `${state.kitchenTemp} °C`;
  const text = (textEl?.value || '').trim();

  if (text.length < 5) {
    if (statusEl) {
      statusEl.textContent = 'Напиши хотя бы пару слов о том, что происходит в банке или с тестом.';
      statusEl.className = 'form-error';
      statusEl.classList.remove('hidden');
    }
    return;
  }

  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = 'Отправляю...';
  }

  let sentVia = 'local';
  if (CONFIG.questionWebhookUrl) {
    try {
      const res = await fetch(CONFIG.questionWebhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, day, temp, question: text }),
      });
      const data = await res.json();
      if (res.ok && data.ok) sentVia = 'webhook';
    } catch {
      sentVia = 'local';
    }
  }

  state.questions.unshift({
    id: Date.now(),
    date: new Date().toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }),
    name,
    day,
    temp,
    text,
    sentVia,
  });
  state.questions = state.questions.slice(0, 10);
  saveState(state);

  if (textEl) textEl.value = '';
  if (submitBtn) {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Бросить вопрос в общий котёл';
  }

  if (statusEl) {
    statusEl.className = 'pill pill--sage';
    statusEl.classList.remove('hidden');
    statusEl.textContent =
      sentVia === 'webhook'
        ? `Вопрос улетел автору! Общий разбор выйдет в канале ${CONFIG.telegramHandle}.`
        : `Вопрос сохранён ниже — нажми кнопку, чтобы переслать его в Telegram-канал ${CONFIG.telegramHandle}.`;
  }

  renderSavedQuestions();
  showToast(sentVia === 'webhook' ? 'Вопрос отправлен в общий котёл!' : 'Вопрос записан в список ниже.');
}

function renderSavedQuestions() {
  const wrap = document.getElementById('saved-questions-wrap');
  const list = document.getElementById('saved-questions-list');
  if (!wrap || !list) return;

  if (!state.questions.length) {
    wrap.classList.add('hidden');
    return;
  }

  wrap.classList.remove('hidden');
  list.innerHTML = state.questions
    .map((q) => {
      const tgText = encodeURIComponent(
        `Вопрос в общий котёл (${q.day}, кухня ${q.temp}) от ${q.name}:\n${q.text}`
      );
      const tgShareUrl = `https://t.me/share/url?url=${encodeURIComponent(CONFIG.telegramChannelUrl)}&text=${tgText}`;
      return `
        <div class="saved-question-item">
          <div class="saved-question-item__meta">
            ${escapeHtml(q.date)} · ${escapeHtml(q.day)} · ${escapeHtml(q.temp)} ·
            ${q.sentVia === 'webhook' ? '✓ отправлено' : 'готово к отправке'}
          </div>
          <div style="margin-bottom: 8px;">${escapeHtml(q.text)}</div>
          ${
            q.sentVia !== 'webhook'
              ? `<a href="${tgShareUrl}" target="_blank" rel="noopener" class="btn btn--soft btn--sm">Переслать в Telegram →</a>`
              : ''
          }
        </div>
      `;
    })
    .join('');
}

/* =========================================================
   УТИЛИТЫ
   ========================================================= */
function ensureDayObj(dayNum) {
  if (!state.days[dayNum]) {
    state.days[dayNum] = { fed: false, growth: '', note: '' };
  }
  return state.days[dayNum];
}

function pluralLoaf(n) {
  if (n === 1) return 'буханка';
  if (n >= 2 && n <= 4) return 'буханки';
  return 'буханок';
}

function openAccessModal() {
  document.getElementById('access-modal')?.classList.remove('hidden');
  document.getElementById('access-code-input')?.focus();
}

function closeAccessModal() {
  document.getElementById('access-modal')?.classList.add('hidden');
}

function setText(selector, text) {
  document.querySelectorAll(selector).forEach((el) => {
    el.textContent = text;
  });
}

function setHref(selector, url) {
  document.querySelectorAll(selector).forEach((el) => {
    el.setAttribute('href', url);
  });
}

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function escapeAttr(str) {
  return escapeHtml(str).replaceAll("'", '&#39;');
}

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('toast--show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove('toast--show');
  }, 3200);
}
