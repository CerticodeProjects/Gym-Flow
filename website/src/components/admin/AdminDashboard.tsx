import React, { useState, useEffect } from 'react';
import { adminStorage } from '../../services/adminStorage';
import { AdminSidebar, type AdminTab } from './AdminSidebar';
import { OverviewView } from './views/OverviewView';
import { UsersView } from './views/UsersView';
import { ContactView } from './views/ContactView';
import { TestimonialsView } from './views/TestimonialsView';
import { ContentStudioView } from './views/ContentStudioView';
import { AgentView } from './views/AgentView';
import { AdminHelpTour } from './AdminHelpTour';
import ConfirmModal from './common/ConfirmModal';
import gymflowWordmark from '../../assets/gymflow-wordmark-tight.png';
import './AdminDashboard.css';
import {
  PanelLeft,
  CheckCircle2,
  Sparkles
} from '../ui/icons';

interface AdminDashboardProps {
  onBackToWebsite: () => void;
  onLogout: () => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  onBackToWebsite,
  onLogout,
}) => {
  const [currentTab, setCurrentTab] = useState<AdminTab>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get('tab') as AdminTab;
      if (tabParam && ['overview', 'users', 'contact', 'testimonials', 'content', 'agent'].includes(tabParam)) {
        return tabParam;
      }
    }
    return 'overview';
  });

  const handleTabSelect = (tab: AdminTab) => {
    setCurrentTab(tab);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', tab);
      window.history.replaceState(null, '', url.toString());
    }
  };

  const [isCollapsed, setIsCollapsed] = useState(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return params.get('collapsed') === 'true';
    }
    return false;
  });
  const [unreadContactCount, setUnreadContactCount] = useState(() =>
    adminStorage.getUnreadContactCount()
  );
  const [pendingTestimonialsCount, setPendingTestimonialsCount] = useState(() =>
    adminStorage.getPendingTestimonialsCount()
  );
  const [agentBriefingDelta, setAgentBriefingDelta] = useState(() =>
    adminStorage.getDeltaReport().totalNewCount
  );

  // Global Apple-style Floating Toast, Help Tour & Sign Out Confirmation
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [isHelpTourOpen, setIsHelpTourOpen] = useState(false);
  const [isLogoutConfirmOpen, setIsLogoutConfirmOpen] = useState(false);

  useEffect(() => {
    let active = true;
    void adminStorage.verifySession().then((valid) => {
      if (active && !valid) {
        onLogout();
      }
    });
    void adminStorage.syncUsersFromBackend();
    void adminStorage.syncTestimonialsFromBackend();
    void adminStorage.syncContactMessagesFromBackend();
    void adminStorage.syncChatbotLogsFromBackend();

    const handleStorageUpdate = () => {
      setUnreadContactCount(adminStorage.getUnreadContactCount());
      setPendingTestimonialsCount(adminStorage.getPendingTestimonialsCount());
      setAgentBriefingDelta(adminStorage.getDeltaReport().totalNewCount);
    };
    const handleToastEvent = (e: any) => {
      const msg = e.detail;
      if (msg) {
        setToastMsg(msg);
        setTimeout(() => setToastMsg(null), 3200);
      }
    };

    window.addEventListener('gymflow:admin-storage-updated', handleStorageUpdate);
    window.addEventListener('gymflow:admin-toast', handleToastEvent);

    return () => {
      active = false;
      window.removeEventListener('gymflow:admin-storage-updated', handleStorageUpdate);
      window.removeEventListener('gymflow:admin-toast', handleToastEvent);
    };
  }, []);

  // Keyboard navigation & shortcuts (1-7 for tabs)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsLogoutConfirmOpen(false);
        return;
      }
      // Quick jump 1-6 when not actively typing in an input
      if (document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        if (e.key === '1') handleTabSelect('overview');
        else if (e.key === '2') handleTabSelect('users');
        else if (e.key === '3') handleTabSelect('contact');
        else if (e.key === '4') handleTabSelect('testimonials');
        else if (e.key === '5') handleTabSelect('content');
        else if (e.key === '6') handleTabSelect('agent');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  return (
    <div className="admin-dashboard-layout">
      {/* ─── Apple-style Floating Toast Pill ─── */}
      {toastMsg && (
        <div className="admin-floating-toast-pill" role="status" aria-live="polite">
          <CheckCircle2 size={16} className="toast-icon text-emerald-400" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* ─── Global Full-Width Top Header (Matches ArtNest Shell) ─── */}
      <header className="admin-global-header">
        <div className="global-header-left">
          <button
            type="button"
            className="header-toggle-btn cursor-target"
            onClick={() => setIsCollapsed(!isCollapsed)}
            title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
            aria-label="Toggle Sidebar"
            data-cursor-label={isCollapsed ? 'Expand' : 'Collapse'}
          >
            <PanelLeft size={19} />
          </button>

          <div
            className="header-logo-container cursor-target"
            onClick={onBackToWebsite}
            title="Return to Public Website"
            data-cursor-label="Website"
          >
            <img
              src={gymflowWordmark}
              alt="GymFlow"
              className="header-wordmark-logo"
            />
          </div>
        </div>

        {/* Top Header Right Controls */}
        <div className="global-header-right">
          {/* Quick Agent Executive Briefing Indicator */}
          {currentTab !== 'agent' && (
            <button
              type="button"
              className={`header-briefing-pill cursor-target${agentBriefingDelta > 0 ? ' has-updates' : ''}`}
              onClick={() => handleTabSelect('agent')}
              title="Open Gemini Admin Report Manager"
              data-cursor-label="Briefing"
            >
              <Sparkles size={14} className="briefing-pill-icon" />
              <span>
                {agentBriefingDelta > 0
                  ? `Briefing • ${agentBriefingDelta} new`
                  : 'Agent Briefing'}
              </span>
            </button>
          )}
        </div>
      </header>

      {/* ─── Dashboard Body: Sidebar Rail + Rounded Recessed Stage ─── */}
      <div className="admin-dashboard-body">
        <AdminSidebar
          currentTab={currentTab}
          onSelectTab={handleTabSelect}
          isCollapsed={isCollapsed}
          unreadContactCount={unreadContactCount}
          pendingTestimonialsCount={pendingTestimonialsCount}
          agentBriefingCount={agentBriefingDelta}
          isTourOpen={isHelpTourOpen}
          onStartTour={() => setIsHelpTourOpen(true)}
          onBackToWebsite={onBackToWebsite}
          onLogout={() => setIsLogoutConfirmOpen(true)}
        />

        <main className="admin-main-stage">
          {/* Stage Top Bar with Breadcrumbs & Shortcuts Hint */}
          <div className="stage-top-bar">
            <div className="tab-breadcrumb">
              <span
                className="breadcrumb-root clickable-breadcrumb"
                onClick={() => handleTabSelect('overview')}
                title="Go to Command Center Overview"
              >
                GymFlow Admin
              </span>
              <span className="breadcrumb-sep">/</span>
              <span className="breadcrumb-current">
                {currentTab === 'overview'
                  ? 'Dashboard'
                  : currentTab === 'contact'
                  ? 'Inquiries'
                  : currentTab === 'testimonials'
                  ? 'Reviews'
                  : currentTab === 'content'
                  ? 'Content Studio'
                  : currentTab === 'agent'
                  ? 'Agent'
                  : currentTab.charAt(0).toUpperCase() + currentTab.slice(1)}
              </span>
            </div>
          </div>

          {/* Dynamic View Tab Body with Smooth Stage Fade Animation */}
          <div
            className={`admin-content-viewport${
              currentTab === 'agent'
                ? ' is-agent-tab'
                : currentTab === 'content'
                ? ' is-content-tab'
                : ''
            }`}
            key={currentTab}
          >
            {currentTab === 'overview' && (
              <OverviewView
                onNavigateTab={(tab) => handleTabSelect(tab)}
                onOpenLiveSite={onBackToWebsite}
              />
            )}
            {currentTab === 'users' && <UsersView />}
            {currentTab === 'contact' && <ContactView />}
            {currentTab === 'testimonials' && <TestimonialsView />}
            {currentTab === 'content' && <ContentStudioView />}
            {currentTab === 'agent' && <AgentView onNavigateTab={handleTabSelect} />}
          </div>
        </main>
      </div>

      {/* Tab-by-tab Spotlight Interactive Help Tutorial */}
      <AdminHelpTour
        isOpen={isHelpTourOpen}
        currentTab={currentTab}
        onSelectTab={handleTabSelect}
        onClose={() => setIsHelpTourOpen(false)}
      />

      {/* Sign Out Confirmation Modal */}
      <ConfirmModal
        isOpen={isLogoutConfirmOpen}
        title="Sign Out of Admin Console?"
        confirmLabel="Sign Out"
        tone="danger"
        onCancel={() => setIsLogoutConfirmOpen(false)}
        onConfirm={() => {
          setIsLogoutConfirmOpen(false);
          onLogout();
        }}
      />
    </div>
  );
};

export default AdminDashboard;
