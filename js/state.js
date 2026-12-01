// ─── state.js — State Management & localStorage ─────────────────────────────

const STATE_KEY = 'archicad_assessment_v1_1';

const defaultState = () => ({
  userName: '',
  userInitials: '',
  archicadVersion: 'Archicad 27',
  currentScreen: 'start',       // 'start' | 'quiz' | 'result'
  currentModuleIndex: 0,
  answers: {},                  // { [skillId]: 0|1|2|3 }
  verificationAnswers: {},      // { [verificationId]: number }
  completedModules: [],         // array of completed module ids
  result: null,
  startTime: null,
});

let state = defaultState();

export function getState() { return state; }

export function setState(partial) {
  state = { ...state, ...partial };
  saveState();
}

export function saveState() {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch(e) {}
}

export function loadState() {
  try {
    const saved = localStorage.getItem(STATE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      state = { ...defaultState(), ...parsed };
    }
  } catch(e) {
    state = defaultState();
  }
  return state;
}

export function resetState() {
  state = defaultState();
  localStorage.removeItem(STATE_KEY);
}

export function hasSavedProgress() {
  try {
    const saved = localStorage.getItem(STATE_KEY);
    if (!saved) return false;
    const parsed = JSON.parse(saved);
    return parsed.currentScreen !== 'start' && Object.keys(parsed.answers || {}).length > 0;
  } catch(e) {
    return false;
  }
}

export function computeInitials(name) {
  if (!name) return '?';
  return name.trim().split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase() || '').join('');
}
