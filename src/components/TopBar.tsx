import { useState, type FormEvent, type KeyboardEvent } from 'react';
import { BookOpenCheck, Clock, Flame, History, LayoutGrid, Search } from 'lucide-react';
import type { StudentProfile, TabId } from '../types/study';

interface TopBarProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  streak: number;
  profile: StudentProfile;
  onOpenProfile: () => void;
  onSearch: (query: string) => void;
}

const TABS: { id: TabId; label: string; icon: typeof LayoutGrid }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
  { id: 'timer', label: 'Timer', icon: Clock },
  { id: 'log', label: 'Study Log', icon: BookOpenCheck },
  { id: 'history', label: 'History', icon: History },
];

export function TopBar({
  activeTab,
  onSelectTab,
  streak,
  profile,
  onOpenProfile,
  onSearch,
}: TopBarProps) {
  const [searchValue, setSearchValue] = useState('');
  const initial = (profile.name.match(/[A-Za-z0-9]/)?.[0] ?? 'S').toUpperCase();

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    onSearch(searchValue.trim());
  }

  function handleTabKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      onSelectTab(TABS[(index + 1) % TABS.length].id);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onSelectTab(TABS[(index - 1 + TABS.length) % TABS.length].id);
    }
  }

  return (
    <header className="app-topbar">
      <div className="app-topbar-inner">
        <button
          type="button"
          onClick={() => onSelectTab('dashboard')}
          className="flex items-center gap-2 text-[#f8f7ff] font-extrabold text-[1.06rem] whitespace-nowrap cursor-pointer bg-transparent border-0 p-0 shrink-0"
          aria-label="StudySprint home"
        >
          <span className="brand-mark" aria-hidden="true">◈</span>
          <span className="brand-name">StudySprint</span>
        </button>

        <form className="top-search" onSubmit={handleSearchSubmit} role="search">
          <Search className="w-4 h-4 shrink-0 text-[#aeb4ca]" aria-hidden="true" />
          <input
            type="search"
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            placeholder="Search subjects, topics..."
            aria-label="Search study sessions"
          />
        </form>

        <nav className="ss-tabs" role="tablist" aria-label="Main navigation">
          {TABS.map(({ id, label, icon: Icon }, i) => {
            const selected = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                id={`tab-${id}`}
                aria-selected={selected}
                aria-controls={`panel-${id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => onSelectTab(id)}
                onKeyDown={(e) => handleTabKeyDown(e, i)}
                className="ss-tab"
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <span className="streak-badge" aria-label={`${streak}-day study streak`}>
          <Flame className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <strong>{streak}-Day Streak</strong>
        </span>

        <button
          type="button"
          onClick={onOpenProfile}
          className="profile-btn"
          aria-label="Open student profile"
        >
          <span className="profile-avatar" aria-hidden="true">{initial}</span>
          <span className="profile-meta-text min-w-0">
            <strong className="block text-[0.83rem] leading-tight truncate max-w-[125px]">
              {profile.name}
            </strong>
            <small className="block text-[0.71rem] text-[#aeb3c9] leading-tight truncate max-w-[125px]">
              {profile.studentClass}
            </small>
          </span>
        </button>
      </div>
    </header>
  );
}
