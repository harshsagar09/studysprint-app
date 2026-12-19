import type { StudentProfile, StudyRecord } from '../types/study';
import { createSeedRecords, isValidDate } from './studyStats';

const KEYS = {
  records: 'ss.records',
  goal: 'ss.goal',
  profile: 'ss.profile',
  seeded: 'ss.seeded',
} as const;

const memoryStore = new Map<string, string>();

function readRaw(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return memoryStore.get(key) ?? null;
  }
}

function writeRaw(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    memoryStore.set(key, value);
  }
}

export function loadRecords(): StudyRecord[] {
  const raw = readRaw(KEYS.records);
  if (raw !== null) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (r): r is StudyRecord =>
            Boolean(r) &&
            typeof r.id === 'string' &&
            isValidDate(r.date) &&
            typeof r.subject === 'string' &&
            r.subject.trim().length > 0 &&
            typeof r.minutes === 'number' &&
            Number.isFinite(r.minutes) &&
            r.minutes > 0 &&
            typeof r.confidence === 'number' &&
            r.confidence >= 1 &&
            r.confidence <= 5,
        ).map((r) => ({
          ...r,
          at: typeof r.at === 'number' && Number.isFinite(r.at) ? r.at : Date.now(),
          topic: typeof r.topic === 'string' ? r.topic : '',
          mood:
            r.mood === 'Energized' || r.mood === 'Focused' || r.mood === 'Tired' || r.mood === 'Neutral'
              ? r.mood
              : 'Focused',
          mode: r.mode === 'timer' ? 'timer' : 'manual',
        }));
      }
    } catch {
      // fall through to seed check
    }
  }

  if (readRaw(KEYS.seeded) !== '1') {
    const seeded = createSeedRecords();
    saveRecords(seeded);
    writeRaw(KEYS.seeded, '1');
    return seeded;
  }

  return [];
}

export function saveRecords(records: StudyRecord[]): void {
  writeRaw(KEYS.records, JSON.stringify(records));
  writeRaw(KEYS.seeded, '1');
}

export function loadGoal(): number {
  const raw = readRaw(KEYS.goal);
  if (!raw) return 10;
  try {
    const parsed = Number(JSON.parse(raw));
    if (Number.isFinite(parsed) && parsed >= 0.5 && parsed <= 168) {
      return parsed;
    }
  } catch {
    const n = Number(raw);
    if (Number.isFinite(n) && n >= 0.5 && n <= 168) return n;
  }
  return 10;
}

export function saveGoal(goal: number): void {
  writeRaw(KEYS.goal, JSON.stringify(goal));
}

export function loadProfile(): StudentProfile {
  const raw = readRaw(KEYS.profile);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as Partial<StudentProfile>;
      if (parsed && typeof parsed.name === 'string') {
        return {
          name: parsed.name.trim() || 'Student Demo',
          studentClass: typeof parsed.studentClass === 'string' ? parsed.studentClass.trim() || 'Class 10' : 'Class 10',
        };
      }
    } catch {
      // ignore corrupted profile
    }
  }
  return { name: 'Student Demo', studentClass: 'Class 10' };
}

export function saveProfile(profile: StudentProfile): void {
  writeRaw(KEYS.profile, JSON.stringify(profile));
}
