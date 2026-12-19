export type TabId = 'dashboard' | 'timer' | 'log' | 'history';

export type SessionMode = 'manual' | 'timer';

export type SessionMood = 'Energized' | 'Focused' | 'Tired' | 'Neutral';

export interface StudyRecord {
  id: string;
  at: number;
  date: string; // YYYY-MM-DD
  subject: string;
  topic: string;
  minutes: number;
  confidence: number; // 1..5
  mood: SessionMood;
  mode: SessionMode;
}

export interface StudentProfile {
  name: string;
  studentClass: string;
}

export interface HistoryFilter {
  subjectKey: string;
  from: string;
  to: string;
  query: string;
  type: 'all' | 'timer' | 'manual';
}

export interface SubjectStat {
  name: string;
  key: string;
  lastDate: string;
  avgConfidence: number;
  sessionsCount: number;
  weekMinutes: number;
  daysAgo: number;
}

export interface DailyPoint {
  date: string;
  minutes: number;
  label: string;
  isToday: boolean;
}

export interface WeeklyStats {
  weekMinutes: number;
  targetMinutes: number;
  rawPct: number;
  cappedPct: number;
  overMinutes: number;
  remainingMinutes: number;
  weekSessionCount: number;
  todayMinutes: number;
  streak: number;
  activeDays: number;
  daily: DailyPoint[];
  subjects: SubjectStat[];
  weakestSubject: SubjectStat | null;
  latestSession: StudyRecord | null;
}

export interface SmartAlert {
  id: string;
  tone: 'warn' | 'ok' | 'info';
  text: string;
}

export interface PendingTimerMeta {
  subject: string;
  topic: string;
  confidence: number;
  mood: SessionMood;
  date: string;
  minutes: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  isError?: boolean;
}
