import { useEffect, useState, type FormEvent } from 'react';
import { Clock, RotateCcw, Sparkles, Timer } from 'lucide-react';
import type {
  PendingTimerMeta,
  SessionMood,
  SmartAlert,
  StudyRecord,
  WeeklyStats,
} from '../types/study';
import {
  CONFIDENCE_HINTS,
  CONFIDENCE_LABELS,
  DURATION_PRESETS,
  MOOD_OPTIONS,
  TOPIC_SUGGESTIONS,
  formatDuration,
  normalizeSubjectName,
  parseYMD,
  todayYMD,
  validateSessionInput,
  type SessionValidationErrors,
} from '../utils/studyStats';

interface StudyLogViewProps {
  records: StudyRecord[];
  goal: number;
  stats: WeeklyStats;
  alerts: SmartAlert[];
  editingRecord: StudyRecord | null;
  prefill: { subject?: string; minutes?: number; mode?: 'timer' | 'manual'; note?: string } | null;
  onClearPrefill: () => void;
  onCancelEdit: () => void;
  onSaveRecord: (
    data: {
      date: string;
      subject: string;
      topic: string;
      minutes: number;
      confidence: number;
      mood: SessionMood;
      mode: 'timer' | 'manual';
    },
    editingId: string | null,
  ) => void;
  onStartTimerSprint: (meta: PendingTimerMeta) => void;
  onOpenTimer: (minutes: number) => void;
}

export function StudyLogView({
  records,
  goal,
  stats,
  alerts,
  editingRecord,
  prefill,
  onClearPrefill,
  onCancelEdit,
  onSaveRecord,
  onStartTimerSprint,
  onOpenTimer,
}: StudyLogViewProps) {
  const today = todayYMD();
  const [date, setDate] = useState(today);
  const [subject, setSubject] = useState('');
  const [topic, setTopic] = useState('');
  const [minutesRaw, setMinutesRaw] = useState('25');
  const [mood, setMood] = useState<SessionMood>('Focused');
  const [confidence, setConfidence] = useState<number>(3);
  const [completedTimerMode, setCompletedTimerMode] = useState(false);
  const [errors, setErrors] = useState<SessionValidationErrors>({});
  const [statusMsg, setStatusMsg] = useState<{ tone: 'ok' | 'info'; text: string } | null>(null);

  useEffect(() => {
    if (editingRecord) {
      setDate(editingRecord.date);
      setSubject(editingRecord.subject);
      setTopic(editingRecord.topic);
      setMinutesRaw(String(editingRecord.minutes));
      setMood(editingRecord.mood);
      setConfidence(editingRecord.confidence);
      setCompletedTimerMode(editingRecord.mode === 'timer');
      setErrors({});
      setStatusMsg(null);
    }
  }, [editingRecord]);

  useEffect(() => {
    if (!prefill) return;
    if (prefill.subject !== undefined) setSubject(prefill.subject);
    if (prefill.minutes !== undefined) setMinutesRaw(String(prefill.minutes));
    if (prefill.mode === 'timer') setCompletedTimerMode(true);
    if (prefill.note) setStatusMsg({ tone: 'info', text: prefill.note });
    setDate(todayYMD());
    setErrors({});
    onClearPrefill();
  }, [prefill, onClearPrefill]);

  function resetForm() {
    setDate(todayYMD());
    setSubject('');
    setTopic('');
    setMinutesRaw('25');
    setMood('Focused');
    setConfidence(3);
    setCompletedTimerMode(false);
    setErrors({});
    setStatusMsg(null);
    if (editingRecord) onCancelEdit();
  }

  function handleSaveSubmit(e: FormEvent) {
    e.preventDefault();
    const errs = validateSessionInput({ date, subject, minutesRaw, confidence }, { today: todayYMD() });
    setErrors(errs);
    if (Object.keys(errs).length > 0) {
      setStatusMsg(null);
      return;
    }
    const cleanName = normalizeSubjectName(subject, records);
    const mode = editingRecord ? editingRecord.mode : completedTimerMode ? 'timer' : 'manual';
    onSaveRecord(
      {
        date,
        subject: cleanName,
        topic: topic.trim(),
        minutes: Number(minutesRaw),
        confidence,
        mood,
        mode,
      },
      editingRecord?.id ?? null,
    );
    const wasEdit = Boolean(editingRecord);
    setDate(todayYMD());
    setSubject('');
    setTopic('');
    setMinutesRaw('25');
    setMood('Focused');
    setConfidence(3);
    setCompletedTimerMode(false);
    setErrors({});
    setStatusMsg({
      tone: 'ok',
      text: wasEdit ? 'Session updated.' : 'Session saved.',
    });
  }

  function handleLaunchTimer() {
    const errs = validateSessionInput(
      { date, subject, minutesRaw, confidence },
      { maxMinutes: 600, today: todayYMD() },
    );
    setErrors(errs);
    if (Object.keys(errs).length > 0) {
      setStatusMsg(null);
      return;
    }
    onStartTimerSprint({
      subject: normalizeSubjectName(subject, records),
      topic: topic.trim(),
      confidence,
      mood,
      date,
      minutes: Number(minutesRaw),
    });
  }

  const dailyGoalMins = Math.max(30, Math.round((goal * 60) / 7));
  const dailyPct = Math.min(100, Math.round((stats.todayMinutes / dailyGoalMins) * 100));
  const dailyLeft = Math.max(0, dailyGoalMins - stats.todayMinutes);
  const confPct = confidence * 20;
  const knobLeft = ((confidence - 1) / 4) * 100;

  const uniqueSubjects = Array.from(new Set(records.map((r) => r.subject))).sort((a, b) =>
    a.localeCompare(b),
  );
  const recentLogs = [...records].sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at).slice(0, 3);

  return (
    <section id="panel-log" role="tabpanel" aria-labelledby="tab-log" className="panel-enter">
      <div className="flex justify-between items-center gap-4 flex-wrap mb-5 mt-1">
        <div>
          <h2 className="text-[clamp(1.35rem,3vw,1.75rem)] font-extrabold tracking-tight text-[#21163d]">
            Study Session Log
          </h2>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap bg-white border border-[#e4def7] rounded-[12px] px-3.5 py-2 text-[#51476b] text-[0.8rem]">
          <span>
            Today: <strong className="text-[#21163d]">{formatDuration(stats.todayMinutes)}</strong>
          </span>
          <span aria-hidden="true">•</span>
          <span>
            Streak: <strong className="text-[#21163d]">{stats.streak}d</strong>
          </span>
          <span aria-hidden="true">•</span>
          <span>
            Week: <strong className="text-[#21163d]">{(stats.weekMinutes / 60).toFixed(1)} / {goal}h</strong>
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,2fr)_minmax(290px,1fr)] gap-5 items-start">
        <div className="log-card p-4 sm:p-6">
          <form onSubmit={handleSaveSubmit} noValidate>
            <div className="flex items-center justify-between gap-3 mb-5">
              <div>
                <h3 className="text-[1.2rem] font-extrabold text-white">
                  {editingRecord ? 'Edit Session' : 'Log a Session'}
                </h3>
              </div>
              <span className="w-11 h-11 rounded-[13px] grid place-items-center text-[#d7a5ff] bg-gradient-to-br from-[#39365f] to-[#292744] border border-[#61588e]">
                <Sparkles className="w-5 h-5" aria-hidden="true" />
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="log-subject" className="block text-[#f4f4fb] text-[0.88rem] font-semibold mb-1.5">
                  Subject
                </label>
                <input
                  id="log-subject"
                  list="subject-suggestions"
                  maxLength={40}
                  autoComplete="off"
                  value={subject}
                  onChange={(e) => {
                    setSubject(e.target.value);
                    if (errors.subject) setErrors((prev) => ({ ...prev, subject: undefined }));
                  }}
                  placeholder="e.g. Mathematics"
                  className="w-full min-h-[42px] px-3 rounded-[10px] bg-[#292d43] border border-[#505672] text-[#f5f5ff] placeholder-[#a4abc2] text-[0.95rem]"
                />
                <datalist id="subject-suggestions">
                  {uniqueSubjects.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
                {errors.subject && (
                  <p role="alert" className="text-[#ff9eaa] text-[0.76rem] mt-1">
                    {errors.subject}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="log-topic" className="block text-[#f4f4fb] text-[0.88rem] font-semibold mb-1.5">
                  Topic
                </label>
                <input
                  id="log-topic"
                  maxLength={90}
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g. Quadratic Equations"
                  className="w-full min-h-[42px] px-3 rounded-[10px] bg-[#292d43] border border-[#505672] text-[#f5f5ff] placeholder-[#a4abc2] text-[0.95rem]"
                />
                <div className="flex gap-1.5 flex-wrap mt-2">
                  {TOPIC_SUGGESTIONS.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTopic(t)}
                      className="border border-[#4a506b] bg-[#292d43] hover:border-[#a77aff] text-[#c8cce0] hover:text-white rounded-full px-2.5 py-1 text-[0.72rem] cursor-pointer"
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="log-minutes" className="block text-[#f4f4fb] text-[0.88rem] font-semibold mb-1.5">
                  Duration
                </label>
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 border border-[#505672] bg-[#292d43] rounded-[10px] px-2.5 min-h-[42px] text-[#c5c9db] text-[0.82rem]">
                    <input
                      id="log-minutes"
                      type="number"
                      min={1}
                      max={1440}
                      step={1}
                      inputMode="numeric"
                      value={minutesRaw}
                      onChange={(e) => {
                        setMinutesRaw(e.target.value);
                        if (errors.minutes) setErrors((prev) => ({ ...prev, minutes: undefined }));
                      }}
                      aria-label="Study duration in minutes"
                      className="w-[58px] min-h-[36px] text-center bg-transparent border-0 text-white font-extrabold text-[0.95rem] outline-none"
                    />
                    <span>min</span>
                  </div>
                  <div className="flex gap-1.5 flex-wrap">
                    {DURATION_PRESETS.map((p) => {
                      const active = Number(minutesRaw) === p;
                      return (
                        <button
                          key={p}
                          type="button"
                          onClick={() => {
                            setMinutesRaw(String(p));
                            if (errors.minutes) setErrors((prev) => ({ ...prev, minutes: undefined }));
                          }}
                          className={`rounded-full px-2.5 py-1 text-[0.73rem] font-semibold border cursor-pointer ${
                            active
                              ? 'border-[#a77aff] bg-[#393052] text-white'
                              : 'border-[#4a506b] bg-[#24283d] text-[#c8cce0] hover:border-[#a77aff]'
                          }`}
                        >
                          {p}m
                        </button>
                      );
                    })}
                  </div>
                </div>
                {errors.minutes && (
                  <p role="alert" className="text-[#ff9eaa] text-[0.76rem] mt-1">
                    {errors.minutes}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="log-date" className="block text-[#f4f4fb] text-[0.88rem] font-semibold mb-1.5">
                  Date
                </label>
                <input
                  id="log-date"
                  type="date"
                  max={today}
                  value={date}
                  onChange={(e) => {
                    setDate(e.target.value);
                    if (errors.date) setErrors((prev) => ({ ...prev, date: undefined }));
                  }}
                  className="w-full min-h-[42px] px-3 rounded-[10px] bg-[#292d43] border border-[#505672] text-[#f5f5ff] text-[0.92rem]"
                />
                {errors.date && (
                  <p role="alert" className="text-[#ff9eaa] text-[0.76rem] mt-1">
                    {errors.date}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-4">
              <span className="block text-[#f4f4fb] text-[0.88rem] font-semibold mb-1.5">Mood</span>
              <div className="flex gap-2 flex-wrap">
                {MOOD_OPTIONS.map((opt) => {
                  const selected = mood === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setMood(opt.value)}
                      className={`rounded-full px-3 py-1.5 text-[0.78rem] font-semibold border cursor-pointer ${
                        selected
                          ? 'border-[#a77aff] bg-[#393052] text-white shadow-[0_0_12px_rgba(167,122,255,0.22)]'
                          : 'border-[#4a506b] bg-[#24283d] text-[#c8cce0] hover:border-[#a77aff]'
                      }`}
                    >
                      {opt.emoji} {opt.value}
                    </button>
                  );
                })}
              </div>
            </div>

            <fieldset className="mt-5 border-0 p-0">
              <div className="flex justify-between items-center gap-2 flex-wrap mb-2">
                <legend className="text-[#f4f4fb] text-[0.9rem] font-semibold p-0">
                  Confidence · <strong className="text-[#ffbf7b]">{confPct}%</strong>
                </legend>
                <span className="border border-[#e5ad59] bg-[#493a2b] text-[#ffd27c] px-2.5 py-1 rounded-[8px] text-[0.76rem] font-bold">
                  {confidence}/5 · {CONFIDENCE_LABELS[confidence]}
                </span>
              </div>

              <div className="confidence-horizontal">
                <div className="confidence-gradient" />
                <input
                  type="range"
                  min={1}
                  max={5}
                  step={1}
                  value={confidence}
                  onChange={(e) => {
                    setConfidence(Number(e.target.value));
                    if (errors.confidence) setErrors((prev) => ({ ...prev, confidence: undefined }));
                  }}
                  aria-label="Confidence level from 1 to 5"
                  aria-valuetext={`${confidence} of 5, ${CONFIDENCE_LABELS[confidence]}`}
                />
                <span className="confidence-knob" style={{ left: `${knobLeft}%` }}>
                  {confPct}%
                </span>
              </div>

              <div className="flex justify-between text-[#aeb3c9] text-[0.72rem] mt-1">
                <span>Low</span>
                <span>{CONFIDENCE_HINTS[confidence]}</span>
                <span>High</span>
              </div>
              {errors.confidence && (
                <p role="alert" className="text-[#ff9eaa] text-[0.76rem] mt-1">
                  {errors.confidence}
                </p>
              )}
            </fieldset>

            <div className="flex items-center justify-between gap-3 flex-wrap mt-5 px-3.5 py-3 rounded-[12px] border border-[#6e52a8] bg-[#25243c] text-[0.84rem] text-[#e8e8f4]">
              <span className="inline-flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#ffd092]" aria-hidden="true" />
                <span>Need a live countdown?</span>
              </span>
              <button
                type="button"
                onClick={() => onOpenTimer(Math.max(1, Math.min(600, Number(minutesRaw) || 25)))}
                className="border border-[#b88a62] bg-[#51402f] hover:bg-[#614c37] text-[#ffd092] rounded-[9px] px-3 py-1.5 text-[0.76rem] font-bold cursor-pointer"
              >
                Open Timer →
              </button>
            </div>

            <div className="grid grid-cols-2 sm:flex sm:items-center sm:justify-end gap-2.5 mt-5">
              {editingRecord && (
                <button type="button" onClick={resetForm} className="ss-btn ss-btn-ghost w-full sm:w-auto">
                  Cancel
                </button>
              )}
              {!editingRecord && (
                <button type="button" onClick={resetForm} className="ss-btn ss-btn-ghost w-full sm:w-auto">
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              )}
              {!editingRecord && (
                <button
                  type="button"
                  onClick={handleLaunchTimer}
                  className="ss-btn bg-[#2f355c] hover:bg-[#3a4270] text-white border border-[#5b6399] w-full sm:w-auto"
                >
                  <Timer className="w-4 h-4" aria-hidden="true" />
                  <span>Start Timer</span>
                </button>
              )}
              <button
                type="submit"
                className={`ss-btn ss-btn-gradient w-full sm:w-auto ${editingRecord ? 'col-span-1' : 'col-span-2 sm:col-span-1'}`}
              >
                {editingRecord ? 'Save Changes' : 'Save Session'}
              </button>
            </div>

            {statusMsg && (
              <p
                role="status"
                className={`mt-3 text-[0.86rem] font-semibold ${
                  statusMsg.tone === 'ok' ? 'text-[#78d9b0]' : 'text-[#c9b5ff]'
                }`}
              >
                {statusMsg.text}
              </p>
            )}
          </form>
        </div>

        <aside className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 gap-4">
          <article className="log-card p-5">
            <h3 className="text-[1rem] font-bold text-white mb-4">Daily Goal</h3>
            <div className="flex items-center gap-4">
              <div
                className="goal-ring"
                style={{
                  background: `conic-gradient(from -20deg, #ffb65f ${dailyPct}%, #a04dff ${dailyPct}%, #3b3d59 0)`,
                }}
              >
                <div className="relative z-10 text-center">
                  <strong className="block text-[1.3rem] text-white">{dailyPct}%</strong>
                  <small className="text-[#adb3c9] text-[0.68rem]">done</small>
                </div>
              </div>
              <div className="min-w-0 grid gap-1">
                <strong className="text-[1.02rem] text-white">
                  {formatDuration(stats.todayMinutes)} / {formatDuration(dailyGoalMins)}
                </strong>
                <span className="text-[#aeb3c9] text-[0.8rem]">
                  {dailyLeft === 0 ? 'Target reached!' : `${formatDuration(dailyLeft)} left today`}
                </span>
              </div>
            </div>
          </article>

          <article className="log-card p-5">
            <h3 className="text-[1rem] font-bold text-white mb-3">Recent Sessions</h3>
            <div className="grid gap-2.5">
              {recentLogs.length === 0 ? (
                <p className="text-[#aeb3c9] text-[0.82rem]">No sessions logged yet.</p>
              ) : (
                recentLogs.map((r) => (
                  <div key={r.id} className="border border-[#444b68] bg-[#252a40] rounded-[11px] p-3">
                    <div className="flex justify-between gap-2 items-center">
                      <strong className="text-[0.8rem] text-white">
                        {r.date === today
                          ? 'Today'
                          : parseYMD(r.date).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}
                      </strong>
                      <span className="text-[0.68rem] text-[#d5a9ff] bg-[#44335f] rounded-full px-2 py-0.5 font-semibold">
                        {r.confidence * 20}%
                      </span>
                    </div>
                    <div className="text-[#b5bbd0] text-[0.76rem] mt-1">
                      {r.subject} · {formatDuration(r.minutes)}
                    </div>
                    {r.topic && (
                      <div className="text-[#e4e6f3] text-[0.78rem] mt-1 truncate">
                        {r.topic}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </article>

          <article className="log-card p-5 md:col-span-2 lg:col-span-1">
            <h3 className="text-[1rem] font-bold text-white mb-3">Smart Alerts</h3>
            <ul className="grid gap-2 list-none p-0 m-0" aria-live="polite">
              {alerts.map((a) => (
                <li
                  key={a.id}
                  className={`px-3 py-2 rounded-[10px] border-l-4 text-[0.8rem] font-semibold ${
                    a.tone === 'warn'
                      ? 'bg-[#3d2e0a] text-[#fcd98a] border-[#f59e0b]'
                      : a.tone === 'ok'
                        ? 'bg-[#0f3a2e] text-[#8ee9c6] border-[#10b981]'
                        : 'bg-[#2a2147] text-[#ddd3ff] border-[#7c3aed]'
                  }`}
                >
                  {a.text}
                </li>
              ))}
            </ul>
          </article>
        </aside>
      </div>
    </section>
  );
}
