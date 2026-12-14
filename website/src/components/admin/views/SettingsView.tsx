import React, { useState } from 'react';
import SquishSwitch from '../common/SquishSwitch';
import { adminStorage } from '../../../services/adminStorage';
import {
  Shield,
  Globe,
  Check
} from '../../ui/icons';

export const SettingsView: React.FC = () => {
  const sessionUser = adminStorage.getAuthSession().user;
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [autoApprove, setAutoApprove] = useState(false);
  const [telemetrySync, setTelemetrySync] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('gymflow:admin-toast', { detail: msg }));
    }
    setTimeout(() => setToast(null), 3000);
  };

  return (
    <div className="admin-view-container">
      <div className="view-header-row">
        <div>
          <h1 className="view-title">System Settings & Configuration</h1>
          <p className="view-subtitle">
            Manage terminal security policies, AI engine thresholds, and database synchronization
          </p>
        </div>
      </div>

      {toast && (
        <div className="admin-toast-banner">
          <Check size={16} />
          <span>{toast}</span>
        </div>
      )}

      <div className="settings-cards-stack">
        {/* Admin Account Information */}
        <div className="settings-section-card">
          <div className="settings-card-header">
            <Shield size={20} className="text-purple-400" />
            <div>
              <h3>Super Administrator Session</h3>
              <p>Active authenticated cryptographic session token</p>
            </div>
          </div>

          <div className="admin-profile-box">
            <div className="admin-avatar-lg">{sessionUser?.avatar || 'AD'}</div>
            <div className="admin-profile-info">
              <h4>{sessionUser?.name || 'GymFlow Admin'}</h4>
              <p>{sessionUser?.email || 'Authenticated Admin'}</p>
              <span className="admin-role-subtitle">{sessionUser?.role || 'Super Administrator'}</span>
            </div>
          </div>
        </div>

        {/* Workflow & Moderation Policies */}
        <div className="settings-section-card">
          <div className="settings-card-header">
            <Globe size={20} className="text-emerald-400" />
            <div>
              <h3>Moderation & Ingestion Policies</h3>
              <p>Control website public interaction queues</p>
            </div>
          </div>

          <div className="settings-toggles-list">
            <div className="toggle-row">
              <div>
                <span className="toggle-label">Approval-Based Testimonial Workflow</span>
                <p className="toggle-desc">
                  Require administrator review before user-submitted reviews appear live on the public
                  website marquee. (Enabled by default).
                </p>
              </div>
              <SquishSwitch
                checked={!autoApprove}
                onChange={(nextOn) => {
                  setAutoApprove(!nextOn);
                  showToast(
                    nextOn
                      ? 'Strict approval workflow active'
                      : 'Auto-approval warning: unverified reviews will publish directly'
                  );
                }}
                trackColor="#27272a"
                trackOnColor="#f5f5f5"
                thumbColor="#4e4e51"
                thumbOnColor="#27272a"
                width={48}
                height={26}
                radius={13}
                ariaLabel="Approval-Based Testimonial Workflow"
              />
            </div>

            <div className="toggle-row">
              <div>
                <span className="toggle-label">Website Contact Inbound Notifications</span>
                <p className="toggle-desc">
                  Push instant alerts and sound cues when a prospective gym member or athlete submits
                  the contact form.
                </p>
              </div>
              <SquishSwitch
                checked={telemetrySync}
                onChange={(nextOn) => {
                  setTelemetrySync(nextOn);
                  showToast(
                    nextOn
                      ? 'Inbound contact notifications active'
                      : 'Inbound notifications muted'
                  );
                }}
                trackColor="#27272a"
                trackOnColor="#f5f5f5"
                thumbColor="#4e4e51"
                thumbOnColor="#27272a"
                width={48}
                height={26}
                radius={13}
                ariaLabel="Website Contact Inbound Notifications"
              />
            </div>

            <div className="toggle-row">
              <div>
                <span className="toggle-label">Maintenance Mode</span>
                <p className="toggle-desc">
                  Temporarily display a maintenance banner on the public site during database upgrades.
                </p>
              </div>
              <SquishSwitch
                checked={maintenanceMode}
                onChange={(nextOn) => {
                  setMaintenanceMode(nextOn);
                  showToast(
                    nextOn
                      ? 'Maintenance mode enabled'
                      : 'Maintenance mode disabled'
                  );
                }}
                trackColor="#27272a"
                trackOnColor="#f5f5f5"
                thumbColor="#4e4e51"
                thumbOnColor="#27272a"
                width={48}
                height={26}
                radius={13}
                ariaLabel="Maintenance Mode"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SettingsView;
