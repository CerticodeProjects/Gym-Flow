import React, { useState, useEffect, useMemo } from 'react';
import {
  adminStorage,
  type AdminOverviewData,
  type AdminUser,
  type ContactMessage,
  type TestimonialItem,
} from '../../../services/adminStorage';
import type { AdminTab } from '../AdminSidebar';
import SpecularButton from '../SpecularButton';
import MagicBento, {
  AnalyticsVisual,
  DashboardVisual,
  AutomationVisual,
  type MagicBentoItem,
} from '../MagicBento';
import {
  Users,
  User,
  Mail,
  Dumbbell,
  CheckCircle2,
  Clock,
  Activity,
  Star,
  Layers,
} from '../../ui/icons';

interface OverviewViewProps {
  onNavigateTab: (tab: AdminTab) => void;
  onOpenLiveSite?: () => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  onNavigateTab,
}) => {
  const [users, setUsers] = useState<AdminUser[]>(() => adminStorage.getUsers());
  const [messages, setMessages] = useState<ContactMessage[]>(() => adminStorage.getContactMessages());
  const [testimonials, setTestimonials] = useState<TestimonialItem[]>(() => adminStorage.getTestimonials());
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);

  useEffect(() => {
    let active = true;
    const syncOverview = () => {
      void adminStorage.fetchOverviewFromBackend().then((data) => {
        if (active && data) setOverview(data);
      });
    };

    const handleUpdate = () => {
      setUsers(adminStorage.getUsers());
      setMessages(adminStorage.getContactMessages());
      setTestimonials(adminStorage.getTestimonials());
      syncOverview();
    };

    syncOverview();
    window.addEventListener('gymflow:admin-storage-updated', handleUpdate);
    return () => {
      active = false;
      window.removeEventListener('gymflow:admin-storage-updated', handleUpdate);
    };
  }, []);

  const unreadMessages = messages.filter((m) => m.status === 'unread');
  const pendingReviews = testimonials.filter((t) => t.status === 'pending');
  const approvedReviews = testimonials.filter((t) => t.status === 'approved');
  const activeUsers = users.filter((u) => u.status === 'active');

  const googleVerifiedCount = useMemo(
    () => overview?.lifters.google_verified ?? users.filter((u) => Boolean(u.googleId)).length,
    [overview, users]
  );

  const memberUsers = useMemo(
    () => users.filter((u) => u.role !== 'super_admin' && !u.email?.toLowerCase().includes('admin')),
    [users]
  );

  const recentUsers = useMemo(() => {
    return [...memberUsers]
      .sort((a, b) => {
        const idDiff = Number(b.id) - Number(a.id);
        if (!Number.isNaN(idDiff) && idDiff !== 0) return idDiff;
        const timeA = Date.parse(a.joinedDate || '') || 0;
        const timeB = Date.parse(b.joinedDate || '') || 0;
        return timeB - timeA;
      })
      .slice(0, 7);
  }, [memberUsers]);

  const totalLifters = overview?.lifters.total ?? users.length;
  const activeLifters = overview?.lifters.active ?? activeUsers.length;
  const joinedToday = overview?.lifters.joined_today ?? 0;

  const growthDates = useMemo(() => {
    if (overview?.lifters.growth_dates?.length) return overview.lifters.growth_dates;
    const dates: string[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      dates.push(d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));
    }
    return dates;
  }, [overview]);

  const growthCounts = useMemo(() => {
    if (overview?.lifters.growth_counts?.length) return overview.lifters.growth_counts;
    const count = Math.max(0, users.length);
    return Array(7).fill(count);
  }, [overview, users.length]);

  const workoutsLogged = useMemo(
    () => overview?.activity.workouts_logged ?? users.reduce((sum, u) => sum + (u.workoutsLogged || 0), 0),
    [overview, users]
  );
  const sessionBookings = overview?.activity.session_bookings ?? 0;
  const catalogWorkouts = overview?.activity.catalog_workouts ?? 0;
  const dailyActivityBars = overview?.activity.daily_bars ?? [0, 0, 0, 0, 0, 0, 0];
  const weeklyEvents = overview?.activity.weekly_events ?? 0;

  const reviewsTotal = overview?.reviews.total ?? testimonials.length;
  const reviewsApproved = overview?.reviews.approved ?? approvedReviews.length;
  const reviewsPending = overview?.reviews.pending ?? pendingReviews.length;
  const avgRating = useMemo(() => {
    if (overview) return overview.reviews.avg_rating;
    if (testimonials.length === 0) return 0;
    const sum = testimonials.reduce((acc, t) => acc + (t.rating || 0), 0);
    return Number((sum / testimonials.length).toFixed(1));
  }, [overview, testimonials]);

  const ratingDistribution = useMemo(() => {
    if (overview?.reviews.rating_distribution?.length === 5) {
      return overview.reviews.rating_distribution;
    }
    return [1, 2, 3, 4, 5].map((star) => testimonials.filter((t) => t.rating === star).length);
  }, [overview, testimonials]);

  const bentoItems: MagicBentoItem[] = useMemo(
    () => [
      {
        id: 'lifters-analytics',
        label: 'Lifter Growth',
        icon: <Users size={15} />,
        title: 'Registered Lifters',
        description: `${googleVerifiedCount} Google OAuth • ${activeLifters} active`,
        onClick: () => onNavigateTab('users'),
        visual: (
          <AnalyticsVisual
            values={growthCounts}
            valueText={`${totalLifters}`}
            noteText={joinedToday > 0 ? `+${joinedToday} today` : `${activeLifters} active`}
            formatValue={(v) => `${Math.round(v)} lifters`}
            formatNote={(i) => growthDates[i] || `Day ${i + 1}`}
          />
        ),
      },
      {
        id: 'activity-bars',
        label: '7-Day Activity',
        icon: <Dumbbell size={15} />,
        title: 'Platform Activity',
        description: `${workoutsLogged} workouts logged • ${sessionBookings} bookings`,
        onClick: () => onNavigateTab('users'),
        visual: (
          <DashboardVisual
            bars={dailyActivityBars}
            valueText={`${weeklyEvents}`}
            noteText="7d events"
          />
        ),
      },
      {
        id: 'roster-collab',
        label: 'Verified Athletes',
        icon: <User size={15} />,
        title: 'Registered Lifter Roster',
        description: 'Most recently joined athlete accounts from SQLite',
        colSpan: 2,
        rowSpan: 2,
        onClick: () => onNavigateTab('users'),
        visual: (
          <div className="magic-bento__collab magic-bento__well">
            <span className="magic-bento__doc-title">
              Recent Users ({recentUsers.length} of {memberUsers.length})
            </span>
            <div className="overview-bento-roster-list">
              {recentUsers.map((u) => (
                <div key={u.id} className="overview-bento-roster-row">
                  {u.avatarUrl ? (
                    <img
                      src={u.avatarUrl}
                      alt={u.name}
                      className="overview-roster-avatar"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <span className="roster-dot" />
                  )}
                  <span className="roster-name">{u.name}</span>
                </div>
              ))}
            </div>
          </div>
        ),
      },
      {
        id: 'ops-pipeline',
        label: 'SQLite Sync',
        icon: <Activity size={15} />,
        title: 'Live Database Records',
        description: 'Real-time counts across lifters, bookings, reviews & inbox',
        colSpan: 2,
        rowSpan: 2,
        onClick: () => onNavigateTab(reviewsPending > 0 ? 'testimonials' : 'contact'),
        visual: (
          <AutomationVisual
            triggerName="GymFlow SQLite Sync"
            triggerHash="live data"
            steps={[
              { label: 'Registered Lifters', time: `${totalLifters} total` },
              { label: 'Session Bookings', time: `${sessionBookings} booked` },
              { label: 'Pending Reviews', time: `${reviewsPending} queue` },
              { label: 'Inbound Inquiries', time: `${unreadMessages.length} unread` },
            ]}
          />
        ),
      },
      {
        id: 'review-ratings',
        label: 'Rating Pulse',
        icon: <Star size={15} />,
        title: 'Testimonial Ratings',
        description: `${reviewsApproved} approved • ${reviewsPending} pending`,
        onClick: () => onNavigateTab('testimonials'),
        visual: (
          <DashboardVisual
            bars={ratingDistribution}
            valueText={reviewsTotal > 0 ? `${avgRating.toFixed(1)} ★` : '—'}
            noteText={`${reviewsTotal} reviews (1★-5★)`}
          />
        ),
      },
      {
        id: 'sqlite-telemetry',
        label: 'App Records',
        icon: <Layers size={15} />,
        title: 'Database Telemetry',
        description: 'Live workout catalog, logs & bookings',
        onClick: () => onNavigateTab('agent'),
        visual: (
          <div className="overview-telemetry-grid">
            <div className="overview-telemetry-cell magic-bento__well">
              <span className="telemetry-num">{catalogWorkouts}</span>
              <span className="telemetry-lbl">Workouts</span>
            </div>
            <div className="overview-telemetry-cell magic-bento__well">
              <span className="telemetry-num">{workoutsLogged}</span>
              <span className="telemetry-lbl">Logged</span>
            </div>
            <div className="overview-telemetry-cell magic-bento__well">
              <span className="telemetry-num">{sessionBookings}</span>
              <span className="telemetry-lbl">Bookings</span>
            </div>
            <div className="overview-telemetry-cell magic-bento__well">
              <span className="telemetry-num">{googleVerifiedCount}</span>
              <span className="telemetry-lbl">Google Auth</span>
            </div>
          </div>
        ),
      },
    ],
    [
      users,
      googleVerifiedCount,
      activeLifters,
      growthCounts,
      totalLifters,
      joinedToday,
      growthDates,
      workoutsLogged,
      sessionBookings,
      dailyActivityBars,
      weeklyEvents,
      reviewsPending,
      reviewsApproved,
      reviewsTotal,
      avgRating,
      ratingDistribution,
      catalogWorkouts,
      unreadMessages.length,
      onNavigateTab,
    ]
  );

  const queueBentoItems: MagicBentoItem[] = useMemo(
    () => [
      {
        id: 'pending-testimonials-queue',
        content: (
          <div className="overview-queue-bento-inner">
            <div className="queue-box-header">
              <div className="queue-title-row">
                <Clock size={16} className="text-purple-400" />
                <h3>Pending Testimonials Approval Queue</h3>
              </div>
              <SpecularButton
                size="xs"
                radius={10}
                tint="#ffffff"
                tintOpacity={0.04}
                blur={8}
                onClick={() => onNavigateTab('testimonials')}
              >
                View All
              </SpecularButton>
            </div>

            <div className="queue-list">
              {pendingReviews.length === 0 ? (
                <div className="queue-empty-box">
                  <CheckCircle2 size={24} className="text-emerald-400" />
                  <p>All reviews are currently moderated.</p>
                </div>
              ) : (
                pendingReviews.slice(0, 3).map((item) => (
                  <div key={item.id} className="queue-item magic-bento__well">
                    {item.avatarUrl ? (
                      <img
                        src={item.avatarUrl}
                        alt={item.name}
                        className="queue-avatar"
                        referrerPolicy="no-referrer"
                        style={{ objectFit: 'cover' }}
                      />
                    ) : (
                      <div className="queue-avatar" style={{ background: item.avatarBg }}>
                        {item.avatarText}
                      </div>
                    )}
                    <div className="queue-content">
                      <div className="queue-top">
                        <span className="queue-name">{item.name}</span>
                        <span className="queue-handle">{item.handle}</span>
                      </div>
                      <p className="queue-snippet">"{item.quote}"</p>
                    </div>
                    <button
                      type="button"
                      className="mini-action-pill"
                      onClick={() => onNavigateTab('testimonials')}
                    >
                      Review
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        ),
      },
      {
        id: 'recent-inquiries-queue',
        content: (
          <div className="overview-queue-bento-inner">
            <div className="queue-box-header">
              <div className="queue-title-row">
                <Mail size={16} className="text-amber-400" />
                <h3>Recent Contact Inquiries</h3>
              </div>
              <SpecularButton
                size="xs"
                radius={10}
                tint="#ffffff"
                tintOpacity={0.04}
                blur={8}
                onClick={() => onNavigateTab('contact')}
              >
                View All
              </SpecularButton>
            </div>

            <div className="queue-list">
              {messages.length === 0 ? (
                <div className="queue-empty-box">
                  <CheckCircle2 size={24} className="text-emerald-400" />
                  <p>No contact inquiries received yet.</p>
                </div>
              ) : (
                messages.slice(0, 3).map((msg) => (
                  <div key={msg.id} className="queue-item magic-bento__well">
                    <div className="queue-avatar avatar-contact">
                      {msg.name.substring(0, 2).toUpperCase()}
                    </div>
                    <div className="queue-content">
                      <div className="queue-top">
                        <span className="queue-name">{msg.name}</span>
                        <span className="queue-badge-tag">{msg.category}</span>
                      </div>
                      <p className="queue-snippet">{msg.subject}</p>
                    </div>
                    <span className={`status-pill status-${msg.status}`}>{msg.status}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        ),
      },
    ],
    [pendingReviews, messages, onNavigateTab]
  );

  return (
    <div className="admin-view-container">
      {/* Main 6-Card MagicBento Interactive Grid */}
      <MagicBento
        items={bentoItems}
        columns={4}
        rowHeight={215}
        gap={12}
        radius={20}
        theme="dark"
        textAutoHide={true}
        enableBorderGlow={true}
        enableSpotlight={true}
        spotlightRadius={300}
        enableStars={true}
        particleCount={20}
        enableTilt={true}
        enableMagnetism={true}
        clickEffect={true}
        intro={true}
      />

      {/* Actionable Queues Bento Row */}
      <MagicBento
        items={queueBentoItems}
        columns={2}
        rowHeight="auto"
        gap={12}
        radius={20}
        theme="dark"
        textAutoHide={false}
        enableBorderGlow={true}
        enableSpotlight={true}
        spotlightRadius={280}
        enableStars={false}
        enableTilt={false}
        enableMagnetism={false}
        clickEffect={true}
        intro={true}
      />
    </div>
  );
};

export default OverviewView;
