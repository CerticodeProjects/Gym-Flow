import React, { useState, useEffect } from 'react';
import { adminStorage, type ContactMessage } from '../../../services/adminStorage';
import RubberSegment from '../common/RubberSegment';
import SpecularButton from '../SpecularButton';
import ConfirmModal from '../common/ConfirmModal';
import {
  Mail,
  Search,
  CheckCircle2,
  Archive,
  Trash2,
  Send,
  Inbox,
  Check,
  RotateCcw,
  X
} from '../../ui/icons';

export const ContactView: React.FC = () => {
  const [messages, setMessages] = useState<ContactMessage[]>(() =>
    adminStorage.getContactMessages()
  );
  const [selectedMessage, setSelectedMessage] = useState<ContactMessage | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusTab, setStatusTab] = useState<'all' | 'unread' | 'replied' | 'archived'>('all');
  const [replyText, setReplyText] = useState('');
  const [isSendingReply, setIsSendingReply] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ContactMessage | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    void adminStorage.syncContactMessagesFromBackend();
  }, []);

  useEffect(() => {
    const handleUpdate = () => {
      const allMsgs = adminStorage.getContactMessages();
      setMessages(allMsgs);
      if (selectedMessage) {
        const updated = allMsgs.find((m) => m.id === selectedMessage.id);
        if (updated) setSelectedMessage(updated);
      }
    };
    window.addEventListener('gymflow:admin-storage-updated', handleUpdate);
    return () => window.removeEventListener('gymflow:admin-storage-updated', handleUpdate);
  }, [selectedMessage]);

  const showToast = (msg: string) => {
    setToast(msg);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('gymflow:admin-toast', { detail: msg }));
    }
    setTimeout(() => setToast(null), 3000);
  };

  const filteredMessages = messages.filter((m) => {
    const matchesSearch =
      m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.message.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesTab = statusTab === 'all' || m.status === statusTab;
    return matchesSearch && matchesTab;
  });

  const unreadCount = messages.filter((m) => m.status === 'unread').length;
  const repliedCount = messages.filter((m) => m.status === 'replied').length;
  const archivedCount = messages.filter((m) => m.status === 'archived').length;

  const handleSelectMessage = (msg: ContactMessage) => {
    setSelectedMessage(msg);
    setReplyText(msg.replyText || '');
    // If it was unread, auto-mark as read or keep unread until interaction
  };

  const handleMarkStatus = (id: string, nextStatus: ContactMessage['status']) => {
    adminStorage.updateContactMessageStatus(id, nextStatus);
    showToast(`Inquiry marked as ${nextStatus}`);
  };

  const executeDeleteMessage = () => {
    if (!deleteTarget) return;
    adminStorage.deleteContactMessage(deleteTarget.id);
    if (selectedMessage?.id === deleteTarget.id) {
      setSelectedMessage(null);
    }
    setDeleteTarget(null);
    showToast('Inquiry deleted');
  };

  const handleSendReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMessage || !replyText.trim()) return;

    setIsSendingReply(true);
    setTimeout(() => {
      adminStorage.updateContactMessageStatus(selectedMessage.id, 'replied', replyText.trim());
      setIsSendingReply(false);
      showToast(`Reply sent to ${selectedMessage.email}`);
    }, 450);
  };

  const getCategoryColor = (cat: ContactMessage['category']) => {
    switch (cat) {
      case 'Enterprise':
        return 'cat-enterprise';
      case 'Support':
        return 'cat-support';
      case 'Feature Request':
        return 'cat-feature';
      case 'Bug Report':
        return 'cat-bug';
      case 'General':
      default:
        return 'cat-general';
    }
  };

  return (
    <div className="admin-view-container">
      {/* Header */}
      <div className="view-header-row">
        <div>
          <h1 className="view-title">Contact Management</h1>
          <p className="view-subtitle">
            Review and respond to inquiries submitted via the GymFlow public website contact form
          </p>
        </div>
      </div>

      {toast && (
        <div className="admin-toast-banner">
          <Check size={16} />
          <span>{toast}</span>
        </div>
      )}

      {/* Tabs Row */}
      <div className="contact-tabs-row">
        <RubberSegment
          value={statusTab}
          onChange={(val) => setStatusTab(val as 'all' | 'unread' | 'replied' | 'archived')}
          size="md"
          radius={12}
          items={[
            {
              value: 'all',
              icon: <Inbox size={14} />,
              label: (
                <>
                  <span>All</span>
                  <span className="rubber-badge">{messages.length}</span>
                </>
              )
            },
            {
              value: 'unread',
              icon: <Mail size={14} />,
              label: (
                <>
                  <span>Unread</span>
                  <span className="rubber-badge">{unreadCount}</span>
                </>
              )
            },
            {
              value: 'replied',
              icon: <Send size={14} />,
              label: (
                <>
                  <span>Replied</span>
                  <span className="rubber-badge">{repliedCount}</span>
                </>
              )
            },
            {
              value: 'archived',
              icon: <Archive size={14} />,
              label: (
                <>
                  <span>Archived</span>
                  <span className="rubber-badge">{archivedCount}</span>
                </>
              )
            }
          ]}
        />

        <div className="search-input-wrap">
          <Search size={15} className="search-icon" />
          <input
            type="text"
            placeholder="Search inquiries..."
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

      {/* 2-Column Split Pane (List Left, Message Detail Right) */}
      <div className="contact-split-pane">
        {/* ── Left Column: Message List ── */}
        <div className="contact-list-panel">
          {filteredMessages.length === 0 ? (
            <div className="contact-empty-state">
              <Inbox size={36} className="text-muted" />
              <p>No contact messages in this folder.</p>
            </div>
          ) : (
            filteredMessages.map((msg) => {
              const isSelected = selectedMessage?.id === msg.id;
              const isUnread = msg.status === 'unread';

              return (
                <div
                  key={msg.id}
                  className={`inquiry-card ${isSelected ? 'selected' : ''} ${
                    isUnread ? 'is-unread' : ''
                  }`}
                  onClick={() => handleSelectMessage(msg)}
                >
                  <div className="inquiry-card-header">
                    <div className="inquiry-sender-row">
                      {isUnread && <span className="unread-dot-badge" />}
                      <span className="inquiry-sender-name">{msg.name}</span>
                    </div>
                    <span className="inquiry-date">{msg.date}</span>
                  </div>

                  <h4 className="inquiry-subject">{msg.subject}</h4>
                  <p className="inquiry-snippet">{msg.message}</p>

                  <div className="inquiry-card-footer">
                    <span className={`category-tag ${getCategoryColor(msg.category)}`}>
                      {msg.category}
                    </span>
                    <span className={`inquiry-status-pill status-${msg.status}`}>
                      {msg.status}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* ── Right Column: Selected Message Details & Reply ── */}
        <div className="contact-detail-panel">
          {selectedMessage ? (
            <div className="detail-card">
              {/* Header Action Bar */}
              <div className="detail-action-bar">
                <div className="detail-left-meta">
                  <span className={`category-tag ${getCategoryColor(selectedMessage.category)}`}>
                    {selectedMessage.category}
                  </span>
                  <span className={`inquiry-status-pill status-${selectedMessage.status}`}>
                    {selectedMessage.status}
                  </span>
                </div>

                <div className="detail-btn-group">
                  {selectedMessage.status === 'unread' ? (
                    <SpecularButton
                      size="xs"
                      radius={10}
                      tint="#ffffff"
                      tintOpacity={0.05}
                      onClick={() => handleMarkStatus(selectedMessage.id, 'replied')}
                      title="Mark as Replied"
                    >
                      <CheckCircle2 size={14} />
                      <span>Mark Read</span>
                    </SpecularButton>
                  ) : (
                    <SpecularButton
                      size="xs"
                      radius={10}
                      tint="#ffffff"
                      tintOpacity={0.05}
                      onClick={() => handleMarkStatus(selectedMessage.id, 'unread')}
                      title="Mark as Unread"
                    >
                      <RotateCcw size={14} />
                      <span>Mark Unread</span>
                    </SpecularButton>
                  )}

                  <SpecularButton
                    size="xs"
                    radius={10}
                    tint="#ffffff"
                    tintOpacity={0.05}
                    onClick={() =>
                      handleMarkStatus(
                        selectedMessage.id,
                        selectedMessage.status === 'archived' ? 'replied' : 'archived'
                      )
                    }
                    title="Archive Message"
                  >
                    <Archive size={14} />
                    <span>
                      {selectedMessage.status === 'archived' ? 'Unarchive' : 'Archive'}
                    </span>
                  </SpecularButton>

                  <SpecularButton
                    size="xs"
                    radius={10}
                    tint="#ef4444"
                    tintOpacity={0.08}
                    lineColor="#f87171"
                    baseColor="#7f1d1d"
                    textColor="#fca5a5"
                    onClick={() => setDeleteTarget(selectedMessage)}
                    title="Delete Message"
                  >
                    <Trash2 size={14} />
                  </SpecularButton>
                </div>
              </div>

              {/* Message Header */}
              <div className="detail-message-header">
                <h2 className="detail-subject">{selectedMessage.subject}</h2>

                <div className="detail-author-row">
                  <div className="author-avatar-circle">
                    {selectedMessage.name.substring(0, 2).toUpperCase()}
                  </div>
                  <div className="author-info">
                    <span className="author-name">{selectedMessage.name}</span>
                    <a
                      href={`mailto:${selectedMessage.email}`}
                      className="author-email-link"
                    >
                      {selectedMessage.email}
                    </a>
                  </div>
                  <span className="detail-timestamp">{selectedMessage.date}</span>
                </div>
              </div>

              {/* Full Message Body */}
              <div className="detail-body-text">
                <p>{selectedMessage.message}</p>
              </div>

              {/* Previous Reply If Exists */}
              {selectedMessage.replyText && (
                <div className="previous-reply-box">
                  <div className="reply-box-header">
                    <CheckCircle2 size={16} className="text-emerald-400" />
                    <span>Official Reply Sent ({selectedMessage.repliedAt})</span>
                  </div>
                  <p>{selectedMessage.replyText}</p>
                </div>
              )}

              {/* Quick Reply Form */}
              <form onSubmit={handleSendReply} className="reply-form">
                <div className="reply-header-label">
                  <Send size={14} className="text-purple-400" />
                  <span>Send Direct Reply to {selectedMessage.email}</span>
                </div>
                <textarea
                  rows={4}
                  required
                  placeholder="Type your response to the athlete or gym manager..."
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  className="reply-textarea"
                />
                <div className="reply-form-footer">
                  <span className="reply-helper-text">
                    Replies are logged and automatically marked as "Replied".
                  </span>
                  <SpecularButton
                    type="submit"
                    size="sm"
                    radius={14}
                    tint="#ffffff"
                    tintOpacity={0.11}
                    blur={12}
                    lineColor="#ffffff"
                    baseColor="#71717a"
                    intensity={1.15}
                    disabled={isSendingReply || !replyText.trim()}
                  >
                    {isSendingReply ? (
                      <span>Sending Reply...</span>
                    ) : (
                      <>
                        <Send size={15} />
                        <span>Send Response</span>
                      </>
                    )}
                  </SpecularButton>
                </div>
              </form>
            </div>
          ) : (
            <div className="detail-placeholder">
              <Mail size={48} className="placeholder-icon" />
              <h3>Select an Inquiry</h3>
              <p>Choose an incoming message from the list on the left to inspect and reply.</p>
            </div>
          )}
        </div>
      </div>

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title={`Delete inquiry from ${deleteTarget?.name || 'sender'}?`}
        confirmLabel="Delete"
        tone="danger"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={executeDeleteMessage}
      />
    </div>
  );
};

export default ContactView;
