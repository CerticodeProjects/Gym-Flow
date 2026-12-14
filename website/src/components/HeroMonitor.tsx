import React, { useState } from 'react';
import './HeroMonitor.css';
import {
  Inbox,
  ClipboardList,
  Folder,
  TrendingUp,
  Search,
  SlidersHorizontal,
  Sun,
  Circle,
  CircleDashed,
  CheckCircle2,
  Sparkles,
  Dumbbell,
  Flame,
  MessageSquare
} from './ui/icons';

export interface HeroMonitorProps {
  surfaceRef?: React.Ref<HTMLDivElement>;
}

type TrackerTab = 'inbox' | 'routines' | 'programs' | 'analytics';
type TaskState = 'priority' | 'todo' | 'in_progress' | 'done';

interface RoutineItem {
  id: string;
  title: string;
  code: string;
  badge: string;
  badgeVariant: 'ai' | 'gf' | 'aq' | 'pro' | 'bot';
  state: TaskState;
}

const INITIAL_ROUTINES: RoutineItem[] = [
  {
    id: '1',
    title: 'Hypertrophy Push Protocol (Chest & Del...',
    code: 'PUSH-142',
    badge: 'AI',
    badgeVariant: 'ai',
    state: 'priority'
  },
  {
    id: '2',
    title: 'Sync 3,450 kcal daily nutrition & macros',
    code: 'NUTRI-139',
    badge: 'GF',
    badgeVariant: 'gf',
    state: 'todo'
  },
  {
    id: '3',
    title: 'Log 2,450 ml daily water hydration target',
    code: 'H20-131',
    badge: 'AQ',
    badgeVariant: 'aq',
    state: 'in_progress'
  },
  {
    id: '4',
    title: 'Morning mobility & 1RM Brzycki benchmark',
    code: '1RM-127',
    badge: 'PRO',
    badgeVariant: 'pro',
    state: 'done'
  },
  {
    id: '5',
    title: 'AI Voice Coach weekly volume analysis',
    code: 'VOICE-122',
    badge: 'BOT',
    badgeVariant: 'bot',
    state: 'todo'
  }
];

export const HeroMonitor: React.FC<HeroMonitorProps> = ({ surfaceRef }) => {
  const [activeTab, setActiveTab] = useState<TrackerTab>('routines');
  const [routines, setRoutines] = useState<RoutineItem[]>(INITIAL_ROUTINES);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');

  const toggleRoutineState = (id: string) => {
    setRoutines((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const order: TaskState[] = ['todo', 'in_progress', 'done', 'priority'];
        const next = order[(order.indexOf(item.state) + 1) % order.length];
        return { ...item, state: next };
      })
    );
  };

  const renderStatusIcon = (state: TaskState) => {
    switch (state) {
      case 'priority':
        return <Sun size={15} className="tracker-status-icon is-priority" />;
      case 'in_progress':
        return <CircleDashed size={15} className="tracker-status-icon is-progress" />;
      case 'done':
        return <CheckCircle2 size={15} className="tracker-status-icon is-done" />;
      default:
        return <Circle size={15} className="tracker-status-icon is-todo" />;
    }
  };

  const filteredRoutines = query.trim()
    ? routines.filter(
        (r) =>
          r.title.toLowerCase().includes(query.toLowerCase()) ||
          r.code.toLowerCase().includes(query.toLowerCase())
      )
    : routines;

  return (
    <div className="hero-monitor-wrapper">
      {/* Top & Side Ambient Laser Aura */}
      <div className="hero-monitor-top-glow" />
      <div className="hero-monitor-glow" />

      {/* Studio Monitor Chassis */}
      <div ref={surfaceRef} className="hero-monitor-body floating-clean-frame">
        <div className="hero-monitor-camera-dot" />

        {/* Screen Canvas */}
        <div className="hero-monitor-screen">
          <div className="tracker-window">
            {/* macOS Style Title Bar */}
            <div className="tracker-titlebar">
              <div className="tracker-traffic-lights" aria-hidden="true">
                <span className="traffic-dot red" />
                <span className="traffic-dot yellow" />
                <span className="traffic-dot green" />
              </div>
              <span className="tracker-window-title">Tracker</span>
              <div className="tracker-titlebar-spacer" />
            </div>

            {/* Split Workspace Body */}
            <div className="tracker-body">
              {/* Left Sidebar */}
              <aside className="tracker-sidebar" aria-label="Tracker navigation">
                <button
                  type="button"
                  className={`tracker-nav-item ${activeTab === 'inbox' ? 'active' : ''}`}
                  onClick={() => setActiveTab('inbox')}
                >
                  <Inbox size={15} className="tracker-nav-icon" />
                  <span>Inbox</span>
                </button>

                <button
                  type="button"
                  className={`tracker-nav-item ${activeTab === 'routines' ? 'active' : ''}`}
                  onClick={() => setActiveTab('routines')}
                >
                  <ClipboardList size={15} className="tracker-nav-icon" />
                  <span>My routines</span>
                </button>

                <button
                  type="button"
                  className={`tracker-nav-item ${activeTab === 'programs' ? 'active' : ''}`}
                  onClick={() => setActiveTab('programs')}
                >
                  <Folder size={15} className="tracker-nav-icon" />
                  <span>Programs</span>
                </button>

                <button
                  type="button"
                  className={`tracker-nav-item ${activeTab === 'analytics' ? 'active' : ''}`}
                  onClick={() => setActiveTab('analytics')}
                >
                  <TrendingUp size={15} className="tracker-nav-icon analytics-accent" />
                  <span>Analytics</span>
                </button>
              </aside>

              {/* Main Right Pane */}
              <div className="tracker-main">
                {activeTab === 'routines' && (
                  <>
                    <div className="tracker-main-header">
                      <div className="tracker-heading-group">
                        <h3 className="tracker-heading">My routines</h3>
                        <span className="tracker-count">{filteredRoutines.length}</span>
                      </div>

                      <div className="tracker-header-actions">
                        {searchOpen && (
                          <input
                            type="text"
                            className="tracker-inline-search"
                            placeholder="Filter..."
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            autoFocus
                          />
                        )}
                        <button
                          type="button"
                          className="tracker-icon-btn"
                          onClick={() => setSearchOpen(!searchOpen)}
                          aria-label="Search routines"
                        >
                          <Search size={14} />
                        </button>
                        <button
                          type="button"
                          className="tracker-icon-btn"
                          onClick={() => setRoutines(INITIAL_ROUTINES)}
                          aria-label="Reset routines filter"
                          title="Reset routines"
                        >
                          <SlidersHorizontal size={14} />
                        </button>
                      </div>
                    </div>

                    <div className="tracker-list">
                      {filteredRoutines.map((item) => (
                        <div
                          key={item.id}
                          className="tracker-row"
                          onClick={() => toggleRoutineState(item.id)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              toggleRoutineState(item.id);
                            }
                          }}
                        >
                          <div className="tracker-row-left">
                            {renderStatusIcon(item.state)}
                            <span className="tracker-row-title">{item.title}</span>
                          </div>
                          <div className="tracker-row-right">
                            <span className="tracker-row-code">{item.code}</span>
                            <span className={`tracker-row-badge badge-${item.badgeVariant}`}>
                              {item.badge}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}

                {activeTab === 'inbox' && (
                  <>
                    <div className="tracker-main-header">
                      <div className="tracker-heading-group">
                        <h3 className="tracker-heading">Inbox</h3>
                        <span className="tracker-count">3</span>
                      </div>
                    </div>
                    <div className="tracker-list">
                      <div className="tracker-row">
                        <div className="tracker-row-left">
                          <Sparkles size={15} className="tracker-status-icon is-priority" />
                          <span className="tracker-row-title">AI Coach: New Push PR detected (+5 kg)</span>
                        </div>
                        <div className="tracker-row-right">
                          <span className="tracker-row-code">NOW</span>
                          <span className="tracker-row-badge badge-ai">AI</span>
                        </div>
                      </div>
                      <div className="tracker-row">
                        <div className="tracker-row-left">
                          <MessageSquare size={15} className="tracker-status-icon is-progress" />
                          <span className="tracker-row-title">Voice set logged: Incline DB 36kg × 10</span>
                        </div>
                        <div className="tracker-row-right">
                          <span className="tracker-row-code">2M</span>
                          <span className="tracker-row-badge badge-bot">BOT</span>
                        </div>
                      </div>
                      <div className="tracker-row">
                        <div className="tracker-row-left">
                          <CheckCircle2 size={15} className="tracker-status-icon is-done" />
                          <span className="tracker-row-title">Offline local SQLite workout queue synced</span>
                        </div>
                        <div className="tracker-row-right">
                          <span className="tracker-row-code">14M</span>
                          <span className="tracker-row-badge badge-gf">GF</span>
                        </div>
                      </div>
                    </div>
                  </>
                )}

                {activeTab === 'programs' && (
                  <>
                    <div className="tracker-main-header">
                      <div className="tracker-heading-group">
                        <h3 className="tracker-heading">Programs</h3>
                        <span className="tracker-count">3</span>
                      </div>
                    </div>
                    <div className="tracker-list">
                      <div className="tracker-row">
                        <div className="tracker-row-left">
                          <Dumbbell size={15} className="tracker-status-icon is-priority" />
                          <span className="tracker-row-title">4-Day Upper/Lower Hypertrophy Split</span>
                        </div>
                        <div className="tracker-row-right">
                          <span className="tracker-row-code">WK-06</span>
                          <span className="tracker-row-badge badge-pro">PRO</span>
                        </div>
                      </div>
                      <div className="tracker-row">
                        <div className="tracker-row-left">
                          <Flame size={15} className="tracker-status-icon is-done" />
                          <span className="tracker-row-title">Brzycki 1RM Powerbuilding Peaking</span>
                        </div>
                        <div className="tracker-row-right">
                          <span className="tracker-row-code">1RM-92</span>
                          <span className="tracker-row-badge badge-ai">AI</span>
                        </div>
                      </div>
                      <div className="tracker-row">
                        <div className="tracker-row-left">
                          <CircleDashed size={15} className="tracker-status-icon is-progress" />
                          <span className="tracker-row-title">High-SFR Posterior Chain Specialization</span>
                        </div>
                        <div className="tracker-row-right">
                          <span className="tracker-row-code">SFR-18</span>
                          <span className="tracker-row-badge badge-gf">GF</span>
                        </div>
                      </div>
                    </div>
                  </>
                )}

                {activeTab === 'analytics' && (
                  <>
                    <div className="tracker-main-header">
                      <div className="tracker-heading-group">
                        <h3 className="tracker-heading">Analytics</h3>
                        <span className="tracker-count">Live</span>
                      </div>
                    </div>
                    <div className="tracker-list">
                      <div className="tracker-row">
                        <div className="tracker-row-left">
                          <TrendingUp size={15} className="tracker-status-icon is-done" />
                          <span className="tracker-row-title">Bench Press 1RM Est: 140 kg (+5 kg)</span>
                        </div>
                        <div className="tracker-row-right">
                          <span className="tracker-row-code">+3.7%</span>
                          <span className="tracker-row-badge badge-pro">1RM</span>
                        </div>
                      </div>
                      <div className="tracker-row">
                        <div className="tracker-row-left">
                          <Flame size={15} className="tracker-status-icon is-priority" />
                          <span className="tracker-row-title">Weekly Push/Pull Volume: 18,450 kg</span>
                        </div>
                        <div className="tracker-row-right">
                          <span className="tracker-row-code">VOL</span>
                          <span className="tracker-row-badge badge-gf">GF</span>
                        </div>
                      </div>
                      <div className="tracker-row">
                        <div className="tracker-row-left">
                          <CheckCircle2 size={15} className="tracker-status-icon is-done" />
                          <span className="tracker-row-title">Protein Adherence: 185g / 185g daily</span>
                        </div>
                        <div className="tracker-row-right">
                          <span className="tracker-row-code">100%</span>
                          <span className="tracker-row-badge badge-aq">MAC</span>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default HeroMonitor;
