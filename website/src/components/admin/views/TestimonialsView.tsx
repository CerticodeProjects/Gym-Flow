import React, { useState, useEffect } from 'react';
import { adminStorage, type TestimonialItem } from '../../../services/adminStorage';
import RubberSegment from '../common/RubberSegment';
import SpecularButton from '../SpecularButton';
import ConfirmModal from '../common/ConfirmModal';
import {
  ThumbsUp,
  Search,
  CheckCircle2,
  XCircle,
  Plus,
  Star,
  ShieldCheck,
  RotateCcw,
  Trash2,
  X,
  Check,
  Clock
} from '../../ui/icons';

export const TestimonialsView: React.FC = () => {
  const [testimonials, setTestimonials] = useState<TestimonialItem[]>(() =>
    adminStorage.getTestimonials()
  );
  const [tab, setTab] = useState<'pending' | 'approved' | 'rejected'>('pending');
  const [searchQuery, setSearchQuery] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    type: 'approve' | 'reject' | 'delete';
    item: TestimonialItem;
  } | null>(null);

  // Add Testimonial Form State
  const [authorName, setAuthorName] = useState('');
  const [authorHandle, setAuthorHandle] = useState('@');
  const [authorRole, setAuthorRole] = useState('');
  const [quoteText, setQuoteText] = useState('');
  const [rating, setRating] = useState(5);
  const [initialStatus, setInitialStatus] = useState<'pending' | 'approved'>('approved');

  useEffect(() => {
    void adminStorage.syncTestimonialsFromBackend();
    const handleUpdate = () => {
      setTestimonials(adminStorage.getTestimonials());
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setConfirmAction(null);
        setIsAddModalOpen(false);
      }
    };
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

  const pendingCount = testimonials.filter((t) => t.status === 'pending').length;
  const approvedCount = testimonials.filter((t) => t.status === 'approved').length;
  const rejectedCount = testimonials.filter((t) => t.status === 'rejected').length;

  const filteredTestimonials = testimonials.filter((t) => {
    const matchesTab = t.status === tab;
    const matchesSearch =
      t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.handle.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.quote.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.role.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesTab && matchesSearch;
  });

  const executeConfirmAction = () => {
    if (!confirmAction) return;
    const { type, item } = confirmAction;
    if (type === 'approve') {
      adminStorage.approveTestimonial(item.id);
      showToast(`Approved "${item.name}" — Now live on the public website!`);
    } else if (type === 'reject') {
      adminStorage.rejectTestimonial(item.id);
      showToast(`Rejected testimonial from "${item.name}"`);
    } else {
      adminStorage.deleteTestimonial(item.id);
      showToast('Testimonial deleted permanently');
    }
    setConfirmAction(null);
  };

  const handleSetPending = (id: string, name: string) => {
    adminStorage.setTestimonialPending(id);
    showToast(`Moved "${name}" back to pending review`);
  };

  const handleDelete = (item: TestimonialItem) => {
    setConfirmAction({ type: 'delete', item });
  };

  const handleCreateTestimonial = (e: React.FormEvent) => {
    e.preventDefault();
    if (!authorName.trim() || !quoteText.trim()) return;

    adminStorage.addTestimonial(
      {
        name: authorName.trim(),
        handle: authorHandle.startsWith('@') ? authorHandle.trim() : `@${authorHandle.trim()}`,
        role: authorRole.trim() || 'Verified Lifter',
        quote: quoteText.trim(),
        rating,
        status: initialStatus,
        verifiedLifter: true,
      },
      initialStatus,
      true
    );

    setAuthorName('');
    setAuthorHandle('@');
    setAuthorRole('');
    setQuoteText('');
    setRating(5);
    setIsAddModalOpen(false);
    showToast(
      initialStatus === 'approved'
        ? 'Testimonial created and published live to website!'
        : 'Testimonial added to pending review queue.'
    );
  };

  return (
    <div className="admin-view-container">
      {/* Header */}
      <div className="view-header-row">
        <div>
          <h1 className="view-title">Testimonial Moderation</h1>
          <p className="view-subtitle">
            Approval-based workflow for community reviews, athlete feedback, and public social proof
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
          <Plus size={16} />
          <span>Add Testimonial</span>
        </SpecularButton>
      </div>

      {toast && (
        <div className="admin-toast-banner">
          <Check size={16} />
          <span>{toast}</span>
        </div>
      )}

      {/* Tabs & Search */}
      <div className="testimonials-tabs-bar">
        <RubberSegment
          value={tab}
          onChange={(val) => setTab(val as 'pending' | 'approved' | 'rejected')}
          size="md"
          radius={12}
          items={[
            {
              value: 'pending',
              icon: <Clock size={14} />,
              label: (
                <>
                  <span>Pending Review</span>
                  <span className="rubber-badge">{pendingCount}</span>
                </>
              )
            },
            {
              value: 'approved',
              icon: <CheckCircle2 size={14} />,
              label: (
                <>
                  <span>Approved (Live)</span>
                  <span className="rubber-badge">{approvedCount}</span>
                </>
              )
            },
            {
              value: 'rejected',
              icon: <XCircle size={14} />,
              label: (
                <>
                  <span>Rejected / Spam</span>
                  <span className="rubber-badge">{rejectedCount}</span>
                </>
              )
            }
          ]}
        />

        <div className="search-input-wrap">
          <Search size={15} className="search-icon" />
          <input
            type="text"
            placeholder="Search by lifter or quote..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="admin-search-input"
          />
          {searchQuery && (
            <button
              type="button"
              className="view-search-clear-btn"
              onClick={() => setSearchQuery('')}
              title="Clear search"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Cards Grid */}
      <div className="testimonials-admin-grid">
        {filteredTestimonials.length === 0 ? (
          <div className="empty-testimonials-card">
            <ThumbsUp size={40} className="text-muted" />
            <h3>No {tab} testimonials found</h3>
            <p>
              {tab === 'pending'
                ? 'All submitted feedback has been processed. Great job!'
                : `No reviews currently in the ${tab} list.`}
            </p>
          </div>
        ) : (
          filteredTestimonials.map((item) => (
            <div key={item.id} className={`admin-review-card status-${item.status}`}>
              {/* Card Header */}
              <div className="review-card-header">
                <div className="review-author-cell">
                  {item.avatarUrl ? (
                    <img
                      src={item.avatarUrl}
                      alt={item.name}
                      className="review-author-avatar"
                      referrerPolicy="no-referrer"
                      style={{ objectFit: 'cover' }}
                    />
                  ) : (
                    <div
                      className="review-author-avatar"
                      style={{ background: item.avatarBg }}
                    >
                      {item.avatarText}
                    </div>
                  )}
                  <div className="review-author-details">
                    <div className="author-name-row">
                      <span className="author-name">{item.name}</span>
                      {item.verifiedLifter && (
                        <span title="Verified Lifter">
                          <ShieldCheck size={14} className="text-purple-400" />
                        </span>
                      )}
                    </div>
                    <span className="author-handle">{item.handle}</span>
                    <span className="author-role">{item.role}</span>
                  </div>
                </div>

                <div className="review-rating-stars">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      size={14}
                      className={i < item.rating ? 'star-filled' : 'star-empty'}
                    />
                  ))}
                </div>
              </div>

              {/* Quote Body */}
              <div className="review-quote-body">
                <p>"{item.quote}"</p>
              </div>

              {/* Footer Meta & Actions */}
              <div className="review-card-footer">
                <span className="review-date-meta">Submitted on {item.createdAt}</span>

                <div className="review-action-buttons">
                  {item.status === 'pending' && (
                    <>
                      <button
                        type="button"
                        className="review-btn approve-btn"
                        onClick={() => setConfirmAction({ type: 'approve', item })}
                        title="Approve and Publish to Website"
                      >
                        <Check size={14} />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        className="review-btn reject-btn"
                        onClick={() => setConfirmAction({ type: 'reject', item })}
                        title="Reject Review"
                      >
                        <X size={14} />
                        <span>Reject</span>
                      </button>
                    </>
                  )}

                  {item.status === 'approved' && (
                    <>
                      <button
                        type="button"
                        className="review-btn pending-btn"
                        onClick={() => handleSetPending(item.id, item.name)}
                        title="Unpublish (Return to Pending)"
                      >
                        <RotateCcw size={14} />
                        <span>Unpublish</span>
                      </button>
                      <button
                        type="button"
                        className="review-btn reject-btn"
                        onClick={() => setConfirmAction({ type: 'reject', item })}
                        title="Reject & Remove from Site"
                      >
                        <X size={14} />
                        <span>Reject</span>
                      </button>
                    </>
                  )}

                  {item.status === 'rejected' && (
                    <>
                      <button
                        type="button"
                        className="review-btn approve-btn"
                        onClick={() => setConfirmAction({ type: 'approve', item })}
                        title="Re-Approve and Publish"
                      >
                        <Check size={14} />
                        <span>Re-Approve</span>
                      </button>
                      <button
                        type="button"
                        className="review-btn delete-btn"
                        onClick={() => handleDelete(item)}
                        title="Delete Permanently"
                      >
                        <Trash2 size={14} />
                        <span>Delete</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add Testimonial Modal */}
      {isAddModalOpen && (
        <div className="admin-modal-backdrop" onClick={() => setIsAddModalOpen(false)}>
          <div className="admin-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Add Customer Review</h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setIsAddModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateTestimonial} className="modal-form">
              <div className="modal-form-row">
                <div className="modal-form-group flex-1">
                  <label className="modal-label">Author Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Rachel Sterling"
                    value={authorName}
                    onChange={(e) => setAuthorName(e.target.value)}
                    className="modal-input"
                  />
                </div>

                <div className="modal-form-group flex-1">
                  <label className="modal-label">Social Handle</label>
                  <input
                    type="text"
                    required
                    placeholder="@rachel_lifts"
                    value={authorHandle}
                    onChange={(e) => setAuthorHandle(e.target.value)}
                    className="modal-input"
                  />
                </div>
              </div>

              <div className="modal-form-row">
                <div className="modal-form-group flex-1">
                  <label className="modal-label">Role or Tagline</label>
                  <input
                    type="text"
                    placeholder="e.g. Competitive Powerlifter"
                    value={authorRole}
                    onChange={(e) => setAuthorRole(e.target.value)}
                    className="modal-input"
                  />
                </div>

                <div className="modal-form-group flex-1">
                  <label className="modal-label">Star Rating</label>
                  <select
                    value={rating}
                    onChange={(e) => setRating(Number(e.target.value))}
                    className="modal-input modal-select"
                  >
                    <option value={5}>5 Stars (★★★★★)</option>
                    <option value={4}>4 Stars (★★★★☆)</option>
                    <option value={3}>3 Stars (★★★☆☆)</option>
                  </select>
                </div>
              </div>

              <div className="modal-form-group">
                <label className="modal-label">Testimonial Quote</label>
                <textarea
                  rows={4}
                  required
                  placeholder="What did this lifter say about the voice coach, 1RM calculator, or routine balance?"
                  value={quoteText}
                  onChange={(e) => setQuoteText(e.target.value)}
                  className="modal-textarea"
                />
              </div>

              <div className="modal-form-group">
                <label className="modal-label">Initial Moderation Status</label>
                <div className="status-radio-group">
                  <label className="radio-label">
                    <input
                      type="radio"
                      name="status"
                      value="approved"
                      checked={initialStatus === 'approved'}
                      onChange={() => setInitialStatus('approved')}
                    />
                    <span>Approved (Publish to website immediately)</span>
                  </label>
                  <label className="radio-label">
                    <input
                      type="radio"
                      name="status"
                      value="pending"
                      checked={initialStatus === 'pending'}
                      onChange={() => setInitialStatus('pending')}
                    />
                    <span>Pending (Place in review queue)</span>
                  </label>
                </div>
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
                  Publish Review
                </SpecularButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Approve / Reject / Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={Boolean(confirmAction)}
        title={
          confirmAction?.type === 'approve'
            ? confirmAction.item.status === 'rejected'
              ? `Re-Approve ${confirmAction.item.name}'s review?`
              : `Approve ${confirmAction.item.name}'s review?`
            : confirmAction?.type === 'delete'
              ? `Delete ${confirmAction.item.name}'s review?`
              : `Reject ${confirmAction?.item.name || 'this'} review?`
        }
        confirmLabel={
          confirmAction?.type === 'approve'
            ? confirmAction.item.status === 'rejected'
              ? 'Re-Approve'
              : 'Approve'
            : confirmAction?.type === 'delete'
              ? 'Delete'
              : 'Reject'
        }
        tone={confirmAction?.type === 'approve' ? 'approve' : 'danger'}
        onCancel={() => setConfirmAction(null)}
        onConfirm={executeConfirmAction}
      />
    </div>
  );
};

export default TestimonialsView;
