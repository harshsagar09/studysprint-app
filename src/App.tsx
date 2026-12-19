import { useCallback, useEffect, useMemo, useState } from 'react';
import { TopBar } from './components/TopBar';
import { DashboardView } from './components/DashboardView';
import { StudyLogView } from './components/StudyLogView';
import { TimerView } from './components/TimerView';
import { HistoryView } from './components/HistoryView';
import { ProfileDialog } from './components/ProfileDialog';
import { AIAssistantButton } from './components/AIAssistantButton';
import type {
  HistoryFilter,
  PendingTimerMeta,
  SessionMood,
  StudentProfile,
  StudyRecord,
  TabId,
} from './types/study';
import {
  loadGoal,
  loadProfile,
  loadRecords,
  saveGoal,
  saveProfile,
  saveRecords,
} from './utils/storage';
import {
  buildSmartAlerts,
  computeWeeklyStats,
  createSeedRecords,
  makeId,
  todayYMD,
} from './utils/studyStats';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [records, setRecords] = useState<StudyRecord[]>(() => loadRecords());
  const [goal, setGoal] = useState<number>(() => loadGoal());
  const [profile, setProfile] = useState<StudentProfile>(() => loadProfile());
  const [profileOpen, setProfileOpen] = useState(false);

  const [editingRecord, setEditingRecord] = useState<StudyRecord | null>(null);
  const [logPrefill, setLogPrefill] = useState<{
    subject?: string;
    minutes?: number;
    mode?: 'timer' | 'manual';
    note?: string;
  } | null>(null);

  const [pendingSprint, setPendingSprint] = useState<PendingTimerMeta | null>(null);
  const [timerPresetMinutes, setTimerPresetMinutes] = useState<number | null>(null);

  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>({
    subjectKey: '',
    from: '',
    to: '',
    query: '',
    type: 'all',
  });

  const stats = useMemo(() => computeWeeklyStats(records, goal), [records, goal]);
  const alerts = useMemo(() => buildSmartAlerts(stats, records.length), [stats, records.length]);

  useEffect(() => {
    saveRecords(records);
  }, [records]);

  useEffect(() => {
    saveGoal(goal);
  }, [goal]);

  useEffect(() => {
    saveProfile(profile);
  }, [profile]);

  const handleSaveRecord = useCallback(
    (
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
    ) => {
      if (editingId) {
        setRecords((prev) =>
          prev.map((r) => (r.id === editingId ? { ...r, ...data } : r)),
        );
        setEditingRecord(null);
      } else {
        setRecords((prev) => [
          {
            id: makeId(),
            at: Date.now(),
            ...data,
          },
          ...prev,
        ]);
      }
    },
    [],
  );

  const handleDeleteRecord = useCallback((id: string) => {
    setRecords((prev) => prev.filter((r) => r.id !== id));
    setEditingRecord((cur) => (cur?.id === id ? null : cur));
  }, []);

  const handleEditRecord = useCallback((record: StudyRecord) => {
    setEditingRecord(record);
    setActiveTab('log');
  }, []);

  const handleStartSprintFromDashboard = useCallback(() => {
    setEditingRecord(null);
    setLogPrefill({ note: 'Enter details and start your sprint.' });
    setActiveTab('log');
  }, []);

  const handleStartWeakSprint = useCallback((subject: string) => {
    setEditingRecord(null);
    setLogPrefill({
      subject,
      minutes: 25,
      note: `25m revision ready for ${subject}.`,
    });
    setActiveTab('log');
  }, []);

  const handleStartTimerSprint = useCallback((meta: PendingTimerMeta) => {
    setPendingSprint(meta);
    setActiveTab('timer');
  }, []);

  const handleTimerCompleted = useCallback(
    (elapsedMinutes: number, meta: PendingTimerMeta | null) => {
      if (meta) {
        setRecords((prev) => [
          {
            id: makeId(),
            at: Date.now(),
            date: meta.date || todayYMD(),
            subject: meta.subject,
            topic: meta.topic,
            minutes: elapsedMinutes,
            confidence: meta.confidence,
            mood: meta.mood,
            mode: 'timer',
          },
          ...prev,
        ]);
        return;
      }
      setEditingRecord(null);
      setLogPrefill({
        minutes: elapsedMinutes,
        mode: 'timer',
        note: `${elapsedMinutes}m sprint finished. Review and save.`,
      });
      setActiveTab('log');
    },
    [],
  );

  const handleTopSearch = useCallback((query: string) => {
    setHistoryFilter((prev) => ({ ...prev, query }));
    setActiveTab('history');
  }, []);

  const handleLoadSampleData = useCallback(() => {
    setRecords(createSeedRecords());
  }, []);

  const handleSelectTab = useCallback((tab: TabId) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const clearLogPrefill = useCallback(() => setLogPrefill(null), []);
  const clearPendingSprint = useCallback(() => setPendingSprint(null), []);
  const clearPresetMinutes = useCallback(() => setTimerPresetMinutes(null), []);

  return (
    <>
      <TopBar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        streak={stats.streak}
        profile={profile}
        onOpenProfile={() => setProfileOpen(true)}
        onSearch={handleTopSearch}
      />
      <div className="ss-wrap">
        <main>
        {activeTab === 'dashboard' && (
          <DashboardView
            profile={profile}
            records={records}
            goal={goal}
            stats={stats}
            onSaveGoal={setGoal}
            onStartSprint={handleStartSprintFromDashboard}
            onStartWeakSprint={handleStartWeakSprint}
          />
        )}

        {activeTab === 'timer' && (
          <TimerView
            goal={goal}
            stats={stats}
            records={records}
            pendingSprint={pendingSprint}
            presetMinutes={timerPresetMinutes}
            onClearPendingSprint={clearPendingSprint}
            onClearPresetMinutes={clearPresetMinutes}
            onTimerCompleted={handleTimerCompleted}
          />
        )}

        {activeTab === 'log' && (
          <StudyLogView
            records={records}
            goal={goal}
            stats={stats}
            alerts={alerts}
            editingRecord={editingRecord}
            prefill={logPrefill}
            onClearPrefill={clearLogPrefill}
            onCancelEdit={() => setEditingRecord(null)}
            onSaveRecord={handleSaveRecord}
            onStartTimerSprint={handleStartTimerSprint}
            onOpenTimer={(mins) => {
              setTimerPresetMinutes(mins);
              setActiveTab('timer');
            }}
          />
        )}

        {activeTab === 'history' && (
          <HistoryView
            records={records}
            goal={goal}
            stats={stats}
            filter={historyFilter}
            onChangeFilter={setHistoryFilter}
            onEditRecord={handleEditRecord}
            onDeleteRecord={handleDeleteRecord}
            onLoadSampleData={handleLoadSampleData}
          />
        )}
        </main>
      </div>

      <ProfileDialog
        open={profileOpen}
        profile={profile}
        onClose={() => setProfileOpen(false)}
        onSave={setProfile}
      />

      <AIAssistantButton records={records} goal={goal} />
    </>
  );
}
