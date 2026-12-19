import { useState } from 'react';
import { Calendar, Clock, Download, Layers, Search, Trophy } from 'lucide-react';
import type { HistoryFilter, StudyRecord, WeeklyStats } from '../types/study';
import {
  CONFIDENCE_LABELS,
  buildHistoryCsv,
  filterHistoryRecords,
  formatDuration,
  parseYMD,
  subjectIcon,
  subjectKey,
  todayYMD,
} from '../utils/studyStats';

interface HistoryViewProps {
  records: StudyRecord[];
  goal: number;
  stats: WeeklyStats;
  filter: HistoryFilter;
  onChangeFilter: (next: HistoryFilter) => void;
  onEditRecord: (record: StudyRecord) => void;
  onDeleteRecord: (id: string) => void;
  onLoadSampleData: () => void;
}

const PAGE_SIZE = 5;

export function HistoryView({
  records,
  goal,
  stats,
  filter,
  onChangeFilter,
  onEditRecord,
  onDeleteRecord,
  onLoadSampleData,
}: HistoryViewProps) {
  const [page, setPage] = useState(1);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = filterHistoryRecords(records, filter);
  const totalFilteredMinutes = filtered.reduce((sum, r) => sum + r.minutes, 0);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pages);
  const pageRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const subjects = Array.from(new Set(records.map((r) => r.subject))).sort((a, b) =>
    a.localeCompare(b),
  );

  const totalAllMinutes = records.reduce((sum, r) => sum + r.minutes, 0);
  const timerCount = records.filter((r) => r.mode === 'timer').length;
  const avgConfidence = records.length
    ? Math.round(
        records.reduce((sum, r) => sum + r.confidence * 20, 0) / records.length,
      )
    : null;

  const weekBreakdown = [...stats.subjects]
    .filter((s) => s.weekMinutes > 0)
    .sort((a, b) => b.weekMinutes - a.weekMinutes);
  const maxWeekMin = Math.max(1, ...weekBreakdown.map((s) => s.weekMinutes));

  const today = todayYMD();

  function updateFilter(partial: Partial<HistoryFilter>) {
    setPage(1);
    onChangeFilter({ ...filter, ...partial });
  }

  function clearFilters() {
    setPage(1);
    onChangeFilter({ subjectKey: '', from: '', to: '', query: '', type: 'all' });
  }

  function exportCsv() {
    const csv = buildHistoryCsv(filtered);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `StudySprint-History-${today}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <section id="panel-history" role="tabpanel" aria-labelledby="tab-history" className="panel-enter">
      <div className="history-page">
        <div className="flex justify-between items-center gap-4 flex-wrap mb-5">
          <div>
            <h2 className="text-[clamp(1.35rem,2.4vw,1.8rem)] font-extrabold tracking-tight text-white">
              Study History
            </h2>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full md:w-auto">
            <label className="flex items-center gap-1.5 bg-[#222741] border border-[#3d4566] rounded-[10px] px-2.5 py-1 text-[#dce0f2] text-[0.76rem] min-w-0">
              <Calendar className="w-3.5 h-3.5 text-[#b7bfd7] shrink-0" aria-hidden="true" />
              <input
                type="date"
                value={filter.from}
                onChange={(e) => updateFilter({ from: e.target.value })}
                aria-label="Start date"
                className="bg-transparent border-0 text-white text-[0.76rem] min-h-[32px] w-full min-w-0 outline-none"
              />
            </label>
            <label className="flex items-center gap-1.5 bg-[#222741] border border-[#3d4566] rounded-[10px] px-2.5 py-1 text-[#dce0f2] text-[0.76rem] min-w-0">
              <span className="shrink-0">to</span>
              <input
                type="date"
                value={filter.to}
                onChange={(e) => updateFilter({ to: e.target.value })}
                aria-label="End date"
                className="bg-transparent border-0 text-white text-[0.76rem] min-h-[32px] w-full min-w-0 outline-none"
              />
            </label>
            <button type="button" onClick={clearFilters} className="ss-btn ss-btn-ghost ss-btn-sm w-full sm:w-auto">
              Clear
            </button>
            <button type="button" onClick={exportCsv} className="ss-btn ss-btn-gradient ss-btn-sm w-full sm:w-auto">
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 mb-5">
          <article className="history-stat !p-3 sm:!p-[15px] !gap-2.5 sm:!gap-3">
            <span className="w-9 h-9 sm:w-11 sm:h-11 rounded-[11px] grid place-items-center bg-gradient-to-br from-[#40366c] to-[#292747] text-[#c9b5ff] shrink-0">
              <Layers className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <small className="block text-[#aeb6cf] text-[0.7rem] sm:text-[0.74rem]">Total Sessions</small>
              <strong className="block text-[1rem] sm:text-[1.15rem] text-white truncate">{records.length}</strong>
              <em className="block not-italic text-[#85d9b1] text-[0.66rem] sm:text-[0.7rem]">+{stats.weekSessionCount} this week</em>
            </div>
          </article>

          <article className="history-stat !p-3 sm:!p-[15px] !gap-2.5 sm:!gap-3">
            <span className="w-9 h-9 sm:w-11 sm:h-11 rounded-[11px] grid place-items-center bg-gradient-to-br from-[#40366c] to-[#292747] text-[#c9b5ff] shrink-0">
              <Clock className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <small className="block text-[#aeb6cf] text-[0.7rem] sm:text-[0.74rem]">Total Time</small>
              <strong className="block text-[1rem] sm:text-[1.15rem] text-white truncate">
                {Math.floor(totalAllMinutes / 60)}h {String(totalAllMinutes % 60).padStart(2, '0')}m
              </strong>
              <em className="block not-italic text-[#85d9b1] text-[0.66rem] sm:text-[0.7rem]">Goal: {goal}h / wk</em>
            </div>
          </article>

          <article className="history-stat !p-3 sm:!p-[15px] !gap-2.5 sm:!gap-3">
            <span className="w-9 h-9 sm:w-11 sm:h-11 rounded-[11px] grid place-items-center bg-gradient-to-br from-[#40366c] to-[#292747] text-[#c9b5ff] shrink-0">
              <Calendar className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <small className="block text-[#aeb6cf] text-[0.7rem] sm:text-[0.74rem]">Timer Sprints</small>
              <strong className="block text-[1rem] sm:text-[1.15rem] text-white truncate">{timerCount}</strong>
              <em className="block not-italic text-[#85d9b1] text-[0.66rem] sm:text-[0.7rem]">
                {records.length ? `${Math.round((timerCount / records.length) * 100)}% timer` : 'Timer mode'}
              </em>
            </div>
          </article>

          <article className="history-stat !p-3 sm:!p-[15px] !gap-2.5 sm:!gap-3">
            <span className="w-9 h-9 sm:w-11 sm:h-11 rounded-[11px] grid place-items-center bg-gradient-to-br from-[#40366c] to-[#292747] text-[#c9b5ff] shrink-0">
              <Trophy className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <small className="block text-[#aeb6cf] text-[0.7rem] sm:text-[0.74rem]">Avg Confidence</small>
              <strong className="block text-[1rem] sm:text-[1.15rem] text-white truncate">
                {avgConfidence !== null ? `${avgConfidence}%` : '—'}
              </strong>
              <em className="block not-italic text-[#85d9b1] text-[0.66rem] sm:text-[0.7rem]">All sessions</em>
            </div>
          </article>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,2fr)_minmax(270px,0.95fr)] gap-4 items-start">
          <article className="history-panel">
            <div className="flex justify-between items-center gap-3 flex-wrap">
              <div>
                <h3 className="text-[1rem] font-bold text-white">
                  Sessions ({filtered.length})
                </h3>
                <small className="text-[#aeb6cf] text-[0.76rem]">
                  {formatDuration(totalFilteredMinutes)} total in filter
                </small>
              </div>
              <div className="flex gap-2 flex-wrap w-full sm:w-auto">
                <div className="flex items-center gap-2 px-2.5 bg-[#252a43] border border-[#454d70] rounded-[9px] flex-1 sm:flex-none">
                  <Search className="w-3.5 h-3.5 text-[#aeb6cf] shrink-0" aria-hidden="true" />
                  <input
                    type="search"
                    value={filter.query}
                    onChange={(e) => updateFilter({ query: e.target.value })}
                    placeholder="Search sessions..."
                    aria-label="Search sessions and topics"
                    className="bg-transparent border-0 text-[#f1f3ff] text-[0.8rem] min-h-[36px] w-full sm:w-[170px] outline-none"
                  />
                </div>
                <select
                  value={filter.subjectKey}
                  onChange={(e) => updateFilter({ subjectKey: e.target.value })}
                  aria-label="Filter by subject"
                  className="min-h-[36px] pl-2.5 pr-7 rounded-[9px] bg-[#252a43] border border-[#454d70] text-[#f1f3ff] text-[0.8rem] flex-1 sm:flex-none"
                >
                  <option value="">All Subjects</option>
                  {subjects.map((s) => (
                    <option key={subjectKey(s)} value={subjectKey(s)}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex gap-2 flex-wrap my-3" role="group" aria-label="Session type filter">
              {(
                [
                  ['all', 'All'],
                  ['timer', 'Timer Sprints'],
                  ['manual', 'Manual Logs'],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => updateFilter({ type: value })}
                  className={`rounded-full px-3 py-1 text-[0.73rem] font-semibold border cursor-pointer ${
                    filter.type === value
                      ? 'border-[#a57bff] bg-[#3b2c62] text-white'
                      : 'border-[#454d70] bg-[#1e233b] text-[#aeb6cf] hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="overflow-x-auto border border-[#39415f] rounded-[10px]">
              <table className="w-full border-collapse min-w-[560px] text-[0.82rem]">
                <thead>
                  <tr className="bg-[#252b43] text-[#b7bfd7] text-left">
                    <th className="py-2.5 px-3 font-semibold">Date</th>
                    <th className="py-2.5 px-3 font-semibold">Subject &amp; Topic</th>
                    <th className="py-2.5 px-3 font-semibold">Confidence</th>
                    <th className="py-2.5 px-3 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="text-center text-[#aeb6cf] py-8 px-4">
                        <p className="mb-3">
                          {records.length === 0
                            ? 'No sessions recorded yet.'
                            : 'No sessions match these filters.'}
                        </p>
                        {records.length === 0 && (
                          <button
                            type="button"
                            onClick={onLoadSampleData}
                            className="ss-btn ss-btn-ghost ss-btn-sm"
                          >
                            Load sample sessions
                          </button>
                        )}
                      </td>
                    </tr>
                  ) : (
                    pageRows.map((r) => {
                      const confPct = r.confidence * 20;
                      const confClass =
                        confPct < 50
                          ? 'bg-[#542d3d] text-[#ff9da9] border-[#9a5265]'
                          : confPct >= 80
                            ? 'bg-[#174b43] text-[#83e3bd] border-[#357e6e]'
                            : 'bg-[#3b315c] text-[#d7c5ff] border-[#725aa4]';
                      return (
                        <tr key={r.id} className="border-t border-[#343c59] hover:bg-[#252a41]/50">
                          <td className="py-3 px-3 whitespace-nowrap text-[#f1f2fc]">
                            {r.date === today
                              ? 'Today'
                              : parseYMD(r.date).toLocaleDateString(undefined, {
                                  day: 'numeric',
                                  month: 'short',
                                })}
                            <small className="block text-[#aeb6cf] text-[0.7rem]">
                              {new Date(r.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                            </small>
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex items-center gap-2.5">
                              <span className="w-8 h-8 rounded-[9px] bg-[#303653] grid place-items-center text-[1rem] shrink-0" aria-hidden="true">
                                {subjectIcon(r.subject)}
                              </span>
                              <div className="min-w-0">
                                <strong className="block text-[#f6f6ff] truncate max-w-[260px]">
                                  {r.subject}{r.topic ? ` · ${r.topic}` : ''}
                                </strong>
                                <small className="block text-[#aeb6cf] text-[0.72rem]">
                                  {r.mode === 'timer' ? 'Timer Sprint' : 'Manual Log'} · {formatDuration(r.minutes)}
                                </small>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <span className={`inline-block rounded-full px-2.5 py-0.5 text-[0.72rem] border whitespace-nowrap ${confClass}`}>
                              {confPct}% ({CONFIDENCE_LABELS[r.confidence] ?? '—'})
                            </span>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            {confirmDeleteId === r.id ? (
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteRecord(r.id);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="text-[#ff9da9] hover:text-white font-bold text-[0.76rem] bg-transparent border-0 cursor-pointer"
                                >
                                  Confirm
                                </button>
                                <span className="text-[#565d7f]">·</span>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="text-[#c8cce0] hover:text-white font-semibold text-[0.76rem] bg-transparent border-0 cursor-pointer"
                                >
                                  Keep
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => onEditRecord(r)}
                                  aria-label={`Edit ${r.subject} session`}
                                  className="text-[#e4d8ff] hover:text-white font-bold text-[0.76rem] bg-transparent border-0 cursor-pointer"
                                >
                                  Edit
                                </button>
                                <span className="text-[#565d7f]">·</span>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(r.id)}
                                  aria-label={`Delete ${r.subject} session`}
                                  className="text-[#ffadb8] hover:text-white font-semibold text-[0.76rem] bg-transparent border-0 cursor-pointer"
                                >
                                  Delete
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex justify-between items-center gap-2 flex-wrap mt-3 text-[#aeb6cf] text-[0.76rem]">
              <span>
                {filtered.length === 0
                  ? '0 sessions'
                  : `${(safePage - 1) * PAGE_SIZE + 1}–${Math.min(safePage * PAGE_SIZE, filtered.length)} of ${filtered.length}`}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="ss-btn ss-btn-ghost ss-btn-sm"
                >
                  ‹ Prev
                </button>
                <span className="text-white bg-[#47366e] border border-[#9470e9] rounded-[7px] px-2.5 py-1 text-[0.76rem] font-bold">
                  {safePage} / {pages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= pages}
                  onClick={() => setPage((p) => Math.min(pages, p + 1))}
                  className="ss-btn ss-btn-ghost ss-btn-sm"
                >
                  Next ›
                </button>
              </div>
            </div>
          </article>

          <aside className="grid gap-4">
            <article className="history-panel">
              <h3 className="text-[1rem] font-bold text-white mb-3">Milestones</h3>
              <div className="grid gap-2.5">
                {[
                  ['🔥', '7-Day Streak', stats.streak >= 7],
                  ['🥇', '100+ Hours', totalAllMinutes >= 6000],
                  ['⚡', '50 Sprints', timerCount >= 50],
                ].map(([ico, label, done]) => (
                  <div key={String(label)} className="flex items-center justify-between gap-2 text-[0.82rem] text-[#f2f3ff]">
                    <span className="flex items-center gap-2">
                      <span aria-hidden="true">{ico}</span>
                      <strong>{label}</strong>
                    </span>
                    <small className={done ? 'text-[#85d9b1]' : 'text-[#aeb6cf]'}>
                      {done ? 'Unlocked' : 'In progress'}
                    </small>
                  </div>
                ))}
              </div>
            </article>

            <article className="history-panel">
              <h3 className="text-[1rem] font-bold text-white mb-3">Weekly Breakdown</h3>
              <div className="grid gap-3">
                {weekBreakdown.length === 0 ? (
                  <p className="text-[#aeb6cf] text-[0.82rem]">No activity this week.</p>
                ) : (
                  weekBreakdown.slice(0, 6).map((s) => (
                    <div key={s.key} className="grid grid-cols-[minmax(0,1fr)_auto] gap-1 text-[0.78rem]">
                      <span className="text-[#f1f2ff] truncate">{s.name}</span>
                      <span className="text-[#c8cce0] tabular-nums">{formatDuration(s.weekMinutes)}</span>
                      <div className="col-span-2 h-2 rounded-full bg-[#343b59] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#795ef1] to-[#d17bdd]"
                          style={{ width: `${(s.weekMinutes / maxWeekMin) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))
                )}
              </div>
              {weekBreakdown.length > 0 && (
                <p className="mt-3 text-[#aeb6cf] text-[0.75rem]">
                  Top subject: <strong className="text-[#f3d29b]">{weekBreakdown[0].name}</strong>
                </p>
              )}
            </article>
          </aside>
        </div>
      </div>
    </section>
  );
}
