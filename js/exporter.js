// ─── exporter.js — Export, Copy & Optional Google Sheets Webhook ───────────

// Опціонально: вставте URL вашого опублікованого Google Apps Script Web App (див. Етап 6 плану)
export const GOOGLE_SCRIPT_URL = '';

export function buildCVText(confirmedSkills, score, gradeName) {
  if (confirmedSkills.length === 0) {
    return [
      `BIM Skills — Archicad Competency Assessment`,
      `Поточний рівень: ${gradeName} (${score}/10)`,
      '',
      '— Підтверджених навичок рівня 2+ поки не виявлено.',
      '💡 Рекомендація з чого почати:',
      '  • Освойте структуру поверхів, View Map, шари та комбінації шарів (Модуль 1).',
      '  • Налаштуйте багатошарові конструкції (Composites) та базове моделювання (Модуль 2).',
      '  • Після закріплення на практиці пройдіть оцінювання повторно для генерації списку Hard Skills.',
    ].join('\n');
  }

  const groups = {};
  for (const skill of confirmedSkills) {
    if (!groups[skill.moduleTitle]) groups[skill.moduleTitle] = [];
    groups[skill.moduleTitle].push(skill.text);
  }

  const lines = [
    `BIM Skills — Archicad Competency Assessment`,
    `Загальний рівень: ${gradeName} (${score}/10)`,
    '',
  ];

  for (const [group, skills] of Object.entries(groups)) {
    lines.push(`[${group}]`);
    for (const s of skills) {
      lines.push(`  • ${s}`);
    }
    lines.push('');
  }

  return lines.join('\n').trimEnd();
}

export async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  }
}

export function triggerPrint() {
  window.print();
}

export async function submitToGoogleSheets(payload) {
  if (!GOOGLE_SCRIPT_URL) return { skipped: true };
  try {
    await fetch(GOOGLE_SCRIPT_URL, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

let toastTimer = null;
export function showToast(message, duration = 2600) {
  let toast = document.getElementById('toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toast';
    toast.className = 'toast';
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), duration);
}
