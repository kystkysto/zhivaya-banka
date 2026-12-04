import { CONFIG } from '../config.js';
import { DAYS } from '../data/days.js';
import { PANIC_CARDS } from '../data/panic.js';
import { PREP_ITEMS, DAY7_CHECKLIST, getTempGuidance } from '../data/prep.js';
import {
  loadState,
  saveState,
  resetProgress,
  todayIso,
  formatDayDate,
  formatFullDate,
} from './storage.js';
import { isValidAccessCode, checkUrlAccessKey, normalizeCode } from './access.js';
import { downloadStarterPassport } from './passport.js';

let state = loadState();
let currentView = 'landing'; // 'landing' | 'workspace'
let landingPreviewDay = 1;
let openPanicId = null;
let prepOpen = false;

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

  // Проверяем ключ доступа в URL (?key=ZHIVAYA2026)
  const urlCode = checkUrlAccessKey();
  if (urlCode) {
    state.unlocked = true;
    state.accessCodeUsed = urlCode;
    saveState(state);
    currentView = 'workspace';
    showToast('Доступ открыт! Добро пожаловать в дневник закваски.');
  } else if (state.unlocked) {
    currentView = 'workspace';
  }

  // Если ученица ещё не отметила подготовку — откроем блок подготовки по умолчанию в День 1
  const prepCount = Object.values(state.prepDone).filter(Boolean).length;
  prepOpen = prepCount < PREP_ITEMS.length && state.activeDay === 1;

  bindStaticEvents();
  renderAll();
});

function applyConfigText() {
  document.title = `${CONFIG.brandName} — ${CONFIG.lessonTitle}`;

  setText('[data-brand-name]', CONFIG.brandName);
  setText('[data-lesson-badge]', CONFIG.lessonBadge);
  setText('[data-author-name]', CONFIG.authorName);
  setText('[data-author-signature]', CONFIG.authorSignature);
  setText('[data-author-quote]', CONFIG.authorQuote);
  setText('[data-price]', `${CONFIG.priceRub.toLocaleString('ru-RU')} ₽`);
  setText('[data-old-price]', `${CONFIG.oldPriceRub.toLocaleString('ru-RU')} ₽`);
  setText('[data-tg-name]', CONFIG.telegramChannelName);
  setText('[data-tg-handle]', CONFIG.telegramHandle);
  setText('[data-lesson2-title]', CONFIG.lesson2Title);
  setText('[data-lesson2-subtitle]', CONFIG.lesson2Subtitle);
  setText('[data-lesson2-cta]', CONFIG.lesson2Cta);

  setHref('[data-payment-link]', CONFIG.paymentUrl);
  setHref('[data-tg-link]', CONFIG.telegramChannelUrl);
  setHref('[data-ig-link]', CONFIG.instagramUrl);
  setHref('[data-lesson2-link]', CONFIG.lesson2Url);

  // Показываем или скрываем демо-кнопки в зависимости от CONFIG.demoMode
  document.querySelectorAll('[data-demo-only]').forEach((el) => {
    el.classList.toggle('hidden', !CONFIG.demoMode);
  });
}

function bindStaticEvents() {
  // Навигация между Витриной и Рабочей зоной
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
      state.accessCodeUsed = 'DEMO';
      if (!state.startDate) state.startDate = todayIso();
      saveState(state);
      switchView('workspace');
      showToast('Открыта полная Рабочая зона урока (демо-доступ).');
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

  // Модалка ввода кода доступа
  const modal = document.getElementById('access-modal');
  const closeBtn = document.getElementById('access-modal-close');
  const form = document.getElementById('access-form');
  const demoFill = document.getElementById('demo-code-fill');

  closeBtn?.addEventListener('click', closeAccessModal);
  modal?.addEventListener('click', (e) => {
    if (e.target === modal) closeAccessModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal && !modal.classList.contains('hidden')) {
      closeAccessModal();
    }
  });

  demoFill?.addEventListener('click', () => {
    const input = document.getElementById('access-code-input');
    if (input) {
      input.value = CONFIG.accessCodes[0] || 'ZHIVAYA2026';
      input.focus();
    }
  });

  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.getElementById('access-code-input');
    const errEl = document.getElementById('access-error');
    const code = normalizeCode(input?.value);

    if (isValidAccessCode(code)) {
      state.unlocked = true;
      state.accessCodeUsed = code;
      if (!state.startDate) state.startDate = todayIso();
      saveState(state);
      if (errEl) errEl.classList.add('hidden');
      closeAccessModal();
      switchView('workspace');
      showToast('Код принят! Приятной и спокойной недели с закваской.');
    } else {
      if (errEl) {
        errEl.textContent = 'Код не подошёл. Проверь пробелы или скопируй код из сообщения после оплаты.';
        errEl.classList.remove('hidden');
      }
    }
  });

  // Подготовка: раскрытие/сворачивание
  document.getElementById('prep-toggle-btn')?.addEventListener('click', () => {
    prepOpen = !prepOpen;
    renderPrepSection();
  });

  // Дата старта
  document.getElementById('start-today-btn')?.addEventListener('click', () => {
    state.startDate = todayIso();
    saveState(state);
    renderWorkspaceHeader();
    renderDayTabs();
    showToast('Отлично! Отсчёт 7 дней начался сегодня.');
  });

  document.getElementById('reset-progress-btn')?.addEventListener('click', () => {
    if (window.confirm('Сбросить все отметки кормлений и заметок, чтобы начать новую банку с Дня 1?')) {
      state = resetProgress(state);
      renderWorkspace();
      showToast('Дневник очищен. Можно запускать новую банку!');
    }
  });

  // Термометр кухни
  document.getElementById('kitchen-temp-slider')?.addEventListener('input', (e) => {
    state.kitchenTemp = Number(e.target.value);
    saveState(state);
    renderTempWidget();
    syncCauldronDefaults();
  });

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

  const isWs = currentView === 'workspace' && state.unlocked;
  landingEl?.classList.toggle('hidden', isWs);
  workspaceEl?.classList.toggle('hidden', !isWs);
  topbarLandingBtns?.classList.toggle('hidden', isWs);
  topbarWsBtns?.classList.toggle('hidden', !isWs);

  if (isWs) {
    renderWorkspace();
  } else {
    renderLandingPreview();
  }
}

/* =========================================================
   ВИТРИНА: ИНТЕРАКТИВНОЕ ПРЕВЬЮ 7 ДНЕЙ
   ========================================================= */
function renderLandingPreview() {
  const chipsContainer = document.getElementById('preview-day-chips');
  const panelContainer = document.getElementById('preview-day-panel');
  if (!chipsContainer || !panelContainer) return;

  chipsContainer.innerHTML = DAYS.map(
    (d) => `
      <button
        type="button"
        class="preview-day-chip ${d.day === landingPreviewDay ? 'is-active' : ''}"
        data-preview-day="${d.day}"
      >
        <span class="preview-day-chip__num">${d.shortTitle}</span>
        <span class="preview-day-chip__label">${d.video ? '🎬 ' : ''}${shortTopic(d.day)}</span>
      </button>
    `
  ).join('');

  chipsContainer.querySelectorAll('[data-preview-day]').forEach((btn) => {
    btn.addEventListener('click', () => {
      landingPreviewDay = Number(btn.dataset.previewDay);
      renderLandingPreview();
    });
  });

  const active = DAYS.find((d) => d.day === landingPreviewDay) || DAYS[0];
  panelContainer.innerHTML = `
    <div>
      <span class="pill pill--accent preview-day-panel__ratio">${active.shortTitle} · ${active.ratio}</span>
      <h3>${escapeHtml(active.title)}</h3>
      <p>${escapeHtml(active.insideJar)}</p>
    </div>
    <div class="preview-day-panel__lock">
      <strong>Внутри Рабочей зоны этого дня:</strong>
      <span>
        Точные граммы муки и воды, температура, пошаговый план${active.video ? ', короткое видео-ориентир' : ''} и трекер роста.
      </span>
      <a href="#pricing" class="btn btn--primary btn--sm">Открыть все 7 дней</a>
    </div>
  `;
}

function shortTopic(day) {
  const map = {
    1: 'Старт',
    2: 'Пауза',
    3: 'Ложный пик',
    4: 'Затишье',
    5: 'Пузырьки',
    6: 'Разгон',
    7: 'Готова!',
  };
  return map[day] || '';
}

/* =========================================================
   РАБОЧАЯ ЗОНА: РЕГЕНЕРАЦИЯ СЕКЦИЙ
   ========================================================= */
function renderWorkspace() {
  renderWorkspaceHeader();
  renderPrepSection();
  renderTempWidget();
  renderDayTabs();
  renderActiveDay();
  renderPanicSection();
  renderSavedQuestions();
  syncCauldronDefaults();
}

function renderWorkspaceHeader() {
  const completedCount = DAYS.filter((d) => state.days[d.day]?.fed).length;
  const pct = Math.round((completedCount / DAYS.length) * 100);

  setText('#ws-progress-count', `${completedCount} из 7 дней`);
  setText('#ws-progress-pct', `${pct}%`);
  const fill = document.getElementById('ws-progress-fill');
  if (fill) fill.style.width = `${pct}%`;

  const startLabel = document.getElementById('ws-start-date-label');
  if (startLabel) {
    if (state.startDate) {
      startLabel.textContent = `Старт банки: ${formatDayDate(state.startDate, 1)} · финал: ${formatDayDate(state.startDate, 7)}`;
    } else {
      startLabel.textContent = 'Нажми «Я стартую сегодня», чтобы подписать даты дней';
    }
  }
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
      const id = e.target.dataset.prepId;
      state.prepDone[id] = e.target.checked;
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

  const temp = state.kitchenTemp || 24;
  slider.value = String(temp);
  valEl.textContent = `${temp} °C`;

  const g = getTempGuidance(temp);
  const pillClass =
    g.tone === 'ideal' ? 'pill--sage' : g.tone === 'hot' ? 'pill--amber' : 'pill--accent';

  boxEl.innerHTML = `
    <div><span class="pill ${pillClass}">${escapeHtml(g.zone)}</span></div>
    <div class="temp-advice__row">
      <span>Ожидаемый ритм:</span>
      <strong>${escapeHtml(g.speed)}</strong>
    </div>
    <div class="temp-advice__row">
      <span>Температура воды для кормления:</span>
      <strong class="tabular">${escapeHtml(g.waterTemp)}</strong>
    </div>
    <div><strong>Куда поставить банку:</strong> ${escapeHtml(g.spot)}</div>
    <div style="color: var(--ink-secondary);">${escapeHtml(g.note)}</div>
  `;
}

function renderDayTabs() {
  const container = document.getElementById('day-tabs');
  if (!container) return;

  container.innerHTML = DAYS.map((d) => {
    const isActive = d.day === state.activeDay;
    const isDone = Boolean(state.days[d.day]?.fed);
    const dateLabel = state.startDate ? formatDayDate(state.startDate, d.day) : shortTopic(d.day);

    return `
      <button
        type="button"
        class="day-tab ${isActive ? 'is-active' : ''} ${isDone ? 'is-done' : ''}"
        data-day-tab="${d.day}"
        aria-pressed="${isActive}"
      >
        <span class="day-tab__num">${d.shortTitle}</span>
        <span class="day-tab__date">${escapeHtml(dateLabel)}</span>
        <span class="day-tab__badges">
          ${d.video ? '<span class="day-tab__dot" title="Есть видео-ориентир">🎬</span>' : ''}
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

  const d = DAYS.find((item) => item.day === state.activeDay) || DAYS[0];
  const dayState = state.days[d.day] || { fed: false, growth: '', note: '' };
  const dateText = state.startDate ? ` · ${formatDayDate(state.startDate, d.day)}` : '';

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
            <span>🎬 Видео-ориентир нормы</span>
            <span class="tabular">${d.video.duration}</span>
          </div>
          <div class="video-card__title">${escapeHtml(d.video.title)}</div>
          <p class="video-card__caption">${escapeHtml(d.video.caption)}</p>
        </div>
      </div>
    `
    : '';

  const panicShortcutBtn = d.panicShortcut
    ? `<button type="button" class="btn btn--soft btn--sm" data-jump-panic="${d.panicShortcut}">Открыть в «Анти-панике» →</button>`
    : `<button type="button" class="btn btn--ghost btn--sm" data-jump-panic="">Что-то пошло не так?</button>`;

  container.innerHTML = `
    <div class="day-stage__header">
      <div>
        <span class="pill pill--accent">${d.shortTitle} из 7${escapeHtml(dateText)}</span>
        <h2 class="day-stage__title">${escapeHtml(d.title)}</h2>
        <p class="day-stage__subtitle">${escapeHtml(d.subtitle)}</p>
      </div>
      <div class="day-stage__pills">
        <span class="pill tabular">Пропорция: ${escapeHtml(d.ratio)}</span>
        <span class="pill">Кормление: ${escapeHtml(d.feedingPerDay)}</span>
        <span class="pill">⏱ ${escapeHtml(d.task.totalTime)}</span>
      </div>
    </div>

    <div class="jar-story">
      <div class="jar-story__label">Что происходит в банке сегодня</div>
      <p class="jar-story__text">${escapeHtml(d.insideJar)}</p>
    </div>

    <div class="day-content-grid ${d.video ? '' : 'day-content-grid--single'}">
      <div class="task-box">
        <div class="task-box__head">
          <h3>Задание на сегодня</h3>
          <span class="pill pill--sage tabular">Кухня: ${state.kitchenTemp} °C</span>
        </div>
        <p style="color: var(--ink-secondary); font-size: 0.94rem;">${escapeHtml(d.task.summary)}</p>

        <div class="ingredients-list">
          ${d.task.ingredients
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
          <div class="norm-box__title">Ориентиры нормы сегодня</div>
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

    <div class="day-tip">
      <span>💡 <strong>На заметку:</strong> ${escapeHtml(d.tip)}</span>
      ${panicShortcutBtn}
    </div>

    <div class="day-checkin ${dayState.fed ? 'is-completed' : ''}" id="day-checkin-box">
      <label class="checkin-toggle">
        <input type="checkbox" id="day-fed-checkbox" ${dayState.fed ? 'checked' : ''} />
        <div>
          <span class="checkin-toggle__title">
            ${d.day === 2 ? 'Проверила и перемешала банку' : 'Покормила закваску и поставила резинку'}
          </span>
          <span class="checkin-toggle__sub">Прогресс сохраняется прямо в твоём браузере</span>
        </div>
      </label>

      <div>
        <span class="growth-picker__label">Как повела себя банка за сутки (отметка роста):</span>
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
        <label for="day-note-input">Короткая заметка о твоей банке (запах, время, где стояла)</label>
        <input
          id="day-note-input"
          class="input"
          type="text"
          placeholder="Например: покормила в 09:30, поставила в шкафчик, пахнет кисленьким..."
          value="${escapeAttr(dayState.note || '')}"
        />
      </div>
    </div>

    ${d.isFinal ? renderFinaleBlockMarkup() : ''}

    <div class="day-nav-footer">
      <button type="button" class="btn btn--ghost btn--sm" id="prev-day-btn" ${d.day === 1 ? 'disabled style="opacity:0.45;pointer-events:none;"' : ''}>
        ← День ${Math.max(1, d.day - 1)}
      </button>
      ${
        d.day < 7
          ? `<button type="button" class="btn btn--dark btn--sm" id="next-day-btn">Перейти к Дню ${d.day + 1} →</button>`
          : `<a href="#lesson2-section" class="btn btn--primary btn--sm">К Уроку №2: первый хлеб →</a>`
      }
    </div>
  `;

  // События внутри дня
  const fedCb = document.getElementById('day-fed-checkbox');
  fedCb?.addEventListener('change', (e) => {
    ensureDayObj(d.day).fed = e.target.checked;
    if (e.target.checked && !state.startDate) {
      state.startDate = todayIso();
    }
    saveState(state);
    document.getElementById('day-checkin-box')?.classList.toggle('is-completed', e.target.checked);
    renderWorkspaceHeader();
    renderDayTabs();
    if (e.target.checked) {
      showToast(`День ${d.day} отмечен! Так держать.`);
    }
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

  const noteInput = document.getElementById('day-note-input');
  noteInput?.addEventListener('input', (e) => {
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

  if (d.isFinal) {
    bindFinaleEvents();
  }
}

/* =========================================================
   ФИНАЛ ДНЯ 7: ЧЕК-ЛИСТ ГОТОВНОСТИ + ПАСПОРТ ЗАКВАСКИ
   ========================================================= */
function renderFinaleBlockMarkup() {
  const checkedCount = DAY7_CHECKLIST.filter((c) => state.day7Checks[c.id]).length;
  const allReady = checkedCount === DAY7_CHECKLIST.length;
  const displayName = (state.starterName || '').trim() || 'Клава';

  return `
    <div class="card finale-card" id="day7-finale">
      <span class="pill ${allReady ? 'pill--sage' : 'pill--accent'}">
        ${allReady ? '🎉 Закваска готова к первому хлебу!' : `Финал Дня 7 · отмечено ${checkedCount} из ${DAY7_CHECKLIST.length}`}
      </span>
      <h3 style="font-size: 1.5rem; margin-top: 10px;">Чек-лист готовности закваски к работе</h3>
      <p style="color: var(--ink-secondary); margin-top: 6px; font-size: 0.94rem;">
        Проверь свою банку на пике (через 4–6 часов после кормления). Тест «ложкой в стакан воды» можно сделать ради забавы, но главные критерии — вот эти четыре:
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
            У пекарей всего мира есть добрая традиция — называть свою первую закваску (Клава, Буся, Афанасий, Пышка). Впиши имя и скачай памятный паспорт для Stories или Telegram!
          </p>
          <div class="passport-form">
            <input
              id="starter-name-input"
              class="input"
              type="text"
              maxlength="26"
              placeholder="Например: Клава или Афанасий"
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
            Пережила День 4 · Готова к первому хлебу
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
    if (previewName) {
      previewName.textContent = e.target.value.trim() || 'Клава';
    }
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
            <div>
              <span class="pill ${isDanger ? 'pill--danger' : 'pill--amber'}">${escapeHtml(card.badge)}</span>
            </div>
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
                      <span>🎬 Видео-ориентир «Анти-паника»</span>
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
    daySelect.value = `День ${state.activeDay}`;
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
  const day = dayEl?.value || `День ${state.activeDay}`;
  const temp = (tempEl?.value || '').trim() || `${state.kitchenTemp} °C`;
  const text = (textEl?.value || '').trim();

  if (text.length < 5) {
    if (statusEl) {
      statusEl.textContent = 'Напиши хотя бы пару слов о том, что происходит в банке.';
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
      if (res.ok && data.ok) {
        sentVia = 'webhook';
      }
    } catch {
      sentVia = 'local';
    }
  }

  const record = {
    id: Date.now(),
    date: new Date().toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }),
    name,
    day,
    temp,
    text,
    sentVia,
  };

  state.questions.unshift(record);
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
            ${q.sentVia === 'webhook' ? '✓ доставлено автору' : 'сохранено локально'}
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

function openAccessModal() {
  const modal = document.getElementById('access-modal');
  modal?.classList.remove('hidden');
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
