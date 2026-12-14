import React from 'react';
import './AdminSidebar.css';
import {
  Home,
  Users,
  Mail,
  ThumbsUp,
  Palette,
  Bot,
  HelpCircle,
  LogOut
} from '../ui/icons';

export type AdminTab =
  | 'overview'
  | 'users'
  | 'contact'
  | 'testimonials'
  | 'content'
  | 'agent';

interface AdminSidebarProps {
  currentTab: AdminTab;
  onSelectTab: (tab: AdminTab) => void;
  isCollapsed: boolean;
  onToggleCollapse?: () => void;
  unreadContactCount: number;
  pendingTestimonialsCount: number;
  agentBriefingCount?: number;
  isTourOpen?: boolean;
  onStartTour?: () => void;
  onBackToWebsite?: () => void;
  onLogout: () => void;
}

export const AdminSidebar: React.FC<AdminSidebarProps> = ({
  currentTab,
  onSelectTab,
  isCollapsed,
  unreadContactCount,
  pendingTestimonialsCount,
  agentBriefingCount = 0,
  isTourOpen = false,
  onStartTour,
  onLogout,
}) => {
  const navItems = [
    {
      id: 'overview' as AdminTab,
      label: 'Dashboard',
      icon: Home,
      badge: null,
    },
    {
      id: 'users' as AdminTab,
      label: 'Users',
      icon: Users,
      badge: null,
    },
    {
      id: 'contact' as AdminTab,
      label: 'Inquiries',
      icon: Mail,
      badge: unreadContactCount > 0 ? unreadContactCount : null,
      badgeType: 'amber',
    },
    {
      id: 'testimonials' as AdminTab,
      label: 'Reviews',
      icon: ThumbsUp,
      badge: pendingTestimonialsCount > 0 ? pendingTestimonialsCount : null,
      badgeType: 'purple',
    },
    {
      id: 'content' as AdminTab,
      label: 'Content',
      icon: Palette,
      badge: null,
    },
    {
      id: 'agent' as AdminTab,
      label: 'Agent',
      icon: Bot,
      badge: agentBriefingCount > 0 ? agentBriefingCount : null,
      badgeType: 'purple',
    },
  ];

  return (
    <aside
      className={`admin-sidebar ${isCollapsed ? 'collapsed' : 'expanded'}`}
      aria-label="Admin Navigation"
    >
      {/* ─── Main Navigation Menu ─── */}
      <nav className="sidebar-nav">
        <ul className="sidebar-nav-list">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;

            return (
              <li key={item.id} className="sidebar-nav-item">
                <button
                  type="button"
                  className={`sidebar-nav-link cursor-target ${isActive ? 'active' : ''}`}
                  onClick={() => onSelectTab(item.id)}
                  title={isCollapsed ? item.label : undefined}
                  data-cursor-label={item.label}
                >
                  {/* Purple active pill shape extends from the left edge */}
                  <div className="sidebar-link-content">
                    <span className="sidebar-link-icon">
                      <Icon size={20} />
                    </span>

                    <span className="sidebar-link-label">{item.label}</span>
                  </div>

                  {/* Notification badge */}
                  {item.badge !== null && (
                    <span
                      className={`sidebar-link-badge badge-${item.badgeType || 'purple'}`}
                      title={`${item.badge} pending items`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* ─── Bottom Actions (Help & Session) ─── */}
      <div className="sidebar-footer">
        <ul className="sidebar-footer-list">
          <li className="sidebar-footer-item">
            <button
              type="button"
              className={`sidebar-footer-link cursor-target${isTourOpen ? ' active' : ''}`}
              onClick={() => onStartTour?.()}
              title={isCollapsed ? 'Interactive Admin Guide' : undefined}
              data-cursor-label="Help"
            >
              <HelpCircle size={19} />
              <span>Help</span>
            </button>
          </li>

          <li className="sidebar-footer-item">
            <button
              type="button"
              className="sidebar-footer-link logout-link cursor-target"
              onClick={onLogout}
              title={isCollapsed ? 'Sign Out of Admin Console' : undefined}
              data-cursor-label="Sign Out"
            >
              <LogOut size={19} />
              <span>Sign Out</span>
            </button>
          </li>
        </ul>
      </div>
    </aside>
  );
};

export default AdminSidebar;
