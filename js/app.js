// ─── app.js — Main Application Logic ────────────────────────────────────────

import { getState, setState, loadState, resetState, hasSavedProgress, computeInitials } from './state.js';
import { computeScore, getConfirmedSkills } from './scoring.js';
import { initRadarChart, downloadChartPNG } from './chart.js';
import { buildCVText, copyToClipboard, triggerPrint, showToast } from './exporter.js';

let MODULES = [];
let navSearchQuery = '';

// ─── Bootstrap ──────────────────────────────────────────────────────────────
async function init() {
  loadState();

  try {
    const res = await fetch('./data/questions.json');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    MODULES = data.modules;
  } catch (e) {
    document.body.innerHTML = '<div style="padding:40px;font-family:sans-serif;color:#DC2626">Помилка завантаження data/questions.json: ' + e.message + '</div>';
    return;
  }

  bindStaticEvents();
  renderApp();
}

// ─── Routing ─────────────────────────────────────────────────────────────────
function navigateTo(screen) {
  setState({ currentScreen: screen });
  renderApp();
}

// ─── Main Render ─────────────────────────────────────────────────────────────
function renderApp() {
  const state = getState();
  updateRailActive(state.currentScreen);
  updateNavigator(state);

  document.querySelectorAll('.screen').forEach(el => el.classList.remove('active'));
  document.getElementById('screen-' + state.currentScreen)?.classList.add('active');

  if (state.currentScreen === 'start') renderStart(state);
  else if (state.currentScreen === 'quiz') renderQuiz(state);
  else if (state.currentScreen === 'result') renderResult(state);
}

// ─── Navigator Update ─────────────────────────────────────────────────────────
function updateNavigator(state) {
  const avatarEl = document.getElementById('nav-avatar');
  const nameEl = document.getElementById('nav-name');
  const verEl = document.getElementById('nav-ver');
  const displayName = state.userName || 'Кандидат';
  if (avatarEl) avatarEl.textContent = state.userInitials || computeInitials(displayName);
  if (nameEl) nameEl.textContent = displayName;
  if (verEl) verEl.textContent = `${state.archicadVersion} • Candidate`;

  const list = document.getElementById('nav-module-list');
  if (!list) return;
  list.innerHTML = '';

  const groups = [
    { label: 'Core BIM (1–5)', ids: ['m1', 'm2', 'm3', 'm4', 'm5'] },
    { label: 'MEP & OpenBIM (6–7)', ids: ['m6', 'm7'] },
    { label: 'Developer / GDL (8)', ids: ['m8'] },
  ];

  const query = navSearchQuery.trim().toLowerCase();
  let visibleCount = 0;

  for (const group of groups) {
    const groupModules = group.ids
      .map(id => MODULES.find(m => m.id === id))
      .filter(mod => {
        if (!mod) return false;
        if (!query) return true;
        return (
          mod.title.toLowerCase().includes(query) ||
          mod.shortTitle.toLowerCase().includes(query) ||
          mod.skills.some(s => s.text.toLowerCase().includes(query))
        );
      });

    if (groupModules.length === 0) continue;

    const label = document.createElement('div');
    label.className = 'nav-section-label';
    label.textContent = group.label;
    list.appendChild(label);

    for (const mod of groupModules) {
      visibleCount++;
      const answered = mod.skills.filter(s => state.answers[s.id] !== undefined).length;
      const verifAnswered = mod.verification.every(v => state.verificationAnswers[v.id] !== undefined);
      const total = mod.skills.length;
      const isActive = state.currentScreen === 'quiz' && MODULES[state.currentModuleIndex]?.id === mod.id;
      const isCompleted = answered === total && verifAnswered;

      const item = document.createElement('div');
      item.className = 'nav-module-item' + (isActive ? ' active' : '') + (isCompleted ? ' completed' : '');
      item.innerHTML = `
        <span class="nav-module-num">${mod.number}</span>
        <span class="nav-module-title">${mod.shortTitle}</span>
        <span class="nav-badge">${isCompleted ? '✓' : `${answered}/${total}`}</span>
      `;
      item.addEventListener('click', () => {
        const idx = MODULES.findIndex(m => m.id === mod.id);
        setState({
          currentModuleIndex: idx,
          currentScreen: 'quiz',
          userName: state.userName || 'Кандидат',
          userInitials: state.userInitials || computeInitials(state.userName || 'Кандидат'),
          startTime: state.startTime || Date.now(),
        });
        renderApp();
      });
      list.appendChild(item);
    }
  }

  if (visibleCount === 0 && query) {
    const empty = document.createElement('div');
    empty.className = 'nav-empty-search';
    empty.textContent = 'Модулів за запитом не знайдено';
    list.appendChild(empty);
  }

  // Progress bar (desktop + mobile)
  const totalSkills = MODULES.reduce((s, m) => s + m.skills.length, 0);
  const answeredSkills = Object.keys(state.answers).length;
  const pct = totalSkills > 0 ? Math.round((answeredSkills / totalSkills) * 100) : 0;
  const bar = document.getElementById('nav-progress-bar');
  const barLabel = document.getElementById('nav-progress-label');
  const mobileBar = document.getElementById('mobile-progress-bar');
  const mobileLabel = document.getElementById('mobile-progress-label');
  if (bar) bar.style.width = pct + '%';
  if (barLabel) barLabel.textContent = `${answeredSkills} / ${totalSkills} навичок`;
  if (mobileBar) mobileBar.style.width = pct + '%';
  if (mobileLabel) mobileLabel.textContent = `Прогрес: ${answeredSkills} / ${totalSkills} навичок`;
}

// ─── Rail Active ──────────────────────────────────────────────────────────────
function updateRailActive(screen) {
  document.querySelectorAll('.rail-btn').forEach(b => b.classList.remove('active'));
  const map = {
    start: 'rail-btn-start',
    quiz: 'rail-btn-quiz',
    result: 'rail-btn-result',
    info: 'rail-btn-info',
  };
  document.getElementById(map[screen])?.classList.add('active');
}

// ─── Screen: Start ────────────────────────────────────────────────────────────
function renderStart(state) {
  const continueBtn = document.getElementById('btn-continue');
  if (continueBtn) {
    continueBtn.style.display = hasSavedProgress() ? 'inline-flex' : 'none';
  }

  const nameInput = document.getElementById('input-name');
  const verSelect = document.getElementById('input-version');
  if (nameInput) nameInput.value = state.userName === 'Кандидат' ? '' : state.userName;
  if (verSelect) verSelect.value = state.archicadVersion;
}

// ─── Screen: Quiz ─────────────────────────────────────────────────────────────
function renderQuiz(state) {
  const mod = MODULES[state.currentModuleIndex];
  if (!mod) return;

  document.getElementById('quiz-module-title').textContent = `Модуль ${mod.number}: ${mod.title}`;
  document.getElementById('quiz-module-subtitle').textContent = `${state.currentModuleIndex + 1} з ${MODULES.length} модулів`;

  // Mobile module switcher sync
  const mobileSelect = document.getElementById('mobile-module-select');
  if (mobileSelect) {
    mobileSelect.innerHTML = MODULES.map((m, idx) => {
      const done = m.skills.every(s => state.answers[s.id] !== undefined) &&
        m.verification.every(v => state.verificationAnswers[v.id] !== undefined);
      return `<option value="${idx}" ${idx === state.currentModuleIndex ? 'selected' : ''}>${done ? '✓ ' : ''}${m.number}. ${m.shortTitle}</option>`;
    }).join('');
  }

  // Skills
  const skillsBody = document.getElementById('skills-body');
  skillsBody.innerHTML = '';

  for (const skill of mod.skills) {
    const currentVal = state.answers[skill.id] ?? -1;
    const levels = [
      { val: 0, num: '0', label: 'Не знаю' },
      { val: 1, num: '1', label: 'Бачив' },
      { val: 2, num: '2', label: 'Впевнено' },
      { val: 3, num: '3', label: 'Експерт' },
    ];

    const row = document.createElement('div');
    row.className = 'skill-row';
    row.dataset.skillRow = skill.id;
    row.innerHTML = `
      <div class="skill-text">${skill.text}</div>
      <div class="skill-levels" data-skill="${skill.id}">
        ${levels.map(l => `
          <button type="button" class="level-btn ${currentVal === l.val ? 'selected-' + l.val : ''}" data-val="${l.val}" title="${l.label}">
            ${l.num}
            <span class="level-label">${l.label}</span>
          </button>
        `).join('')}
      </div>
    `;
    skillsBody.appendChild(row);
  }

  skillsBody.querySelectorAll('.skill-levels').forEach(group => {
    group.addEventListener('click', e => {
      const btn = e.target.closest('.level-btn');
      if (!btn) return;
      const val = parseInt(btn.dataset.val, 10);
      const skillId = group.dataset.skill;

      const newAnswers = { ...getState().answers, [skillId]: val };
      const activeMod = MODULES[getState().currentModuleIndex];
      const allAnswered = activeMod.skills.every(s => newAnswers[s.id] !== undefined);
      const completed = allAnswered
        ? [...new Set([...(getState().completedModules || []), activeMod.id])]
        : getState().completedModules;
      setState({ answers: newAnswers, completedModules: completed });

      group.querySelectorAll('.level-btn').forEach(b => {
        b.className = 'level-btn';
        if (parseInt(b.dataset.val, 10) === val) b.classList.add('selected-' + val);
      });
      group.closest('.skill-row')?.classList.remove('needs-answer');

      updateNavigator(getState());
    });
  });

  // Verification
  const verifSection = document.getElementById('verification-section');
  verifSection.innerHTML = '';

  for (const v of mod.verification) {
    const selectedIdx = state.verificationAnswers[v.id] ?? -1;
    const card = document.createElement('div');
    card.className = 'verification-card crop-marks';
    card.dataset.verifCard = v.id;
    card.innerHTML = `
      <div class="verification-label">Контрольне бліц-запитання</div>
      <div class="verification-question">${v.question}</div>
      <div class="verification-options" data-verif="${v.id}">
        ${v.options.map((opt, i) => `
          <button type="button" class="option-btn ${selectedIdx === i ? 'selected' : ''}" data-idx="${i}">
            <span class="option-radio"></span>
            <span>${opt}</span>
          </button>
        `).join('')}
      </div>
    `;
    verifSection.appendChild(card);
  }

  verifSection.querySelectorAll('.verification-options').forEach(group => {
    group.addEventListener('click', e => {
      const btn = e.target.closest('.option-btn');
      if (!btn) return;
      const idx = parseInt(btn.dataset.idx, 10);
      const verifId = group.dataset.verif;

      setState({ verificationAnswers: { ...getState().verificationAnswers, [verifId]: idx } });

      group.querySelectorAll('.option-btn').forEach(b => {
        b.classList.toggle('selected', parseInt(b.dataset.idx, 10) === idx);
      });
      group.closest('.verification-card')?.classList.remove('needs-answer');
      updateNavigator(getState());
    });
  });

  // Navigation buttons
  const prevBtn = document.getElementById('btn-prev');
  const nextBtn = document.getElementById('btn-next');
  const navInfo = document.getElementById('quiz-nav-info');

  prevBtn.style.visibility = state.currentModuleIndex === 0 ? 'hidden' : 'visible';
  nextBtn.textContent = state.currentModuleIndex === MODULES.length - 1 ? 'Отримати результат ✓' : 'Наступний модуль →';
  navInfo.textContent = `Модуль ${state.currentModuleIndex + 1} з ${MODULES.length}`;

  // Scroll canvas body to top on module switch
  const canvasBody = document.querySelector('#screen-quiz .canvas-body');
  if (canvasBody) canvasBody.scrollTop = 0;
}

// ─── Module Validation ────────────────────────────────────────────────────────
function validateCurrentModule(mod, state) {
  let firstMissingEl = null;
  let missingCount = 0;

  for (const skill of mod.skills) {
    const row = document.querySelector(`.skill-row[data-skill-row="${skill.id}"]`);
    if (state.answers[skill.id] === undefined) {
      missingCount++;
      row?.classList.add('needs-answer');
      if (!firstMissingEl) firstMissingEl = row;
    } else {
      row?.classList.remove('needs-answer');
    }
  }

  for (const v of mod.verification) {
    const card = document.querySelector(`.verification-card[data-verif-card="${v.id}"]`);
    if (state.verificationAnswers[v.id] === undefined) {
      missingCount++;
      card?.classList.add('needs-answer');
      if (!firstMissingEl) firstMissingEl = card;
    } else {
      card?.classList.remove('needs-answer');
    }
  }

  if (missingCount > 0) {
    firstMissingEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    showToast('Оберіть оцінку (0–3) для всіх навичок і відповідь на контрольне запитання');
    return false;
  }
  return true;
}

// ─── Screen: Result ──────────────────────────────────────────────────────────
function renderResult(state) {
  const result = state.result;
  if (!result) return;

  document.getElementById('result-score').textContent = result.finalScore.toFixed(1);
  document.getElementById('result-grade').textContent = result.grade.short;
  document.getElementById('result-name').textContent = state.userName || 'Кандидат';
  document.getElementById('result-ver').textContent = `${state.archicadVersion} • ${result.grade.label}`;
  document.getElementById('result-date').textContent = new Date().toLocaleDateString('uk-UA', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const capNote = document.getElementById('result-cap-note');
  if (capNote) {
    capNote.style.display = result.cappedByNoDev ? 'flex' : 'none';
  }

  setTimeout(() => {
    initRadarChart('radar-canvas', result.radarLabels, result.radarData);
  }, 100);

  const scoresList = document.getElementById('module-scores-list');
  if (scoresList) {
    scoresList.innerHTML = result.moduleResults.map(m => `
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px">
        <span style="font-size:12px;font-weight:600;min-width:110px;color:var(--text-secondary)">${m.shortTitle}</span>
        <div style="flex:1;background:rgba(0,0,0,0.06);border-radius:4px;height:6px;overflow:hidden">
          <div style="height:6px;background:var(--accent-mint);width:${m.modulePercent}%;border-radius:4px;transition:width 0.6s ease"></div>
        </div>
        <span style="font-size:12px;font-weight:700;min-width:36px;text-align:right">${Math.round(m.modulePercent)}%</span>
        <span style="font-size:11px;font-weight:600;min-width:34px;text-align:right;color:${m.K < 1 ? '#DC2626' : 'var(--accent-mint)'}">×${m.K.toFixed(1)}</span>
      </div>
    `).join('');
  }

  const verifList = document.getElementById('verif-results-list');
  if (verifList) {
    verifList.innerHTML = '';
    let correctTotal = 0;
    let total = 0;

    for (const mr of result.moduleResults) {
      for (const vd of mr.verificationDetails) {
        total++;
        if (vd.isCorrect) correctTotal++;

        const item = document.createElement('div');
        item.className = 'vcheck-result';
        item.innerHTML = `
          <div class="vcheck-icon ${vd.isCorrect ? 'ok' : 'fail'}">${vd.isCorrect ? '✓' : '✗'}</div>
          <div>
            <div class="vcheck-module">Модуль: ${mr.shortTitle}</div>
            <div class="vcheck-q">${vd.question}</div>
            ${!vd.isCorrect ? `
              <div class="vcheck-explain">
                <strong>Правильна відповідь:</strong> ${vd.options[vd.correctIndex]}<br>
                ${vd.explanation}
              </div>` : ''}
          </div>
        `;
        verifList.appendChild(item);
      }
    }

    document.getElementById('verif-score-label').textContent = `${correctTotal} з ${total} правильно`;
  }

  const confirmedSkills = getConfirmedSkills(MODULES, state.answers, state.verificationAnswers);
  const cvText = buildCVText(confirmedSkills, result.finalScore.toFixed(1), result.grade.label);
  const cvBlock = document.getElementById('cv-block');
  if (cvBlock) cvBlock.textContent = cvText;
}

// ─── Static Events ────────────────────────────────────────────────────────────
function bindStaticEvents() {
  // Rail nav
  document.getElementById('rail-btn-start')?.addEventListener('click', () => navigateTo('start'));
  document.getElementById('rail-btn-quiz')?.addEventListener('click', () => {
    if (!MODULES.length) return;
    const s = getState();
    const finalName = s.userName || 'Кандидат';
    setState({
      userName: finalName,
      userInitials: s.userInitials || computeInitials(finalName),
      startTime: s.startTime || Date.now(),
    });
    navigateTo('quiz');
  });
  document.getElementById('rail-btn-result')?.addEventListener('click', () => {
    if (getState().result) {
      navigateTo('result');
    } else {
      showToast('Завершіть тест, щоб побачити Dashboard результатів');
    }
  });
  document.getElementById('rail-btn-info')?.addEventListener('click', () => navigateTo('info'));
  document.getElementById('btn-info-back')?.addEventListener('click', () => {
    navigateTo(getState().result ? 'result' : 'start');
  });

  // Navigator search
  document.getElementById('nav-search')?.addEventListener('input', e => {
    navSearchQuery = e.target.value;
    updateNavigator(getState());
  });

  // Mobile module switcher
  document.getElementById('mobile-module-select')?.addEventListener('change', e => {
    const idx = parseInt(e.target.value, 10);
    if (!Number.isNaN(idx) && idx >= 0 && idx < MODULES.length) {
      setState({ currentModuleIndex: idx, currentScreen: 'quiz' });
      renderApp();
    }
  });

  // Start screen
  document.getElementById('btn-start')?.addEventListener('click', () => {
    const rawName = document.getElementById('input-name')?.value.trim();
    const finalName = rawName || 'Кандидат';
    const ver = document.getElementById('input-version')?.value;
    setState({
      userName: finalName,
      userInitials: computeInitials(finalName),
      archicadVersion: ver || 'Archicad 27',
      currentModuleIndex: 0,
      startTime: Date.now(),
    });
    navigateTo('quiz');
  });

  document.getElementById('btn-continue')?.addEventListener('click', () => {
    navigateTo('quiz');
  });

  document.getElementById('btn-reset-start')?.addEventListener('click', () => {
    if (confirm('Скинути весь прогрес і почати заново?')) {
      resetState();
      navSearchQuery = '';
      const searchEl = document.getElementById('nav-search');
      if (searchEl) searchEl.value = '';
      navigateTo('start');
    }
  });

  // Quiz nav
  document.getElementById('btn-prev')?.addEventListener('click', () => {
    const s = getState();
    if (s.currentModuleIndex > 0) {
      setState({ currentModuleIndex: s.currentModuleIndex - 1 });
      renderApp();
    }
  });

  document.getElementById('btn-next')?.addEventListener('click', () => {
    const s = getState();
    const currentMod = MODULES[s.currentModuleIndex];
    if (!validateCurrentModule(currentMod, s)) return;

    if (s.currentModuleIndex < MODULES.length - 1) {
      setState({ currentModuleIndex: s.currentModuleIndex + 1 });
      renderApp();
    } else {
      const result = computeScore(MODULES, s.answers, s.verificationAnswers);
      setState({ result, currentScreen: 'result' });
      renderApp();
    }
  });

  // Result actions
  document.getElementById('btn-save-pdf')?.addEventListener('click', () => triggerPrint());

  document.getElementById('btn-download-chart')?.addEventListener('click', () => {
    const s = getState();
    const name = s.userName?.replace(/\s+/g, '_') || 'Candidate';
    downloadChartPNG('radar-canvas', `archicad-skills-${name}.png`);
    showToast('Діаграму збережено як PNG ✓');
  });

  document.getElementById('btn-copy-cv')?.addEventListener('click', async () => {
    const text = document.getElementById('cv-block')?.textContent;
    if (text) {
      const ok = await copyToClipboard(text);
      showToast(ok ? 'Скопійовано для CV ✓' : 'Не вдалося скопіювати');
    }
  });

  document.getElementById('btn-restart')?.addEventListener('click', () => {
    if (confirm('Почати тестування заново? Поточний прогрес і результати буде очищено.')) {
      resetState();
      navSearchQuery = '';
      const searchEl = document.getElementById('nav-search');
      if (searchEl) searchEl.value = '';
      navigateTo('start');
    }
  });

  // Tabs
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('active', p.id === target));

      if (target === 'tab-radar') {
        const result = getState().result;
        if (result) setTimeout(() => initRadarChart('radar-canvas', result.radarLabels, result.radarData), 50);
      }
    });
  });
}

// ─── Boot ────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', init);
