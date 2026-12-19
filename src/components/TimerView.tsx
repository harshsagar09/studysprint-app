import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, SkipForward, Square } from 'lucide-react';
import type { PendingTimerMeta, StudyRecord, WeeklyStats } from '../types/study';
import { formatDuration, pad2, todayYMD } from '../utils/studyStats';

interface TimerViewProps {
  goal: number;
  stats: WeeklyStats;
  records: StudyRecord[];
  pendingSprint: PendingTimerMeta | null;
  presetMinutes: number | null;
  onClearPendingSprint: () => void;
  onClearPresetMinutes: () => void;
  onTimerCompleted: (elapsedMinutes: number, meta: PendingTimerMeta | null) => void;
}

const PRESETS = [15, 25, 45, 60];

export function TimerView({
  goal,
  stats,
  records,
  pendingSprint,
  presetMinutes,
  onClearPendingSprint,
  onClearPresetMinutes,
  onTimerCompleted,
}: TimerViewProps) {
  const [mode, setMode] = useState<'focus' | 'break'>('focus');
  const [durationSec, setDurationSec] = useState(1500);
  const [focusDurationSec, setFocusDurationSec] = useState(1500);
  const [leftSec, setLeftSec] = useState(1500);
  const [running, setRunning] = useState(false);
  const [customMin, setCustomMin] = useState('');
  const [activeMeta, setActiveMeta] = useState<PendingTimerMeta | null>(null);
  const [message, setMessage] = useState('');

  const endAtRef = useRef<number>(0);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeMetaRef = useRef<PendingTimerMeta | null>(null);
  const modeRef = useRef<'focus' | 'break'>('focus');
  const durationRef = useRef(1500);
  const focusDurRef = useRef(1500);

  activeMetaRef.current = activeMeta;
  modeRef.current = mode;
  durationRef.current = durationSec;
  focusDurRef.current = focusDurationSec;

  const playBeep = useCallback(() => {
    try {
      const ctx = audioCtxRef.current;
      if (ctx) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.value = 880;
        gain.gain.setValueAtTime(0.22, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.85);
        osc.start();
        osc.stop(ctx.currentTime + 0.85);
      }
    } catch {
      // ignore audio restrictions
    }
    try {
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate([200, 100, 200]);
      }
    } catch {
      // ignore vibration unsupported
    }
  }, []);

  const ensureAudio = useCallback(() => {
    try {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtor) {
        audioCtxRef.current = audioCtxRef.current ?? new AudioCtor();
        audioCtxRef.current.resume?.();
      }
    } catch {
      // ignore audio init failures
    }
  }, []);

  const beginCountdown = useCallback(
    (seconds: number) => {
      ensureAudio();
      const target = seconds > 0 ? seconds : durationRef.current;
      endAtRef.current = Date.now() + target * 1000;
      setLeftSec(target);
      setRunning(true);
    },
    [ensureAudio],
  );

  useEffect(() => {
    if (!pendingSprint) return;
    const secs = Math.max(60, Math.min(36000, pendingSprint.minutes * 60));
    setActiveMeta(pendingSprint);
    setMode('focus');
    setDurationSec(secs);
    setFocusDurationSec(secs);
    setCustomMin('');
    setMessage(`${pendingSprint.subject} · ${pendingSprint.minutes}m sprint`);
    beginCountdown(secs);
    onClearPendingSprint();
  }, [pendingSprint, beginCountdown, onClearPendingSprint]);

  useEffect(() => {
    if (presetMinutes === null) return;
    const secs = Math.max(60, Math.min(36000, presetMinutes * 60));
    setRunning(false);
    setMode('focus');
    setDurationSec(secs);
    setFocusDurationSec(secs);
    setLeftSec(secs);
    setCustomMin(String(presetMinutes));
    setMessage('');
    onClearPresetMinutes();
  }, [presetMinutes, onClearPresetMinutes]);

  const handleFinish = useCallback(() => {
    setRunning(false);
    playBeep();
    if (modeRef.current === 'focus') {
      const mins = Math.max(1, Math.round(durationRef.current / 60));
      const meta = activeMetaRef.current;
      setActiveMeta(null);
      setLeftSec(durationRef.current);
      setMessage('Sprint complete!');
      onTimerCompleted(mins, meta);
    } else {
      setMode('focus');
      setDurationSec(focusDurRef.current);
      setLeftSec(focusDurRef.current);
      setMessage('Break finished. Ready to focus.');
    }
  }, [playBeep, onTimerCompleted]);

  useEffect(() => {
    if (!running) return;
    const tick = () => {
      const remaining = Math.max(0, (endAtRef.current - Date.now()) / 1000);
      setLeftSec(remaining);
      if (remaining <= 0) handleFinish();
    };
    const id = window.setInterval(tick, 100);
    const onVis = () => {
      if (document.visibilityState === 'visible') tick();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [running, handleFinish]);

  function selectPreset(mins: number) {
    const secs = mins * 60;
    setRunning(false);
    setMode('focus');
    setDurationSec(secs);
    setFocusDurationSec(secs);
    setLeftSec(secs);
    setCustomMin('');
    setMessage('');
  }

  function applyCustom(raw: string) {
    setCustomMin(raw);
    if (raw === '') return;
    const n = Number(raw);
    if (!Number.isInteger(n) || n < 1 || n > 600) {
      setMessage('Enter 1–600 whole minutes.');
      return;
    }
    const secs = n * 60;
    setRunning(false);
    setMode('focus');
    setDurationSec(secs);
    setFocusDurationSec(secs);
    setLeftSec(secs);
    setMessage('');
  }

  function toggleStartPause() {
    if (running) {
      const remaining = Math.max(0, (endAtRef.current - Date.now()) / 1000);
      setLeftSec(remaining);
      setRunning(false);
    } else {
      beginCountdown(leftSec <= 0 ? durationSec : leftSec);
      setMessage('');
    }
  }

  function handleStop() {
    const remaining = running ? Math.max(0, (endAtRef.current - Date.now()) / 1000) : leftSec;
    const elapsedMin = Math.ceil((durationSec - remaining) / 60);
    const wasFocus = mode === 'focus';
    setRunning(false);
    setLeftSec(durationSec);
    if (wasFocus && elapsedMin >= 1 && remaining < durationSec) {
      const meta = activeMeta;
      setActiveMeta(null);
      onTimerCompleted(elapsedMin, meta);
      setMessage(`Logged ${elapsedMin}m sprint.`);
    } else {
      setMessage('Timer stopped.');
    }
  }

  function handleSkip() {
    if (mode === 'break') {
      setRunning(false);
      setMode('focus');
      setDurationSec(focusDurationSec);
      setLeftSec(focusDurationSec);
      setMessage('Break skipped.');
      return;
    }
    setRunning(false);
    setMode('break');
    setDurationSec(300);
    setLeftSec(300);
    setMessage('5m break started.');
    beginCountdown(300);
  }

  function addMinutes(mins: number) {
    const addSec = mins * 60;
    if (durationSec + addSec > 36000) {
      setMessage('Max sprint length is 10 hours.');
      return;
    }
    const currentLeft = running ? Math.max(0, (endAtRef.current - Date.now()) / 1000) : leftSec;
    const nextDur = durationSec + addSec;
    const nextLeft = currentLeft + addSec;
    setDurationSec(nextDur);
    if (mode === 'focus') setFocusDurationSec(nextDur);
    setLeftSec(nextLeft);
    if (running) endAtRef.current += addSec * 1000;
    setMessage('');
  }

  function handleReset() {
    setRunning(false);
    setLeftSec(durationSec);
    setMessage('');
  }

  const ticks = useMemo(
    () =>
      Array.from({ length: 60 }, (_, i) => {
        const a = (i * Math.PI) / 30;
        const mj = i % 5 === 0;
        const r2 = mj ? 110 : 118;
        return {
          i,
          mj,
          x1: 150 + 124 * Math.sin(a),
          y1: 150 - 124 * Math.cos(a),
          x2: 150 + r2 * Math.sin(a),
          y2: 150 - r2 * Math.cos(a),
        };
      }),
    [],
  );

  const numerals = useMemo(
    () =>
      Array.from({ length: 12 }, (_, idx) => {
        const k = idx + 1;
        const a = (k * Math.PI) / 6;
        return {
          k,
          x: 150 + 94 * Math.sin(a),
          y: 150 - 94 * Math.cos(a),
          label: String(k * 5),
        };
      }),
    [],
  );

  const safeLeft = Math.max(0, leftSec);
  const fl = Math.floor(safeLeft + 1e-6);
  const tenths = Math.min(9, Math.floor((safeLeft - fl) * 10 + 1e-6));
  const elapsed = Math.max(0, durationSec - safeLeft);
  const fraction = Math.min(1, Math.max(0, elapsed / Math.max(1, durationSec)));
  const knobAngle = fraction * 2 * Math.PI;
  const knobX = 150 + 136 * Math.sin(knobAngle);
  const knobY = 150 - 136 * Math.cos(knobAngle);

  const today = todayYMD();
  const todaySubjects = Array.from(
    new Set(records.filter((r) => r.date === today).map((r) => r.subject)),
  );
  const dailyTargetMins = Math.max(1, Math.round((goal * 60) / 7));
  const dailyBarPct = Math.min(100, (stats.todayMinutes / dailyTargetMins) * 100);

  return (
    <section id="panel-timer" role="tabpanel" aria-labelledby="tab-timer" className="panel-enter">
      <div className="max-w-[640px] mx-auto">
        <div className="clock-card">
          <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
            <h2 className="text-[1.1rem] font-extrabold text-[#e9e5f7]">Study Timer</h2>
            {activeMeta && (
              <span className="text-[0.76rem] font-bold px-2.5 py-1 rounded-full bg-[#393052] border border-[#725aa4] text-[#e4d8ff]">
                {activeMeta.subject}
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-2 items-center mb-3">
            {PRESETS.map((p) => {
              const sel = mode === 'focus' && durationSec === p * 60;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => selectPreset(p)}
                  className={`rounded-full px-3.5 py-1.5 min-h-[36px] text-[0.86rem] font-bold border cursor-pointer ${
                    sel
                      ? 'bg-[#6e5fc0] border-[#6e5fc0] text-white'
                      : 'bg-[#26224a] border-[#3e3866] text-[#cfc9e8] hover:border-[#8e7fd6]'
                  }`}
                >
                  {p} min
                </button>
              );
            })}
            <input
              type="number"
              min={1}
              max={600}
              inputMode="numeric"
              value={customMin}
              onChange={(e) => applyCustom(e.target.value)}
              placeholder="Custom"
              aria-label="Custom minutes"
              className="w-[92px] min-h-[36px] px-2.5 py-1 rounded-[10px] bg-[#201c3a] border border-[#3e3866] text-[#e9e5f7] text-[0.88rem]"
            />
          </div>

          <svg
            className="dial-svg"
            viewBox="0 0 300 300"
            role="img"
            aria-label={`Study timer, ${pad2(Math.floor(fl / 60))}:${pad2(fl % 60)} left`}
          >
            <defs>
              <linearGradient id="gArc" gradientUnits="userSpaceOnUse" x1="14" y1="0" x2="286" y2="0">
                <stop offset="0" stopColor="#8E7FD6" />
                <stop offset="0.55" stopColor="#C58FB8" />
                <stop offset="1" stopColor="#E0A878" />
              </linearGradient>
              <linearGradient id="gBrk" gradientUnits="userSpaceOnUse" x1="14" y1="0" x2="286" y2="0">
                <stop offset="0" stopColor="#6FB3A3" />
                <stop offset="1" stopColor="#A6CF9C" />
              </linearGradient>
            </defs>
            <path
              d="M150 14A136 136 0 0 1 150 286A136 136 0 0 1 150 14"
              fill="none"
              stroke="#2A2646"
              strokeWidth="8"
              pathLength={1}
            />
            <g>
              {ticks.map((t) => (
                <line
                  key={t.i}
                  x1={t.x1.toFixed(1)}
                  y1={t.y1.toFixed(1)}
                  x2={t.x2.toFixed(1)}
                  y2={t.y2.toFixed(1)}
                  stroke={t.mj ? '#8D86B0' : '#4B4573'}
                  strokeWidth={t.mj ? 2.2 : 1.4}
                />
              ))}
            </g>
            <g>
              {numerals.map((n) => (
                <text
                  key={n.k}
                  x={n.x.toFixed(1)}
                  y={n.y.toFixed(1)}
                  fill="#8D86B0"
                  fontSize="12"
                  fontWeight="600"
                  textAnchor="middle"
                  dominantBaseline="central"
                >
                  {n.label}
                </text>
              ))}
            </g>
            <path
              d="M150 14A136 136 0 0 1 150 286A136 136 0 0 1 150 14"
              fill="none"
              stroke={mode === 'break' ? 'url(#gBrk)' : 'url(#gArc)'}
              strokeWidth="8"
              strokeLinecap="round"
              pathLength={1}
              strokeDasharray="1"
              strokeDashoffset={1 - fraction}
            />
            <circle cx={knobX.toFixed(1)} cy={knobY.toFixed(1)} r="8" fill="#BFAEE8" stroke="#181629" strokeWidth="3" />
            <g
              transform="translate(150,84)"
              fill="none"
              stroke={mode === 'break' ? '#8FCBB0' : '#E0A878'}
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M-14 0H-7L-3-9L3 9L7 0H14" />
            </g>
            <text
              x="150"
              y="108"
              fill={mode === 'break' ? '#8FCBB0' : '#E0A878'}
              fontSize="12"
              fontWeight="700"
              letterSpacing="1.5"
              textAnchor="middle"
            >
              {mode === 'break' ? 'BREAK TIME' : 'FOCUS SPRINT'}
            </text>
            <text x="150" y="160" textAnchor="middle" fill="#F1EEFB" fontSize="46" fontWeight="800" letterSpacing="-1">
              <tspan>{`${pad2(Math.floor(fl / 60))}:${pad2(fl % 60)}`}</tspan>
              <tspan fill="#E0A878" fontSize="20" fontWeight="700">.{tenths}</tspan>
            </text>
            <text x="150" y="178" fill="#A9A3C4" fontSize="9.5" letterSpacing="1" textAnchor="middle">
              MINUTES : SECONDS
            </text>
            <text x="150" y="198" fill="#CFC9E8" fontSize="11" fontWeight="600" textAnchor="middle">
              Elapsed: {Math.floor(elapsed / 60)}m {pad2(Math.floor(elapsed % 60))}s
            </text>
            <rect x="105" y="206" width="90" height="4" rx="2" fill="#2F2A52" />
            <rect x="105" y="206" width={(90 * fraction).toFixed(1)} height="4" rx="2" fill="#B58FC0" />
            <text x="150" y="224" fill="#A9A3C4" fontSize="9.5" letterSpacing="1" textAnchor="middle">
              {Math.round(fraction * 100)}% Completed
            </text>
          </svg>

          <div className="grid grid-cols-[1fr_1.35fr_1fr] gap-2 mt-2">
            <button type="button" onClick={handleStop} className="cb2 !text-[0.76rem] sm:!text-[0.85rem] !px-2 inline-flex items-center justify-center gap-1">
              <Square className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>STOP</span>
            </button>
            <button type="button" onClick={toggleStartPause} className="cb2 cb2-main !text-[0.86rem] sm:!text-[0.94rem] !px-2 inline-flex items-center justify-center gap-1.5">
              {running ? (
                <>
                  <Pause className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>PAUSE</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{safeLeft < durationSec && safeLeft > 0 ? 'RESUME' : 'START'}</span>
                </>
              )}
            </button>
            <button type="button" onClick={handleSkip} className="cb2 !text-[0.76rem] sm:!text-[0.85rem] !px-2 inline-flex items-center justify-center gap-1">
              <SkipForward className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{mode === 'break' ? 'FOCUS' : 'BREAK'}</span>
            </button>
          </div>

          <div className="flex justify-center gap-2 flex-wrap mt-3">
            {[5, 10, 15].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => addMinutes(m)}
                className="cb2 !min-h-[38px] !px-4 !text-[0.83rem]"
              >
                +{m}m
              </button>
            ))}
            <button
              type="button"
              onClick={handleReset}
              className="cb2 !min-h-[38px] !px-4 !text-[0.83rem] inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          </div>

          <p role="status" className="mt-3 min-h-[1.4em] text-center font-semibold text-[#d9c9f5] text-[0.88rem]">
            {message}
          </p>

          <div className="mt-4 border border-[#3e3866] rounded-[14px] px-4 py-3 bg-[#1f1b3a]">
            <small className="text-[#a9a3c4] text-[0.76rem]">Today’s Target</small>
            <strong className="block text-[1.02rem] text-white mt-0.5">
              {stats.todayMinutes} / {dailyTargetMins} mins
            </strong>
            <div className="h-2 rounded-full bg-[#2f2a52] my-2 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#8e7fd6] to-[#e0a878] transition-all duration-500"
                style={{ width: `${dailyBarPct}%` }}
              />
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-[0.8rem] text-[#a9a3c4]">
              {todaySubjects.length > 0 ? (
                todaySubjects.map((s) => (
                  <span key={s} className="text-[#8fd0ae]">
                    ✓ {s}
                  </span>
                ))
              ) : (
                <span>No sessions today yet.</span>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
