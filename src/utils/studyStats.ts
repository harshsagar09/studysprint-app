import type {
  HistoryFilter,
  SessionMode,
  SessionMood,
  SmartAlert,
  StudyRecord,
  SubjectStat,
  WeeklyStats,
} from '../types/study';

export const CONFIDENCE_LABELS: Record<number, string> = {
  1: 'Shaky',
  2: 'Weak',
  3: 'Okay',
  4: 'Good',
  5: 'Solid',
};

export const CONFIDENCE_HINTS: Record<number, string> = {
  1: 'Needs a fresh review',
  2: 'Partially familiar',
  3: 'Steady progress',
  4: 'Strong grasp',
  5: 'Ready for a quiz',
};

export const MOOD_OPTIONS: { value: SessionMood; emoji: string }[] = [
  { value: 'Energized', emoji: '🔥' },
  { value: 'Focused', emoji: '⚡' },
  { value: 'Tired', emoji: '😴' },
  { value: 'Neutral', emoji: '😐' },
];

export const TOPIC_SUGGESTIONS = ['Practice Set', 'Exam Review', 'Concept Deep Dive'] as const;

export const DURATION_PRESETS = [25, 45, 60, 90] as const;

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatYMD(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function todayYMD(now: Date = new Date()): string {
  return formatYMD(now);
}

export function parseYMD(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function isValidDate(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  if (s < '2000-01-01') return false;
  const parsed = parseYMD(s);
  return !Number.isNaN(parsed.getTime()) && formatYMD(parsed) === s;
}

export function addDays(ymd: string, delta: number): string {
  const d = parseYMD(ymd);
  d.setDate(d.getDate() + delta);
  return formatYMD(d);
}

export function diffDays(a: string, b: string): number {
  return Math.round((parseYMD(a).getTime() - parseYMD(b).getTime()) / 86_400_000);
}

export function subjectKey(name: string): string {
  return name.trim().toLowerCase();
}

export function normalizeSubjectName(input: string, existingRecords: StudyRecord[]): string {
  const cleaned = input.trim().replace(/\s+/g, ' ');
  const k = subjectKey(cleaned);
  const existing = existingRecords.find((r) => subjectKey(r.subject) === k);
  if (existing) return existing.subject;
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

export function formatDuration(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h && m) return `${h}h ${m}m`;
  if (h) return `${h}h`;
  return `${m}m`;
}

export function formatDurationLong(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h && m) return `${h} h ${m} min`;
  if (h) return `${h} ${h === 1 ? 'hour' : 'hours'}`;
  return `${m} min`;
}

export function subjectIcon(subject: string): string {
  if (/math/i.test(subject)) return '📐';
  if (/phys/i.test(subject)) return '⚛️';
  if (/computer|coding|program|cs/i.test(subject)) return '💻';
  if (/chem/i.test(subject)) return '🧪';
  if (/bio|science/i.test(subject)) return '🧬';
  if (/english|lit/i.test(subject)) return '📚';
  if (/hist|geo/i.test(subject)) return '🏛️';
  return '✎';
}

export interface SessionInput {
  date: string;
  subject: string;
  minutesRaw: string;
  confidence: number | null;
}

export interface SessionValidationErrors {
  date?: string;
  subject?: string;
  minutes?: string;
  confidence?: string;
}

export function validateSessionInput(
  input: SessionInput,
  options: { maxMinutes?: number; today?: string } = {},
): SessionValidationErrors {
  const maxMinutes = options.maxMinutes ?? 1440;
  const today = options.today ?? todayYMD();
  const errors: SessionValidationErrors = {};

  if (!input.date) {
    errors.date = 'Pick a date.';
  } else if (!isValidDate(input.date)) {
    errors.date = 'Invalid date.';
  } else if (input.date > today) {
    errors.date = 'Date cannot be in the future.';
  }

  const trimmedSubject = input.subject.trim().replace(/\s+/g, ' ');
  if (!trimmedSubject) {
    errors.subject = 'Enter a subject.';
  }

  const n = Number(input.minutesRaw);
  if (input.minutesRaw.trim() === '' || Number.isNaN(n)) {
    errors.minutes = `Enter whole minutes (1–${maxMinutes}).`;
  } else if (n <= 0) {
    errors.minutes = 'Minutes must be greater than zero.';
  } else if (!Number.isInteger(n)) {
    errors.minutes = 'Use whole minutes.';
  } else if (n > maxMinutes) {
    errors.minutes = `Maximum ${maxMinutes} minutes.`;
  }

  if (input.confidence === null || !Number.isInteger(input.confidence) || input.confidence < 1 || input.confidence > 5) {
    errors.confidence = 'Choose confidence (1–5).';
  }

  return errors;
}

export function computeWeeklyStats(
  records: StudyRecord[],
  goalHours: number,
  today: string = todayYMD(),
): WeeklyStats {
  const safeGoal = Number.isFinite(goalHours) && goalHours >= 0.5 ? goalHours : 10;
  const targetMinutes = Math.round(safeGoal * 60);
  const startDate = addDays(today, -6);

  const days: string[] = Array.from({ length: 7 }, (_, i) => addDays(startDate, i));
  const weekMinutesByDay = new Map<string, number>();
  const weekMinutesBySubject = new Map<string, number>();

  let weekMinutes = 0;
  let weekSessionCount = 0;

  for (const r of records) {
    if (r.date >= startDate && r.date <= today) {
      weekMinutes += r.minutes;
      weekSessionCount += 1;
      weekMinutesByDay.set(r.date, (weekMinutesByDay.get(r.date) ?? 0) + r.minutes);
      const k = subjectKey(r.subject);
      weekMinutesBySubject.set(k, (weekMinutesBySubject.get(k) ?? 0) + r.minutes);
    }
  }

  const subjectAcc = new Map<
    string,
    { name: string; lastDate: string; confSum: number; count: number; weekMinutes: number }
  >();

  for (const r of records) {
    const k = subjectKey(r.subject);
    const existing = subjectAcc.get(k) ?? {
      name: r.subject,
      lastDate: '',
      confSum: 0,
      count: 0,
      weekMinutes: weekMinutesBySubject.get(k) ?? 0,
    };
    if (r.date >= existing.lastDate) {
      existing.lastDate = r.date;
      existing.name = r.subject;
    }
    existing.confSum += r.confidence;
    existing.count += 1;
    subjectAcc.set(k, existing);
  }

  const subjects: SubjectStat[] = Array.from(subjectAcc.entries()).map(([k, acc]) => ({
    key: k,
    name: acc.name,
    lastDate: acc.lastDate,
    avgConfidence: acc.confSum / acc.count,
    sessionsCount: acc.count,
    weekMinutes: acc.weekMinutes,
    daysAgo: diffDays(today, acc.lastDate),
  }));

  const weakestSubject =
    subjects.length > 0
      ? [...subjects].sort(
          (a, b) => a.avgConfidence - b.avgConfidence || a.lastDate.localeCompare(b.lastDate),
        )[0]
      : null;

  const activeAllDates = new Set(records.map((r) => r.date));
  let streak = 0;
  let cursor = today;
  while (activeAllDates.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }

  const activeWeekDates = days.filter((d) => (weekMinutesByDay.get(d) ?? 0) > 0);
  const daily = days.map((d) => ({
    date: d,
    minutes: weekMinutesByDay.get(d) ?? 0,
    label: parseYMD(d).toLocaleDateString(undefined, { weekday: 'short' }),
    isToday: d === today,
  }));

  const rawPct = targetMinutes > 0 ? Math.round((weekMinutes / targetMinutes) * 100) : 0;
  const cappedPct = Math.min(100, rawPct);
  const remainingMinutes = Math.max(targetMinutes - weekMinutes, 0);
  const overMinutes = Math.max(weekMinutes - targetMinutes, 0);

  const latestSession =
    records.length > 0
      ? [...records].sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at)[0]
      : null;

  return {
    weekMinutes,
    targetMinutes,
    rawPct,
    cappedPct,
    overMinutes,
    remainingMinutes,
    weekSessionCount,
    todayMinutes: weekMinutesByDay.get(today) ?? 0,
    streak,
    activeDays: activeWeekDates.length,
    daily,
    subjects,
    weakestSubject,
    latestSession,
  };
}

export function buildSmartAlerts(stats: WeeklyStats, totalRecordCount: number): SmartAlert[] {
  const alerts: SmartAlert[] = [];

  if (totalRecordCount === 0) {
    return [
      {
        id: 'empty-start',
        tone: 'info',
        text: 'Log your first session to start tracking progress.',
      },
      {
        id: 'empty-goal',
        tone: 'warn',
        text: `${formatDurationLong(stats.targetMinutes)} remaining for this week's goal.`,
      },
    ];
  }

  if (stats.remainingMinutes > 0) {
    alerts.push({
      id: 'goal-remaining',
      tone: 'warn',
      text: `${formatDurationLong(stats.remainingMinutes)} left to reach this week's target.`,
    });
  } else {
    alerts.push({
      id: 'goal-met',
      tone: 'ok',
      text:
        stats.overMinutes > 0
          ? `Weekly target reached (+${formatDurationLong(stats.overMinutes)} extra).`
          : 'Weekly target reached.',
    });
  }

  const inactive = stats.subjects
    .filter((s) => s.daysAgo >= 3)
    .sort((a, b) => b.daysAgo - a.daysAgo)
    .slice(0, 3);

  for (const s of inactive) {
    alerts.push({
      id: `inactive-${s.key}`,
      tone: 'warn',
      text: `${s.name} not studied for ${s.daysAgo} days.`,
    });
  }

  if (alerts.length < 2) {
    alerts.push({
      id: 'active-pace',
      tone: 'ok',
      text: 'All recorded subjects studied within the last 3 days.',
    });
  }

  return alerts;
}

export function filterHistoryRecords(records: StudyRecord[], filter: HistoryFilter): StudyRecord[] {
  const q = filter.query.trim().toLowerCase();
  return records
    .filter((r) => {
      const mode: SessionMode = r.mode === 'timer' ? 'timer' : 'manual';
      if (filter.subjectKey && subjectKey(r.subject) !== filter.subjectKey) return false;
      if (filter.from && r.date < filter.from) return false;
      if (filter.to && r.date > filter.to) return false;
      if (filter.type !== 'all' && mode !== filter.type) return false;
      if (q) {
        const hay = `${r.subject} ${r.topic} ${r.mood} ${mode}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at);
}

export function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildHistoryCsv(records: StudyRecord[]): string {
  const headers = ['Date', 'Subject', 'Topic', 'Minutes', 'Confidence %', 'Type', 'Mood'];
  const rows = records.map((r) => [
    r.date,
    r.subject,
    r.topic,
    r.minutes,
    r.confidence * 20,
    r.mode === 'timer' ? 'Timer Sprint' : 'Manual Log',
    r.mood,
  ]);
  return '\ufeff' + [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
}

export function createSeedRecords(today: string = todayYMD()): StudyRecord[] {
  const now = Date.now();
  const entries: Array<[number, string, string, number, number, SessionMood, SessionMode]> = [
    [0, 'Maths', 'Quadratic Equations', 45, 3, 'Focused', 'timer'],
    [-1, 'Maths', 'Practice Set', 60, 4, 'Energized', 'timer'],
    [-1, 'English', 'Essay Outline', 30, 5, 'Focused', 'manual'],
    [-2, 'Maths', 'Trigonometry Drill', 60, 4, 'Focused', 'timer'],
    [-3, 'Physics', 'Kinematics Problems', 45, 2, 'Tired', 'manual'],
    [-4, 'Science', 'Cell Structure Review', 40, 2, 'Neutral', 'manual'],
    [-5, 'History', 'Industrial Revolution Notes', 35, 3, 'Focused', 'manual'],
    [-6, 'English', 'Literature Summary', 50, 4, 'Energized', 'timer'],
  ];

  return entries.map(([offset, subject, topic, minutes, confidence, mood, mode], idx) => ({
    id: `seed-${idx + 1}`,
    at: now - idx * 3_600_000,
    date: addDays(today, offset),
    subject,
    topic,
    minutes,
    confidence,
    mood,
    mode,
  }));
}

export function makeId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
