import React, { useState, useEffect } from 'react';
import { adminStorage, type AdminUser } from '../../../services/adminStorage';
import SpecularButton from '../SpecularButton';
import GlideSelect from '../common/GlideSelect';
import ConfirmModal from '../common/ConfirmModal';
import {
  Users,
  Search,
  Filter,
  UserPlus,
  CheckCircle,
  XCircle,
  Shield,
  Activity,
  Flame,
  X,
  Edit2,
  Trash2,
  Check
} from '../../ui/icons';

export const UsersView: React.FC = () => {
  const [users, setUsers] = useState<AdminUser[]>(() => adminStorage.getUsers());
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    type: 'suspend' | 'reactivate' | 'delete';
    user: AdminUser;
  } | null>(null);

  // New User Form State
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newTrainingType, setNewTrainingType] = useState('Powerlifting');
  const [newGoal, setNewGoal] = useState('Lose Fat');
  const [newBio, setNewBio] = useState('');

  useEffect(() => {
    const handleUpdate = () => {
      setUsers(adminStorage.getUsers());
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setConfirmAction(null);
        setSelectedUser(null);
        setIsAddModalOpen(false);
      }
    };
    adminStorage.syncUsersFromBackend();
    window.addEventListener('gymflow:admin-storage-updated', handleUpdate);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('gymflow:admin-storage-updated', handleUpdate);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('gymflow:admin-toast', { detail: msg }));
    }
    setTimeout(() => setToast(null), 3000);
  };

  const filteredUsers = users.filter((u) => {
    const term = searchQuery.toLowerCase();
    const matchesSearch =
      u.name.toLowerCase().includes(term) ||
      u.email.toLowerCase().includes(term) ||
      (u.membershipTier && u.membershipTier.toLowerCase().includes(term)) ||
      (u.trainingType && u.trainingType.toLowerCase().includes(term)) ||
      (u.fitnessGoal && u.fitnessGoal.toLowerCase().includes(term));
    const matchesStatus = statusFilter === 'all' || u.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const executeConfirmAction = () => {
    if (!confirmAction) return;
    const { type, user } = confirmAction;
    if (type === 'delete') {
      adminStorage.deleteUser(user.id);
      if (selectedUser?.id === user.id) setSelectedUser(null);
      showToast(`User ${user.name} deleted permanently`);
    } else {
      const nextStatus = type === 'suspend' ? 'suspended' : 'active';
      adminStorage.updateUser(user.id, { status: nextStatus });
      if (selectedUser?.id === user.id) setSelectedUser(null);
      showToast(`User ${user.name} is now ${nextStatus}`);
    }
    setConfirmAction(null);
  };

  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newEmail.trim()) return;

    const initials = newName
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .substring(0, 2) || 'GF';

    const gradients = [
      'linear-gradient(135deg, #8b5cf6, #6366f1)',
      'linear-gradient(135deg, #ec4899, #8b5cf6)',
      'linear-gradient(135deg, #3b82f6, #06b6d4)',
      'linear-gradient(135deg, #10b981, #059669)',
    ];
    const avatarBg = gradients[Math.floor(Math.random() * gradients.length)];

    adminStorage.addUser({
      name: newName.trim(),
      email: newEmail.trim(),
      role: 'athlete',
      status: 'active',
      avatarText: initials,
      avatarBg: avatarBg,
      membershipTier: 'Standard Access',
      trainingType: newTrainingType,
      fitnessGoal: newGoal,
      daysPerWeek: 4,
      bio: newBio.trim() || 'GymFlow athlete tracking hypertrophy volume.',
    });

    setNewName('');
    setNewEmail('');
    setNewTrainingType('Powerlifting');
    setNewGoal('Lose Fat');
    setNewBio('');
    setIsAddModalOpen(false);
    showToast('New athlete registered successfully');
  };

  return (
    <div className="admin-view-container">
      {/* View Header */}
      <div className="view-header-row">
        <div>
          <h1 className="view-title">User Management</h1>
          <p className="view-subtitle">
            Manage registered athletes, training programs, and account access across the GymFlow network
          </p>
        </div>

        <SpecularButton
          size="sm"
          radius={14}
          tint="#ffffff"
          tintOpacity={0.1}
          blur={12}
          lineColor="#ffffff"
          baseColor="#71717a"
          intensity={1.15}
          onClick={() => setIsAddModalOpen(true)}
        >
          <UserPlus size={16} />
          <span>Add New Lifter</span>
        </SpecularButton>
      </div>

      {toast && (
        <div className="admin-toast-banner">
          <Check size={16} />
          <span>{toast}</span>
        </div>
      )}

      {/* KPI Stats Cards */}
      {(() => {
        const googleCount = users.filter((u) => Boolean(u.googleId)).length;
        const googlePct = users.length > 0 ? Math.round((googleCount / users.length) * 100) : 0;
        const todayLabel = new Date().toLocaleDateString('en-US', {
          month: 'short',
          day: '2-digit',
          year: 'numeric',
        });
        const joinedTodayCount = users.filter((u) => u.joinedDate === todayLabel).length;
        const totalWorkouts = users.reduce((sum, u) => sum + (u.workoutsLogged || 0), 0);

        return (
          <div className="admin-stats-grid">
            <div className="stat-card">
              <div className="stat-card-header">
                <span className="stat-card-title">Total Lifters</span>
                <Users size={18} className="text-purple-400" />
              </div>
              <span className="stat-card-val">{users.length}</span>
              <span className="stat-card-sub text-emerald-400">All registered lifters</span>
            </div>

            <div className="stat-card">
              <div className="stat-card-header">
                <span className="stat-card-title">Google Verified</span>
                <Activity size={18} className="text-emerald-400" />
              </div>
              <span className="stat-card-val">{googleCount}</span>
              <span className="stat-card-sub text-purple-300">
                {joinedTodayCount > 0
                  ? `${googlePct}% OAuth • ${joinedTodayCount} joined today`
                  : `${googlePct}% OAuth • ${totalWorkouts} workouts`}
              </span>
            </div>

            <div className="stat-card">
              <div className="stat-card-header">
                <span className="stat-card-title">Memberships</span>
                <Shield size={18} className="text-blue-400" />
              </div>
              <span className="stat-card-val">
                {users.filter((u) => u.membershipTier?.includes('Standard') || u.membershipTier?.includes('Admin')).length}
              </span>
              <span className="stat-card-sub text-blue-300">Standard Access & Admin</span>
            </div>

            <div className="stat-card">
              <div className="stat-card-header">
                <span className="stat-card-title">Suspended</span>
                <XCircle size={18} className="text-rose-400" />
              </div>
              <span className="stat-card-val">
                {users.filter((u) => u.status === 'suspended').length}
              </span>
              <span className="stat-card-sub text-rose-300">Flagged accounts</span>
            </div>
          </div>
        );
      })()}

      {/* Filter and Search Bar */}
      <div className="admin-filter-bar">
        <div className="search-input-wrap">
          <Search size={16} className="search-icon" />
          <input
            type="text"
            placeholder="Search by athlete name, email, or training goal..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="admin-search-input"
          />
        </div>

        <div className="filter-dropdown-group">
          <GlideSelect
            ariaLabel="Filter users by status"
            value={statusFilter}
            onChange={(val) => setStatusFilter(val)}
            prefixIcon={<Filter size={14} />}
            size="md"
            radius={12}
            align="right"
            menuWidth={200}
            surfaceColor="#18181b"
            highlightColor="#27272a"
            accentColor="#f5f5f5"
            textColor="#f5f5f5"
            options={[
              { value: 'all', label: 'All Statuses', tag: String(users.length) },
              {
                value: 'active',
                label: 'Active Only',
                tag: String(users.filter((u) => u.status === 'active').length)
              },
              {
                value: 'suspended',
                label: 'Suspended Only',
                tag: String(users.filter((u) => u.status === 'suspended').length)
              }
            ]}
          />
        </div>
      </div>

      {/* Users Data Table */}
      <div className="admin-table-container">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Athlete</th>
              <th>Membership</th>
              <th>Training Focus & Goal</th>
              <th>Status</th>
              <th>Workouts Logged</th>
              <th>Streak</th>
              <th>Joined Date</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredUsers.length === 0 ? (
              <tr>
                <td colSpan={8} className="table-empty-row">
                  No athletes found matching your search criteria.
                </td>
              </tr>
            ) : (
              filteredUsers.map((user) => (
                <tr key={user.id} className="table-row">
                  <td>
                    <div className="user-profile-cell">
                      {user.avatarUrl ? (
                        <img
                          src={user.avatarUrl}
                          alt={user.name}
                          className="user-avatar-circle"
                          referrerPolicy="no-referrer"
                          style={{ objectFit: 'cover' }}
                        />
                      ) : (
                        <div
                          className="user-avatar-circle"
                          style={{ background: user.avatarBg }}
                        >
                          {user.avatarText}
                        </div>
                      )}
                      <div className="user-meta">
                        <span className="user-name">{user.name}</span>
                        <span className="user-email">{user.email}</span>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span className="membership-tier-badge">
                      {user.membershipTier || 'Standard Access'}
                    </span>
                  </td>
                  <td>
                    <div className="training-focus-cell">
                      <span className="focus-primary">
                        {user.trainingType || (user.role === 'super_admin' ? 'Operations' : 'Hypertrophy')}
                      </span>
                      <span className="focus-sub">
                        {user.fitnessGoal ? `${user.fitnessGoal} • ` : ''}
                        {user.daysPerWeek ? `${user.daysPerWeek}x / week` : (user.role === 'super_admin' ? 'System Administrator' : 'Flexible schedule')}
                      </span>
                    </div>
                  </td>
                  <td>
                    <span
                      className={`status-pill status-${user.status}`}
                    >
                      <span className="status-dot" />
                      <span>{user.status === 'active' ? 'Active' : 'Suspended'}</span>
                    </span>
                  </td>
                  <td>
                    <div className="stat-metric-cell">
                      <Activity size={14} className="text-purple-400" />
                      <span>{user.workoutsLogged} sessions</span>
                    </div>
                  </td>
                  <td>
                    <div className="stat-metric-cell">
                      <Flame size={14} className="text-amber-400" />
                      <span>{user.streakDays} days</span>
                    </div>
                  </td>
                  <td>
                    <span className="date-cell">{user.joinedDate}</span>
                  </td>
                  <td className="text-right">
                    <div className="row-actions-group">
                      <button
                        type="button"
                        className="action-icon-btn"
                        title="View Full Profile"
                        onClick={() => setSelectedUser(user)}
                      >
                        <Edit2 size={15} />
                      </button>

                      <button
                        type="button"
                        className={`action-icon-btn ${
                          user.status === 'active' ? 'btn-suspend' : 'btn-activate'
                        }`}
                        title={user.status === 'active' ? 'Suspend User' : 'Reactivate User'}
                        onClick={() =>
                          setConfirmAction({
                            type: user.status === 'active' ? 'suspend' : 'reactivate',
                            user,
                          })
                        }
                      >
                        {user.status === 'active' ? <XCircle size={15} /> : <CheckCircle size={15} />}
                      </button>

                      <button
                        type="button"
                        className="action-icon-btn btn-delete"
                        title="Delete User"
                        onClick={() => setConfirmAction({ type: 'delete', user })}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* User Details Drawer / Modal */}
      {selectedUser && (
        <div className="admin-modal-backdrop" onClick={() => setSelectedUser(null)}>
          <div className="admin-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Athlete Profile</h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setSelectedUser(null)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="modal-body user-detail-body">
              <div className="user-detail-top">
                {selectedUser.avatarUrl ? (
                  <img
                    src={selectedUser.avatarUrl}
                    alt={selectedUser.name}
                    className="user-avatar-large"
                    referrerPolicy="no-referrer"
                    style={{ objectFit: 'cover' }}
                  />
                ) : (
                  <div
                    className="user-avatar-large"
                    style={{ background: selectedUser.avatarBg }}
                  >
                    {selectedUser.avatarText}
                  </div>
                )}
                <div>
                  <h4>{selectedUser.name}</h4>
                  <p className="text-secondary">{selectedUser.email}</p>
                  {selectedUser.phone && (
                    <p className="text-secondary" style={{ fontSize: '0.78rem', marginTop: '2px' }}>
                      📞 {selectedUser.phone}
                    </p>
                  )}
                  <div className="user-detail-badges">
                    <span className="membership-tier-badge">
                      {selectedUser.membershipTier || 'Standard Access'}
                    </span>
                    <span className={`status-pill status-${selectedUser.status}`}>
                      <span className="status-dot" />
                      <span>{selectedUser.status === 'active' ? 'Active' : 'Suspended'}</span>
                    </span>
                  </div>
                </div>
              </div>

              {/* Training Focus & Athlete Profile Details */}
              <div className="user-training-details-grid">
                <div className="training-detail-card">
                  <span className="detail-card-label">Training Style</span>
                  <span className="detail-card-value">
                    {selectedUser.trainingType || (selectedUser.role === 'super_admin' ? 'Operations' : 'Hypertrophy')}
                  </span>
                </div>
                <div className="training-detail-card">
                  <span className="detail-card-label">Fitness Goal</span>
                  <span className="detail-card-value">
                    {selectedUser.fitnessGoal || (selectedUser.role === 'super_admin' ? 'System Administrator' : 'General Fitness')}
                  </span>
                </div>
                <div className="training-detail-card">
                  <span className="detail-card-label">Weekly Schedule</span>
                  <span className="detail-card-value">
                    {selectedUser.daysPerWeek ? `${selectedUser.daysPerWeek} days / week` : (selectedUser.role === 'super_admin' ? '24/7 Platform' : 'Flexible')}
                  </span>
                </div>
                <div className="training-detail-card">
                  <span className="detail-card-label">Biometrics</span>
                  <span className="detail-card-value">
                    {selectedUser.heightCm || selectedUser.weightKg
                      ? `${selectedUser.heightCm ? selectedUser.heightCm + ' cm' : ''}${selectedUser.heightCm && selectedUser.weightKg ? ' • ' : ''}${selectedUser.weightKg ? selectedUser.weightKg + ' kg' : ''}`
                      : 'Verified Mobile Lifter'}
                  </span>
                </div>
              </div>

              {selectedUser.bio && (
                <div className="user-bio-box">
                  <span className="bio-label">Athlete Bio:</span>
                  <p>{selectedUser.bio}</p>
                </div>
              )}

              <div className="user-detail-stats">
                <div className="detail-stat-tile">
                  <span className="tile-val">{selectedUser.workoutsLogged}</span>
                  <span className="tile-lbl">Total Workouts</span>
                </div>
                <div className="detail-stat-tile">
                  <span className="tile-val">{selectedUser.streakDays}</span>
                  <span className="tile-lbl">Current Streak</span>
                </div>
                <div className="detail-stat-tile">
                  <span className="tile-val">{selectedUser.joinedDate}</span>
                  <span className="tile-lbl">Registered</span>
                </div>
              </div>

              <div className="modal-actions-footer">
                <SpecularButton
                  size="sm"
                  radius={12}
                  tint="#ffffff"
                  tintOpacity={0.04}
                  onClick={() => setSelectedUser(null)}
                >
                  Close
                </SpecularButton>
                <SpecularButton
                  size="sm"
                  radius={12}
                  tint={selectedUser.status === 'active' ? '#ef4444' : '#10b981'}
                  tintOpacity={0.09}
                  lineColor={selectedUser.status === 'active' ? '#f87171' : '#34d399'}
                  baseColor={selectedUser.status === 'active' ? '#7f1d1d' : '#065f46'}
                  textColor={selectedUser.status === 'active' ? '#fca5a5' : '#6ee7b7'}
                  onClick={() => {
                    setConfirmAction({
                      type: selectedUser.status === 'active' ? 'suspend' : 'reactivate',
                      user: selectedUser,
                    });
                  }}
                >
                  {selectedUser.status === 'active' ? 'Suspend Account' : 'Reactivate Account'}
                </SpecularButton>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Lifter Modal */}
      {isAddModalOpen && (
        <div className="admin-modal-backdrop" onClick={() => setIsAddModalOpen(false)}>
          <div className="admin-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Register New Athlete</h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setIsAddModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="modal-form">
              <div className="modal-form-group">
                <label className="modal-label">Full Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Jordan Hayes"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="modal-input"
                />
              </div>

              <div className="modal-form-group">
                <label className="modal-label">Email Address</label>
                <input
                  type="email"
                  required
                  placeholder="e.g. jordan.h@gmail.com"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className="modal-input"
                />
              </div>

              <div className="modal-form-row" style={{ display: 'flex', gap: '12px' }}>
                <div className="modal-form-group" style={{ flex: 1 }}>
                  <label className="modal-label">Training Style</label>
                  <select
                    value={newTrainingType}
                    onChange={(e) => setNewTrainingType(e.target.value)}
                    className="modal-input modal-select"
                  >
                    <option value="Powerlifting">Powerlifting</option>
                    <option value="Hypertrophy">Hypertrophy</option>
                    <option value="Strength">Strength</option>
                    <option value="Cross Training">Cross Training</option>
                  </select>
                </div>

                <div className="modal-form-group" style={{ flex: 1 }}>
                  <label className="modal-label">Fitness Goal</label>
                  <select
                    value={newGoal}
                    onChange={(e) => setNewGoal(e.target.value)}
                    className="modal-input modal-select"
                  >
                    <option value="Lose Fat">Lose Fat</option>
                    <option value="Build Muscle">Build Muscle</option>
                    <option value="Increase Strength">Increase Strength</option>
                    <option value="General Fitness">General Fitness</option>
                  </select>
                </div>
              </div>

              <div className="modal-form-group">
                <label className="modal-label">Bio & Notes (Optional)</label>
                <textarea
                  rows={3}
                  placeholder="Training goals, specialization..."
                  value={newBio}
                  onChange={(e) => setNewBio(e.target.value)}
                  className="modal-textarea"
                />
              </div>

              <div className="modal-actions-footer">
                <SpecularButton
                  size="sm"
                  radius={12}
                  tint="#ffffff"
                  tintOpacity={0.04}
                  onClick={() => setIsAddModalOpen(false)}
                >
                  Cancel
                </SpecularButton>
                <SpecularButton
                  type="submit"
                  size="sm"
                  radius={12}
                  tint="#ffffff"
                  tintOpacity={0.11}
                  lineColor="#ffffff"
                  baseColor="#71717a"
                  intensity={1.15}
                >
                  Create Account
                </SpecularButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm User Action Modal */}
      <ConfirmModal
        isOpen={Boolean(confirmAction)}
        title={
          confirmAction?.type === 'delete'
            ? `Delete ${confirmAction.user.name}?`
            : confirmAction?.type === 'suspend'
              ? `Suspend ${confirmAction.user.name}?`
              : `Reactivate ${confirmAction?.user.name || 'user'}?`
        }
        confirmLabel={
          confirmAction?.type === 'delete'
            ? 'Delete'
            : confirmAction?.type === 'suspend'
              ? 'Suspend'
              : 'Reactivate'
        }
        tone={confirmAction?.type === 'reactivate' ? 'approve' : 'danger'}
        onCancel={() => setConfirmAction(null)}
        onConfirm={executeConfirmAction}
      />
    </div>
  );
};

export default UsersView;
