import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { Clock, Play, Sparkles, Trophy } from 'lucide-react';
import type { StudentProfile, StudyRecord, WeeklyStats } from '../types/study';
import { formatDuration, parseYMD } from '../utils/studyStats';
import { FormattedText } from './FormattedText';

interface DashboardViewProps {
  profile: StudentProfile;
  records: StudyRecord[];
  goal: number;
  stats: WeeklyStats;
  onSaveGoal: (nextGoal: number) => void;
  onStartSprint: () => void;
  onStartWeakSprint: (subject: string) => void;
}

export function DashboardView({
  profile,
  records,
  goal,
  stats,
  onSaveGoal,
  onStartSprint,
  onStartWeakSprint,
}: DashboardViewProps) {
  const [goalInput, setGoalInput] = useState(String(goal));
  const [goalError, setGoalError] = useState('');
  const [goalSaved, setGoalSaved] = useState('');

  const [reportText, setReportText] = useState('');
  const [reportMeta, setReportMeta] = useState('');
  const [reportError, setReportError] = useState('');
  const [reportLoading, setReportLoading] = useState(false);

  const journeyRef = useRef<HTMLDivElement | null>(null);
  const stepRefs = useRef<(HTMLDivElement | null)[]>([]);
  const prevStepRef = useRef<number | null>(null);
  const [boyPos, setBoyPos] = useState({ left: 60, bottom: 100 });
  const [isJumping, setIsJumping] = useState(false);
  const [animateMove, setAnimateMove] = useState(false);
  const [bouncedStep, setBouncedStep] = useState<number | null>(null);

  useEffect(() => {
    setGoalInput(String(goal));
  }, [goal]);

  const hours = stats.weekMinutes / 60;
  const remainingHours = stats.remainingMinutes / 60;
  const step = stats.cappedPct >= 100 ? 7 : Math.min(6, Math.floor((stats.cappedPct / 100) * 7));

  const updateBoyPosition = useCallback(() => {
    const container = journeyRef.current;
    const bar = stepRefs.current[step];
    if (!container || !bar) return;
    const jr = container.getBoundingClientRect();
    const br = bar.getBoundingClientRect();
    if (jr.width === 0 || br.width === 0) return;
    setBoyPos({
      left: br.left - jr.left + br.width / 2,
      bottom: jr.bottom - br.top,
    });
  }, [step]);

  useLayoutEffect(() => {
    updateBoyPosition();
  }, [updateBoyPosition, goal, stats.weekMinutes]);

  useEffect(() => {
    const el = journeyRef.current;
    const bar = stepRefs.current[step];
    if (!el) return;
    const ro = new ResizeObserver(updateBoyPosition);
    ro.observe(el);
    if (bar) ro.observe(bar);
    window.addEventListener('resize', updateBoyPosition);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateBoyPosition);
    };
  }, [updateBoyPosition, step]);

  useEffect(() => {
    if (prevStepRef.current !== null && step !== prevStepRef.current) {
      const movedUp = step > prevStepRef.current;
      setAnimateMove(true);
      if (movedUp) {
        setIsJumping(true);
        setBouncedStep(step);
      }
      const t = window.setTimeout(() => {
        setIsJumping(false);
        setBouncedStep(null);
        setAnimateMove(false);
      }, 840);
      prevStepRef.current = step;
      return () => window.clearTimeout(t);
    }
    prevStepRef.current = step;
  }, [step]);

  function handleGoalSubmit(e: FormEvent) {
    e.preventDefault();
    const n = Number(goalInput);
    if (goalInput.trim() === '' || !Number.isFinite(n) || n < 0.5 || n > 168) {
      setGoalSaved('');
      setGoalError('Enter a goal between 0.5 and 168 hours.');
      return;
    }
    const rounded = Math.round(n * 2) / 2;
    setGoalError('');
    onSaveGoal(rounded);
    setGoalInput(String(rounded));
    setGoalSaved(`Saved: ${rounded}h / week`);
  }

  async function handleGenerateReport() {
    if (records.length === 0) {
      setReportError('Log at least one session first.');
      setReportText('');
      return;
    }
    setReportLoading(true);
    setReportError('');
    setReportMeta('');
    try {
      const res = await fetch('/api/ai/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ records, goal }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        report?: string;
        sessionCount?: number;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status}).`);
      }
      if (!data.report) {
        throw new Error('No report text returned.');
      }
      setReportText(data.report);
      setReportMeta(`Generated from ${data.sessionCount ?? records.length} sessions`);
    } catch (err) {
      setReportError(err instanceof Error ? err.message : 'Could not generate report.');
    } finally {
      setReportLoading(false);
    }
  }

  const maxDailyMins = Math.max(60, ...stats.daily.map((d) => d.minutes));
  const sortedSubjects = [...stats.subjects].sort((a, b) => b.weekMinutes - a.weekMinutes);
  const maxSubjectMins = Math.max(1, ...sortedSubjects.map((s) => s.weekMinutes));
  const sortedByConf = [...stats.subjects].sort((a, b) => b.avgConfidence - a.avgConfidence);

  return (
    <section id="panel-dashboard" role="tabpanel" aria-labelledby="tab-dashboard" className="panel-enter">
      <div className="dash">
        <div className="dash-welcome">
          <div>
            <h2 className="text-[1.15rem] font-extrabold">
              Welcome back, {profile.name}
            </h2>
            <p className="text-[#cbd0eb] text-[0.88rem] mt-0.5">
              {stats.remainingMinutes > 0
                ? `${remainingHours.toFixed(1)} hrs left this week`
                : 'Weekly goal reached'}
            </p>
          </div>
          <button type="button" className="dash-start inline-flex items-center justify-center gap-2" onClick={onStartSprint}>
            <Clock className="w-4 h-4" aria-hidden="true" />
            <span>Start Study Sprint</span>
          </button>
        </div>

        <div className="dash-grid">
          <article className="d-card">
            <h3 className="text-[1rem] font-bold">Weekly Goal Journey</h3>
            <p className="text-[0.82rem] text-[#bfc5e2] mt-1">
              {hours.toFixed(1)} / {goal} hrs · {stats.rawPct}% completed
            </p>

            <div className="journey" ref={journeyRef}>
              <div className="journey-steps">
                {stats.daily.map((d, i) => {
                  const cumulative = stats.daily
                    .slice(0, i + 1)
                    .reduce((sum, x) => sum + x.minutes, 0);
                  const cp = Math.min(100, Math.round((cumulative / Math.max(30, stats.targetMinutes)) * 100));
                  const milestone = (goal * (i + 1)) / 7;
                  const desktopH = 86 + Math.round((i / 6) * 102);
                  const tabletH = 78 + Math.round((i / 6) * 90);
                  const mobileH = 62 + Math.round((i / 6) * 72);
                  const cls = [
                    'journey-step',
                    i < step ? 'done' : '',
                    i === step ? 'current' : '',
                    bouncedStep === i ? 'bar-bounce' : '',
                  ]
                    .filter(Boolean)
                    .join(' ');

                  return (
                    <div
                      key={d.date}
                      ref={(el) => {
                        stepRefs.current[i] = el;
                      }}
                      className={cls}
                      style={
                        {
                          '--h-lg': `${desktopH}px`,
                          '--h-md': `${tabletH}px`,
                          '--h-sm': `${mobileH}px`,
                        } as CSSProperties
                      }
                      title={`Milestone: ${milestone.toFixed(1)}h · Cumulative: ${(cumulative / 60).toFixed(1)}h`}
                    >
                      <span className="text-[0.92em] leading-tight">
                        {milestone.toFixed(1)}h<span className="journey-goal-word"> goal</span>
                      </span>
                      <span className="mt-auto text-[#d8d2f8]">{cp}%</span>
                    </div>
                  );
                })}

                <div
                  ref={(el) => {
                    stepRefs.current[7] = el;
                  }}
                  className={`journey-step summit ${step === 7 ? 'current' : ''} ${bouncedStep === 7 ? 'bar-bounce' : ''}`}
                  style={
                    {
                      '--h-lg': '264px',
                      '--h-md': '236px',
                      '--h-sm': '196px',
                    } as CSSProperties
                  }
                  title={`Summit: ${goal}h weekly goal`}
                >
                  <Trophy className="w-4 h-4 sm:w-5 sm:h-5 text-[#ffd75d]" aria-hidden="true" />
                  <span className="text-[0.9em] leading-tight">SUMMIT</span>
                  <span className="text-[#ffe29b] text-[0.98em] leading-tight">{goal} HRS</span>
                </div>
              </div>

              <div
                className={`journey-boy ${isJumping ? 'jump' : ''} ${animateMove ? 'move-smooth' : ''}`}
                style={{ left: `${boyPos.left}px`, bottom: `${boyPos.bottom}px` }}
                role="img"
                aria-label="StudySprint student mascot standing on the current goal step"
              >
                <img src="/assets/mascot.png" alt="StudySprint student mascot" />
              </div>
            </div>

            <div className="flex justify-between gap-2.5 flex-wrap text-[#c7c9e6] text-[0.8rem] mt-2.5">
              <span>
                {stats.cappedPct >= 100
                  ? 'Summit reached'
                  : `Step ${step + 1} of 7`}
              </span>
              <strong className="text-[#ffd08f]">
                {stats.remainingMinutes > 0
                  ? `${remainingHours.toFixed(1)} hrs to goal`
                  : stats.overMinutes > 0
                    ? `+${(stats.overMinutes / 60).toFixed(1)} hrs over goal`
                    : 'Goal reached'}
              </strong>
            </div>

            <form className="dashboard-goal-form" onSubmit={handleGoalSubmit} noValidate>
              <div>
                <label htmlFor="weekly-goal-input" className="block text-[#f4f2ff] font-bold text-[0.88rem]">
                  Weekly study goal
                </label>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <input
                  id="weekly-goal-input"
                  type="number"
                  min={0.5}
                  max={168}
                  step={0.5}
                  inputMode="decimal"
                  value={goalInput}
                  onChange={(e) => {
                    setGoalInput(e.target.value);
                    setGoalError('');
                    setGoalSaved('');
                  }}
                  aria-label="Weekly study goal in hours"
                  className="w-[88px] min-h-[38px] px-2.5 py-1.5 border border-[#65618c] rounded-[9px] bg-[#171a2d] text-white font-bold text-[0.92rem]"
                />
                <span className="text-[#c8c4df] text-[0.8rem]">hrs / wk</span>
                <button type="submit" className="ss-btn ss-btn-light ss-btn-sm">
                  Save goal
                </button>
              </div>
              {goalError && (
                <p role="alert" className="basis-full text-[#ff9eaa] text-[0.78rem] mt-0.5">
                  {goalError}
                </p>
              )}
              {goalSaved && !goalError && (
                <p role="status" className="basis-full text-[#78d9b0] text-[0.78rem] mt-0.5">
                  {goalSaved}
                </p>
              )}
            </form>
          </article>

          <article className="d-card flex flex-col">
            <h3 className="text-[1rem] font-bold">Total Hours · Last 7 Days</h3>
            <div className="d-total">{hours.toFixed(1)} hrs</div>
            <div className="text-[#78d9b0] text-[0.83rem] font-bold">
              {stats.cappedPct >= 100
                ? '✓ Weekly goal reached'
                : `↗ ${remainingHours.toFixed(1)} hrs left`}
            </div>

            <div className="dash-bars mt-auto">
              {stats.daily.map((d) => {
                const h = Math.max(3, Math.round((d.minutes / maxDailyMins) * 112));
                return (
                  <div
                    key={d.date}
                    className="h-full flex-1 flex flex-col justify-end items-center gap-1.5 min-w-0"
                  >
                    <span className="text-[0.7rem] font-bold text-[#f5eaff]">
                      {(d.minutes / 60).toFixed(1)}h
                    </span>
                    <div
                      className={`dash-bar ${d.isToday ? 'today' : ''}`}
                      style={{ height: `${h}px` }}
                      title={`${d.label}: ${formatDuration(d.minutes)}`}
                    />
                    <span className="text-[0.72rem] text-[#c4c9e6] pb-1">{d.label}</span>
                  </div>
                );
              })}
            </div>

            <div className="bg-[#303554] rounded-[10px] px-3 py-2.5 mt-3 text-[#d7dcf5] text-[0.82rem]">
              ↗ Daily average: <strong className="text-white">{(hours / 7).toFixed(1)} hrs</strong>
            </div>
          </article>
        </div>

        <div className="dash-bottom">
          <article className="d-card">
            <h3 className="text-[1rem] font-bold">Study Time per Subject</h3>
            <p className="text-[0.8rem] text-[#bfc5e2] mt-0.5">Last 7 days</p>
            <div className="grid gap-3 mt-4">
              {sortedSubjects.length === 0 ? (
                <p className="text-[#c5c9e1] text-[0.84rem] py-2">No sessions logged yet.</p>
              ) : (
                sortedSubjects.map((s) => (
                  <div
                    key={s.key}
                    className="grid grid-cols-[minmax(76px,1fr)_minmax(56px,1.7fr)_auto] gap-2.5 items-center text-[0.8rem]"
                  >
                    <span className="text-[#e9eaff] truncate">{s.name}</span>
                    <span className="subject-track">
                      <i
                        style={{
                          width: `${s.weekMinutes > 0 ? Math.max(4, (s.weekMinutes / maxSubjectMins) * 100) : 0}%`,
                        }}
                      />
                    </span>
                    <span className="text-[#e3e5f8] tabular-nums whitespace-nowrap">
                      {(s.weekMinutes / 60).toFixed(1)}h
                    </span>
                  </div>
                ))
              )}
            </div>
          </article>

          <article className="d-card">
            <h3 className="text-[1rem] font-bold">Weakest Subject</h3>
            <p className="text-[0.8rem] text-[#bfc5e2] mt-0.5">Lowest average confidence</p>
            <div className="weak-box">
              {stats.weakestSubject ? (
                <>
                  <div className="text-[1.02rem] font-extrabold text-white">
                    {stats.weakestSubject.name} · {Math.round((stats.weakestSubject.avgConfidence / 5) * 100)}%
                  </div>
                  <div className="text-[#ffc18b] text-[0.8rem] my-1">
                    Avg {stats.weakestSubject.avgConfidence.toFixed(1)} / 5
                  </div>
                  <button
                    type="button"
                    onClick={() => onStartWeakSprint(stats.weakestSubject!.name)}
                    className="mt-2 inline-flex items-center gap-1.5 border border-[#77729a] bg-[#48405f] hover:bg-[#574e72] text-white rounded-[9px] px-3 py-1.5 text-[0.78rem] font-bold cursor-pointer"
                  >
                    <Play className="w-3 h-3" aria-hidden="true" />
                    <span>25-min sprint</span>
                  </button>
                </>
              ) : (
                <p className="text-[#e8e3f1] text-[0.84rem]">Log a session to detect focus areas.</p>
              )}
            </div>
            {sortedByConf.length > 0 && (
              <div className="text-[0.74rem] text-[#c7c9e6] mt-2.5 leading-relaxed">
                {sortedByConf.map((s, i) => (
                  <span key={s.key}>
                    {i > 0 && <span className="mx-1.5 opacity-50">·</span>}
                    {s.name} {Math.round((s.avgConfidence / 5) * 100)}%
                  </span>
                ))}
              </div>
            )}
          </article>

          <article className="d-card">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[1rem] font-bold">Daily Streak</h3>
              <span className="text-[#ffb66e] text-[0.84rem] font-extrabold">
                ✦ {stats.streak} {stats.streak === 1 ? 'day' : 'days'}
              </span>
            </div>
            <div className="flex justify-between text-[#c4c9e6] text-[0.78rem] mt-3 mb-2">
              <span>Last 7 days</span>
              <span>{stats.activeDays} active</span>
            </div>
            <div className="flex gap-1.5 items-center">
              {stats.daily.map((d) => (
                <span
                  key={d.date}
                  className={`streak-dot ${d.minutes > 0 ? (d.isToday ? 'today' : 'done') : ''}`}
                  title={`${d.label}: ${formatDuration(d.minutes)}`}
                />
              ))}
            </div>
            <div className="border-t border-[#454a6c] mt-4 pt-3">
              <p className="text-[0.78rem] text-[#bfc5e2]">Recent Session</p>
              <div className="flex justify-between gap-2 items-center bg-[#303551] border border-[#4d5377] rounded-[10px] px-3 py-2.5 mt-2 text-[0.8rem] text-[#f3f4ff]">
                {stats.latestSession ? (
                  <>
                    <span className="truncate">
                      {formatDuration(stats.latestSession.minutes)} · {stats.latestSession.subject}
                    </span>
                    <small className="text-[#c5c9e1] whitespace-nowrap">
                      {parseYMD(stats.latestSession.date).toLocaleDateString(undefined, {
                        day: 'numeric',
                        month: 'short',
                      })}
                    </small>
                  </>
                ) : (
                  <>
                    <span>No sessions yet</span>
                    <small className="text-[#c5c9e1]">—</small>
                  </>
                )}
              </div>
            </div>
          </article>
        </div>

        <section className="ai-report-card" aria-labelledby="ai-report-title">
          <div className="flex justify-between items-center gap-4 flex-wrap">
            <div>
              <h2 id="ai-report-title" className="text-[1.1rem] font-bold text-white">
                AI Study Report
              </h2>
              <p className="text-[#b8bfd6] text-[0.84rem] mt-0.5">
                Summary and next-week plan from your logged sessions.
              </p>
            </div>
            <button
              type="button"
              onClick={handleGenerateReport}
              disabled={reportLoading}
              className="ss-btn ss-btn-gradient"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>{reportLoading ? 'Generating...' : 'Generate Report'}</span>
            </button>
          </div>

          {reportError && (
            <div role="alert" className="mt-3 px-3.5 py-2.5 rounded-[11px] border border-[#7c3d4f] bg-[#2a1722] text-[#ffadb8] text-[0.84rem]">
              {reportError}
            </div>
          )}

          {reportText && (
            <div className="mt-3">
              {reportMeta && <p className="text-[0.76rem] text-[#aeb6cf] mb-1.5">{reportMeta}</p>}
              <div className="leading-relaxed p-4 rounded-[12px] bg-[#111629] border border-[#454c70] text-[#f1f2ff] text-[0.87rem]">
                <FormattedText text={reportText} />
              </div>
            </div>
          )}
        </section>
      </div>
    </section>
  );
}
