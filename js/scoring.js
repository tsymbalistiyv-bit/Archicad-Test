// ─── scoring.js — Scoring Algorithm ─────────────────────────────────────────

const GROUP_WEIGHTS = {
  core: 1.4,     // modules 1–5 → max 7.0
  mep:  0.75,    // modules 6–7 → max 1.5
  dev:  1.5,     // module 8   → max 1.5
};

const GRADES = [
  { min: 0,   max: 2.4,  label: 'Drafting / Базовий кресляр',         short: 'Drafting',    color: '#9CA3AF' },
  { min: 2.5, max: 4.4,  label: 'Junior BIM Modeler / Початківець',   short: 'Junior BIM',  color: '#60A5FA' },
  { min: 4.5, max: 6.9,  label: 'BIM Modeler / Впевнений користувач', short: 'BIM Modeler', color: '#34D399' },
  { min: 7.0, max: 8.5,  label: 'Senior Modeler / BIM Coordinator',   short: 'Senior BIM',  color: '#FBBF24' },
  { min: 8.5, max: 10.0, label: 'BIM Manager / Developer',            short: 'BIM Manager', color: '#0D9488' },
];

export function computeScore(modules, answers, verificationAnswers) {
  const moduleResults = [];
  let totalScore = 0;

  for (const mod of modules) {
    // R_i: raw module score (0.0 – 1.0)
    const maxPoints = mod.skills.length * 3;
    const earnedPoints = mod.skills.reduce((sum, skill) => {
      return sum + (answers[skill.id] ?? 0);
    }, 0);
    const rawRatio = maxPoints > 0 ? earnedPoints / maxPoints : 0;

    // K_i: verification coefficient
    let correctCount = 0;
    const totalVerif = mod.verification.length;
    for (const v of mod.verification) {
      if (verificationAnswers[v.id] === v.correctIndex) correctCount++;
    }
    let K = 1.0;
    if (totalVerif > 0) {
      const correctRatio = correctCount / totalVerif;
      if (correctRatio >= 1.0) K = 1.0;
      else if (correctRatio >= 0.5) K = 0.8;
      else K = 0.6;
    }

    const modulePercent = rawRatio * K * 100;  // 0–100 for radar
    const weight = GROUP_WEIGHTS[mod.group] ?? mod.maxWeight ?? 1.4;
    const moduleContribution = rawRatio * K * weight;

    totalScore += moduleContribution;

    const verificationDetails = mod.verification.map(v => ({
      id: v.id,
      question: v.question,
      explanation: v.explanation,
      selectedIndex: verificationAnswers[v.id] ?? -1,
      correctIndex: v.correctIndex,
      options: v.options,
      isCorrect: verificationAnswers[v.id] === v.correctIndex,
    }));

    moduleResults.push({
      id: mod.id,
      title: mod.title,
      shortTitle: mod.shortTitle,
      group: mod.group,
      rawRatio,
      K,
      modulePercent,
      moduleContribution,
      weight,
      verificationDetails,
    });
  }

  // Cap at 8.5 if no dev module (GDL/API) points
  const devModule = moduleResults.find(m => m.group === 'dev');
  const hasDevPoints = Boolean(devModule && devModule.rawRatio > 0);
  const cappedByNoDev = !hasDevPoints && totalScore >= 8.5;
  if (!hasDevPoints && totalScore > 8.5) totalScore = 8.5;

  totalScore = Math.min(10, Math.max(0, totalScore));
  const finalScore = Math.round(totalScore * 10) / 10;

  let grade;
  if (hasDevPoints && finalScore >= 8.5) {
    grade = GRADES[4]; // BIM Manager / Developer
  } else {
    // Cannot reach BIM Manager without Module 8 (GDL / API)
    const nonDevGrades = GRADES.slice(0, 4);
    grade = nonDevGrades.find(g => finalScore >= g.min && finalScore <= g.max) || nonDevGrades[3];
  }

  return {
    finalScore,
    grade,
    moduleResults,
    hasDevPoints,
    cappedByNoDev,
    radarData: moduleResults.map(m => Math.round(m.modulePercent)),
    radarLabels: moduleResults.map(m => m.shortTitle),
  };
}

export function getConfirmedSkills(modules, answers, verificationAnswers, minScore = 2) {
  const skills = [];
  for (const mod of modules) {
    const verifPassed = mod.verification.length === 0 ||
      mod.verification.some(v => verificationAnswers[v.id] === v.correctIndex);

    for (const skill of mod.skills) {
      const score = answers[skill.id] ?? 0;
      if (score >= minScore && verifPassed) {
        skills.push({
          moduleTitle: mod.shortTitle,
          text: skill.cvLabel,
          score,
        });
      }
    }
  }
  return skills;
}

export { GRADES };
