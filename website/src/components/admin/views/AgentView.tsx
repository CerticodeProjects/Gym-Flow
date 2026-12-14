import React, { useState, useRef, useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import PromptBar, {
  type PromptBarSendOptions,
  type PromptBarSource,
  type PromptBarCommand,
  type PromptBarModel
} from '../agent/PromptBar';
import Prism from '../agent/Prism';
import SpecularButton from '../SpecularButton';
import type { AdminTab } from '../AdminSidebar';
import {
  adminStorage,
  type TestimonialItem,
  type ContactMessage
} from '../../../services/adminStorage';
import {
  askAdminAgent,
  draftInquiryReplyWithGemini,
  executeAdminAction,
  type AgentAction,
  type ThinkingStep
} from '../../../services/adminAgentService';
import './AgentView.css';
import {
  MessageSquare,
  Mail,
  RotateCcw,
  CheckCircle2,
  ArrowUpRight,
  Sparkles,
  Check,
  ChevronRight,
  X,
  Star,
  Send,
  ListChecks,
  Loader2,
  ThumbsUp
} from '../../ui/icons';

type WorkerPanelKind = 'pending_testimonials' | 'unread_contacts' | 'all_contacts';

interface ChatMessage {
  id: string;
  sender: 'user' | 'agent';
  text: string;
  timestamp: string;
  model?: string;
  provider?: 'gemini' | 'local-fallback';
  effort?: string;
  attachments?: string[];
  actions?: AgentAction[];
  executedSummaries?: string[];
  thinkingSteps?: ThinkingStep[];
  thinkingDurationMs?: number;
  workerPanel?: {
    kind: WorkerPanelKind;
    itemIds: string[];
  };
}

function ThinkingStepsList({ steps }: { steps: ThinkingStep[] }) {
  return (
    <ol className="agent-thinking-steps">
      {steps.map((step) => (
        <li key={step.id} className={`agent-thinking-step is-${step.status}`}>
          <span className="agent-thinking-step-icon" aria-hidden="true">
            {step.status === 'done' ? (
              <CheckCircle2 size={14} strokeWidth={1.9} />
            ) : step.status === 'active' ? (
              <span className="agent-thinking-grid-dots">
                <i />
                <i />
                <i />
                <i />
              </span>
            ) : (
              <span className="agent-thinking-step-ring" />
            )}
          </span>
          <span className="agent-thinking-step-label">{step.label}</span>
        </li>
      ))}
    </ol>
  );
}

interface AgentViewProps {
  onNavigateTab?: (tab: AdminTab) => void;
}

const GYMFLOW_SOURCES: PromptBarSource[] = [
  { key: 'lifters', name: 'Lifters Database', description: 'Registered mobile athletes & goals' },
  { key: 'reviews', name: 'Reviews Stream', description: 'Pending and approved testimonials' },
  { key: 'inquiries', name: 'Support Inbox', description: 'Contact Us submissions & unread mail' },
  { key: 'chatbot', name: 'Chatbot Analytics', description: 'Most frequent visitor questions & topics' }
];

const GYMFLOW_COMMANDS: PromptBarCommand[] = [
  { key: 'today', name: '/today', description: "Summarize what's new today across GymFlow" },
  { key: 'reviews', name: '/reviews', description: 'Check pending testimonials & moderate inline' },
  { key: 'inbox', name: '/inbox', description: 'Check unread Contact Us inquiries & reply inline' },
  { key: 'faq', name: '/faq', description: 'Report top website chatbot questions & topics' },
  { key: 'users', name: '/users', description: 'Check how many new users joined today' }
];

const GEMINI_MODELS: PromptBarModel[] = [
  { key: 'gemini-3.1-flash-lite', name: 'Gemini 3.1 Lite', tag: 'Fast' },
  { key: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash', tag: 'Balanced' },
  { key: 'gemini-2.0-flash', name: 'Gemini 2.0 Flash', tag: 'Classic' }
];

const AGENT_CHAT_STORAGE_KEY = 'gymflow_admin_agent_chat_v1';

const loadSavedChat = (): ChatMessage[] => {
  if (typeof window === 'undefined') return [];
  try {
    const raw = sessionStorage.getItem(AGENT_CHAT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(-40) : [];
  } catch {
    return [];
  }
};

export const AgentView: React.FC<AgentViewProps> = ({ onNavigateTab }) => {
  const reduceMotion = useReducedMotion();
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadSavedChat());
  const [busy, setBusy] = useState(false);
  const [liveThinkingSteps, setLiveThinkingSteps] = useState<ThinkingStep[]>([]);
  const [thinkingElapsedSec, setThinkingElapsedSec] = useState(0);

  useEffect(() => {
    if (!busy) {
      setThinkingElapsedSec(0);
      return undefined;
    }
    const started = Date.now();
    const timer = window.setInterval(() => {
      setThinkingElapsedSec(Math.floor((Date.now() - started) / 1000));
    }, 500);
    return () => window.clearInterval(timer);
  }, [busy]);
  const [testimonials, setTestimonials] = useState<TestimonialItem[]>(() =>
    adminStorage.getTestimonials()
  );
  const [contacts, setContacts] = useState<ContactMessage[]>(() =>
    adminStorage.getContactMessages()
  );

  // Per-inquiry inline reply state
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [openReplyIds, setOpenReplyIds] = useState<Record<string, boolean>>({});
  const [draftingIds, setDraftingIds] = useState<Record<string, boolean>>({});

  const viewportRef = useRef<HTMLDivElement>(null);
  const activeRequestIdRef = useRef(0);

  // Persist active conversation across Admin tab switches in this browser session
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      if (messages.length === 0) {
        sessionStorage.removeItem(AGENT_CHAT_STORAGE_KEY);
      } else {
        sessionStorage.setItem(AGENT_CHAT_STORAGE_KEY, JSON.stringify(messages.slice(-40)));
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [messages]);

  // Sync real live testimonials & contacts whenever adminStorage updates
  useEffect(() => {
    void adminStorage.syncUsersFromBackend();
    void adminStorage.syncTestimonialsFromBackend();
    const syncData = () => {
      setTestimonials(adminStorage.getTestimonials());
      setContacts(adminStorage.getContactMessages());
    };
    window.addEventListener('gymflow:admin-storage-updated', syncData);
    return () => window.removeEventListener('gymflow:admin-storage-updated', syncData);
  }, []);

  const scrollToBottom = (smooth = true) => {
    const el = viewportRef.current;
    if (!el) return;
    el.scrollTo({
      top: el.scrollHeight,
      behavior: smooth ? 'smooth' : 'auto'
    });
  };

  useEffect(() => {
    const timer = setTimeout(() => scrollToBottom(messages.length > 1), 60);
    return () => clearTimeout(timer);
  }, [messages, busy]);

  const appendWorkerPanelMessage = (kind: WorkerPanelKind) => {
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    if (kind === 'pending_testimonials') {
      const pending = adminStorage.getTestimonials().filter((t) => t.status === 'pending');
      if (pending.length === 0) {
        setMessages((prev) => [
          ...prev,
          {
            id: `agent-empty-rev-${Date.now()}`,
            sender: 'agent',
            text: 'All pending testimonials have already been processed — 0 pending reviews remaining.',
            timestamp: time,
            model: 'Worker Panel',
            provider: 'gemini'
          }
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `agent-panel-rev-${Date.now()}`,
          sender: 'agent',
          text:
            pending.length === 1
              ? 'Here is the 1 pending testimonial. Approve it (goes live immediately on the website) or decline it:'
              : `Here are all ${pending.length} pending testimonials. Pick which ones to approve (goes live immediately on the website) or decline:`,
          timestamp: time,
          model: 'Testimonials Worker',
          provider: 'gemini',
          workerPanel: {
            kind: 'pending_testimonials',
            itemIds: pending.map((t) => t.id)
          }
        }
      ]);
      return;
    }

    const allContacts = adminStorage.getContactMessages();
    const targetList =
      kind === 'unread_contacts'
        ? allContacts.filter((c) => c.status === 'unread')
        : allContacts;

    if (targetList.length === 0) {
      setMessages((prev) => [
        ...prev,
        {
          id: `agent-empty-cnt-${Date.now()}`,
          sender: 'agent',
          text:
            kind === 'unread_contacts'
              ? 'Your Contact Us inbox is clear — 0 unread inquiries remaining.'
              : 'There are currently 0 Contact Us inquiries.',
          timestamp: time,
          model: 'Worker Panel',
          provider: 'gemini'
        }
      ]);
      return;
    }

    setMessages((prev) => [
      ...prev,
      {
        id: `agent-panel-cnt-${Date.now()}`,
        sender: 'agent',
        text:
          targetList.length === 1
            ? `Here is 1 ${kind === 'unread_contacts' ? 'unread ' : ''}Contact Us inquiry. You can type a reply, click AI Draft to have Gemini write one, or mark it read right here:`
            : `Here are ${targetList.length} ${kind === 'unread_contacts' ? 'unread ' : ''}Contact Us inquiries. You can type a reply, click AI Draft to have Gemini write one, or mark them read right here:`,
        timestamp: time,
        model: 'Inbox Worker',
        provider: 'gemini',
        workerPanel: {
          kind,
          itemIds: targetList.map((c) => c.id)
        }
      }
    ]);
  };

  const handleSend = async (rawText: string, options: PromptBarSendOptions) => {
    const text = rawText.trim();
    if (!text) return;

    const reqId = ++activeRequestIdRef.current;
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text,
      timestamp: time,
      model: options.model?.name || GEMINI_MODELS[0].name,
      effort: options.effort,
      attachments: options.attachments
    };

    const historyPayload = messages.slice(-10).map((m) => ({
      role: m.sender === 'user' ? ('user' as const) : ('assistant' as const),
      content: m.text
    }));

    setMessages((prev) => [...prev, userMsg]);
    setBusy(true);
    setLiveThinkingSteps([]);

    const lower = text.toLowerCase();
    const expandedPrompt =
      lower === '/today'
        ? "What's new today? Summarize new users today, pending testimonials, unread Contact Us inquiries, and top chatbot questions."
        : lower === '/reviews'
          ? 'How many pending testimonials do we have right now?'
          : lower === '/inbox'
            ? 'How many unread Contact Us inquiries do we have right now?'
            : lower === '/faq'
              ? 'What are the most frequently asked questions and trending topics in our website chatbot?'
              : lower === '/users'
                ? 'How many new users joined today and how many total users do we have?'
                : text;

    try {
      const response = await askAdminAgent({
        mode: 'chat',
        prompt: expandedPrompt,
        modelKey: options.model?.key || GEMINI_MODELS[0].key,
        effort: options.effort || 'Medium',
        history: historyPayload,
        onNavigateTab,
        onProgress: (steps) => {
          if (reqId === activeRequestIdRef.current) {
            setLiveThinkingSteps(steps);
          }
        }
      });

      if (reqId !== activeRequestIdRef.current) return;

      setTestimonials(adminStorage.getTestimonials());
      setContacts(adminStorage.getContactMessages());

      const agentMsg: ChatMessage = {
        id: `agent-${Date.now()}`,
        sender: 'agent',
        text: response.reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        model: response.modelUsed,
        provider: response.provider,
        actions: response.actions,
        executedSummaries: response.executedSummaries,
        thinkingSteps: response.thinkingSteps,
        thinkingDurationMs: response.thinkingDurationMs
      };
      setMessages((prev) => [...prev, agentMsg]);
    } finally {
      if (reqId === activeRequestIdRef.current) {
        setBusy(false);
        setLiveThinkingSteps([]);
      }
    }
  };

  const handleActionClick = (msgId: string, actionIndex: number, action: AgentAction) => {
    if (action.executed) return;

    // Two-step worker panel expansion buttons
    if (
      action.type === 'show_pending_testimonials' ||
      action.type === 'show_unread_contacts' ||
      action.type === 'show_all_contacts'
    ) {
      const kindMap: Record<string, WorkerPanelKind> = {
        show_pending_testimonials: 'pending_testimonials',
        show_unread_contacts: 'unread_contacts',
        show_all_contacts: 'all_contacts'
      };
      appendWorkerPanelMessage(kindMap[action.type]);
      setMessages((prev) =>
        prev.map((m) => {
          if (m.id !== msgId || !m.actions) return m;
          return {
            ...m,
            actions: m.actions.map((a, idx) =>
              idx === actionIndex ? { ...a, executed: true } : a
            )
          };
        })
      );
      return;
    }

    const result = executeAdminAction(action, onNavigateTab);
    setTestimonials(adminStorage.getTestimonials());
    setContacts(adminStorage.getContactMessages());

    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== msgId || !m.actions) return m;
        const nextActions = m.actions.map((a, idx) =>
          idx === actionIndex ? { ...a, executed: result.ok } : a
        );
        const nextExecuted = result.ok
          ? [...(m.executedSummaries || []), result.summary]
          : m.executedSummaries;
        return { ...m, actions: nextActions, executedSummaries: nextExecuted };
      })
    );
  };

  // Inline Testimonial Worker Actions
  const handleInlineApprove = (item: TestimonialItem) => {
    executeAdminAction({
      type: 'approve_testimonial',
      label: `Approve ${item.name}`,
      targetId: item.id
    });
    setTestimonials(adminStorage.getTestimonials());
  };

  const handleInlineDecline = (item: TestimonialItem) => {
    executeAdminAction({
      type: 'reject_testimonial',
      label: `Decline ${item.name}`,
      targetId: item.id
    });
    setTestimonials(adminStorage.getTestimonials());
  };

  const handleInlineApproveAll = (ids: string[]) => {
    const pendingInPanel = testimonials.filter(
      (t) => ids.includes(t.id) && t.status === 'pending'
    );
    pendingInPanel.forEach((t) => adminStorage.approveTestimonial(t.id));
    setTestimonials(adminStorage.getTestimonials());
    if (pendingInPanel.length > 0 && typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('gymflow:admin-toast', {
          detail: `Approved all ${pendingInPanel.length} pending testimonial${pendingInPanel.length > 1 ? 's' : ''}`
        })
      );
    }
  };

  const handleInlineUndoTestimonial = (item: TestimonialItem) => {
    adminStorage.setTestimonialPending(item.id);
    setTestimonials(adminStorage.getTestimonials());
  };

  const handleInlineReopenContact = (inquiry: ContactMessage) => {
    adminStorage.updateContactMessageStatus(inquiry.id, 'unread');
    setContacts(adminStorage.getContactMessages());
  };

  // Inline Contact Us Worker Actions
  const handleAiDraftReply = async (inquiry: ContactMessage) => {
    setOpenReplyIds((prev) => ({ ...prev, [inquiry.id]: true }));
    setDraftingIds((prev) => ({ ...prev, [inquiry.id]: true }));
    setTimeout(() => scrollToBottom(true), 60);
    try {
      const draft = await draftInquiryReplyWithGemini(inquiry);
      setReplyDrafts((prev) => ({ ...prev, [inquiry.id]: draft }));
    } finally {
      setDraftingIds((prev) => ({ ...prev, [inquiry.id]: false }));
    }
  };

  const handleSendInlineReply = (inquiry: ContactMessage) => {
    const replyText = (replyDrafts[inquiry.id] || '').trim();
    if (!replyText) return;
    executeAdminAction({
      type: 'reply_contact',
      label: `Reply to ${inquiry.name}`,
      targetId: inquiry.id,
      replyText
    });
    setContacts(adminStorage.getContactMessages());
    setOpenReplyIds((prev) => ({ ...prev, [inquiry.id]: false }));
  };

  const handleInlineMarkRead = (inquiry: ContactMessage) => {
    executeAdminAction({
      type: 'mark_contact_read',
      label: `Mark ${inquiry.name} Read`,
      targetId: inquiry.id
    });
    setContacts(adminStorage.getContactMessages());
    setOpenReplyIds((prev) => ({ ...prev, [inquiry.id]: false }));
  };

  const handleClearChat = () => {
    activeRequestIdRef.current += 1;
    setBusy(false);
    setLiveThinkingSteps([]);
    setMessages([]);
    setOpenReplyIds({});
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem(AGENT_CHAT_STORAGE_KEY);
    }
  };

  const handleStop = () => {
    activeRequestIdRef.current += 1;
    setBusy(false);
    setLiveThinkingSteps([]);
  };

  const isStarterEmpty = messages.length === 0 && !busy;
  const smoothEase = [0.22, 1, 0.36, 1] as const;

  return (
    <div className={`admin-view-container agent-view-container${isStarterEmpty ? ' is-starter' : ' is-chat'}`}>
      {/* ─── WebGL Raymarching Prism Background ─── */}
      <div className="agent-prism-bg" aria-hidden="true">
        <Prism
          animationType="3drotate"
          glow={1.2}
          noise={0.08}
          scale={3.8}
          colorFrequency={1.2}
          saturation={1.4}
          timeScale={0.4}
          interactive={true}
          hoverStrength={2.0}
          inertia={0.06}
          resolution={0.7}
          intro={false}
          offset={{ x: 0, y: -40 }}
        />
        <div className="agent-prism-vignette" />
      </div>

      {/* ─── Pinned Top-Right New Chat Action (Visible in Active Chat) ─── */}
      <AnimatePresence>
        {!isStarterEmpty && (
          <motion.div
            key="agent-top-strip"
            className="agent-top-strip"
            initial={reduceMotion ? false : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.24, ease: smoothEase }}
          >
            <SpecularButton
              size="xs"
              radius={999}
              tint="#ffffff"
              tintOpacity={0.06}
              blur={12}
              className="cursor-target"
              onClick={handleClearChat}
              title="Start a fresh conversation"
            >
              <RotateCcw size={12} />
              <span>New Chat</span>
            </SpecularButton>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ─── Conversation Stage Viewport ─── */}
      <div
        className={`agent-chat-viewport${isStarterEmpty ? ' is-empty' : ' has-messages'}`}
        ref={viewportRef}
      >
        <AnimatePresence mode="wait" initial={false}>
          {isStarterEmpty ? (
            <motion.div
              key="starter-hero"
              className="agent-hero-card"
              initial={reduceMotion ? false : { opacity: 0, y: 10, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -10, scale: 0.985 }}
              transition={{ duration: 0.22, ease: smoothEase }}
            >
              <h2 className="agent-hero-title">How can GymFlow Agent assist you?</h2>
              <p className="agent-hero-subtitle">
                Ask what&apos;s new today, type <strong>/</strong> for instant commands, or use <strong>@</strong> to pull live telemetry for users, testimonials, and Contact Us inquiries.
              </p>
            </motion.div>
          ) : (
            <motion.div
              key="messages-stage"
              className="agent-messages-list"
              initial={reduceMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={reduceMotion ? undefined : { opacity: 0 }}
              transition={{ duration: 0.2, ease: smoothEase }}
            >
              <AnimatePresence initial={false}>
                {messages.map((msg) => (
                  <motion.div
                    key={msg.id}
                    className={`agent-message-bubble ${msg.sender === 'user' ? 'user' : 'agent'}`}
                    initial={
                      reduceMotion
                        ? false
                        : {
                            opacity: 0,
                            y: 14,
                            scale: 0.985
                          }
                    }
                    animate={{
                      opacity: 1,
                      y: 0,
                      scale: 1
                    }}
                    exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
                    transition={{
                      duration: msg.sender === 'user' ? 0.28 : 0.36,
                      ease: smoothEase
                    }}
                  >
                    {msg.sender === 'user' ? (
                      <div className="agent-user-stack">
                        <div className="agent-user-pill">
                          {msg.attachments && msg.attachments.length > 0 && (
                            <div className="text-xs text-purple-300 mb-1 opacity-75">
                              📎 {msg.attachments.join(', ')}
                            </div>
                          )}
                          <div>{msg.text}</div>
                        </div>
                        <span className="agent-user-time">{msg.timestamp}</span>
                      </div>
                    ) : (
                      <div className="agent-response-stack">
                        <div className="agent-response-content">
                          <div className="agent-response-body">{msg.text}</div>

                    {/* ─── Inline Pending Testimonials Worker Panel ─── */}
                    {msg.workerPanel?.kind === 'pending_testimonials' && (() => {
                      const panelItems = msg.workerPanel.itemIds
                        .map((id) => testimonials.find((t) => t.id === id))
                        .filter(Boolean) as TestimonialItem[];
                      const remainingPending = panelItems.filter(
                        (t) => t.status === 'pending'
                      ).length;

                      return (
                        <div className="agent-worker-panel">
                          <div className="agent-worker-panel-head">
                            <span className="agent-worker-panel-title">
                              <ThumbsUp size={13} />
                              Pending Testimonials ({remainingPending} remaining)
                            </span>
                            {remainingPending > 1 && (
                              <button
                                type="button"
                                className="agent-worker-bulk-btn cursor-target"
                                onClick={() => handleInlineApproveAll(msg.workerPanel!.itemIds)}
                              >
                                <Check size={12} />
                                <span>Approve All ({remainingPending})</span>
                              </button>
                            )}
                          </div>

                          <div className="agent-worker-cards">
                            {panelItems.map((item) => (
                              <div
                                key={item.id}
                                className={`agent-worker-card status-${item.status}`}
                              >
                                <div className="agent-worker-card-top">
                                  <div className="agent-worker-author">
                                    {item.avatarUrl ? (
                                      <img
                                        src={item.avatarUrl}
                                        alt={item.name}
                                        className="agent-worker-avatar"
                                        referrerPolicy="no-referrer"
                                        style={{ objectFit: 'cover' }}
                                      />
                                    ) : (
                                      <span
                                        className="agent-worker-avatar"
                                        style={{ background: item.avatarBg }}
                                      >
                                        {item.avatarText}
                                      </span>
                                    )}
                                    <div>
                                      <div className="agent-worker-name">{item.name}</div>
                                      <div className="agent-worker-sub">
                                        {item.handle} • {item.role} • {item.createdAt}
                                      </div>
                                    </div>
                                  </div>

                                  <div className="agent-worker-stars" aria-label={`${item.rating} stars`}>
                                    {Array.from({ length: 5 }).map((_, i) => (
                                      <Star
                                        key={i}
                                        size={12}
                                        className={
                                          i < item.rating ? 'is-filled' : 'is-empty'
                                        }
                                      />
                                    ))}
                                  </div>
                                </div>

                                <p className="agent-worker-quote">"{item.quote}"</p>

                                <div className="agent-worker-card-footer">
                                  {item.status === 'pending' ? (
                                    <div className="agent-worker-btn-row">
                                      <button
                                        type="button"
                                        className="agent-worker-btn approve cursor-target"
                                        onClick={() => handleInlineApprove(item)}
                                      >
                                        <Check size={13} />
                                        <span>Approve</span>
                                      </button>
                                      <button
                                        type="button"
                                        className="agent-worker-btn decline cursor-target"
                                        onClick={() => handleInlineDecline(item)}
                                      >
                                        <X size={13} />
                                        <span>Decline</span>
                                      </button>
                                    </div>
                                  ) : (
                                    <div className="agent-worker-decision-row">
                                      {item.status === 'approved' ? (
                                        <span className="agent-worker-decision approved">
                                          <CheckCircle2 size={13} />
                                          Approved &amp; Live on Website
                                        </span>
                                      ) : (
                                        <span className="agent-worker-decision declined">
                                          <X size={13} />
                                          Declined
                                        </span>
                                      )}
                                      <button
                                        type="button"
                                        className="agent-worker-undo-btn"
                                        onClick={() => handleInlineUndoTestimonial(item)}
                                      >
                                        <RotateCcw size={11} />
                                        <span>Undo</span>
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })()}

                    {/* ─── Inline Contact Us Inquiries Worker Panel ─── */}
                    {(msg.workerPanel?.kind === 'unread_contacts' ||
                      msg.workerPanel?.kind === 'all_contacts') && (() => {
                      const panelContacts = msg.workerPanel.itemIds
                        .map((id) => contacts.find((c) => c.id === id))
                        .filter(Boolean) as ContactMessage[];
                      const remainingUnread = panelContacts.filter(
                        (c) => c.status === 'unread'
                      ).length;

                      return (
                        <div className="agent-worker-panel">
                          <div className="agent-worker-panel-head">
                            <span className="agent-worker-panel-title">
                              <Mail size={13} />
                              Contact Us Inquiries ({remainingUnread} unread)
                            </span>
                          </div>

                          <div className="agent-worker-cards">
                            {panelContacts.map((inq) => {
                              const isReplying = !!openReplyIds[inq.id];
                              const isDrafting = !!draftingIds[inq.id];
                              const draftValue = replyDrafts[inq.id] || '';

                              return (
                                <div
                                  key={inq.id}
                                  className={`agent-worker-card status-${inq.status}`}
                                >
                                  <div className="agent-worker-card-top">
                                    <div className="agent-worker-author">
                                      <span className="agent-worker-avatar contact">
                                        {inq.name.slice(0, 2).toUpperCase()}
                                      </span>
                                      <div>
                                        <div className="agent-worker-name">{inq.name}</div>
                                        <div className="agent-worker-sub">
                                          {inq.email} • {inq.date}
                                        </div>
                                      </div>
                                    </div>

                                    <span className="agent-worker-cat-pill">
                                      {inq.category}
                                    </span>
                                  </div>

                                  <div className="agent-worker-subject">{inq.subject}</div>
                                  <p className="agent-worker-quote">{inq.message}</p>

                                  {inq.replyText && (
                                    <div className="agent-worker-sent-reply">
                                      <CheckCircle2 size={12} />
                                      <span>Sent reply: "{inq.replyText}"</span>
                                    </div>
                                  )}

                                  {isReplying && inq.status !== 'replied' && (
                                    <div className="agent-worker-reply-box">
                                      <textarea
                                        rows={3}
                                        autoFocus
                                        className="agent-worker-reply-textarea"
                                        placeholder={`Write a reply to ${inq.name}... (Ctrl+Enter to send)`}
                                        value={draftValue}
                                        onChange={(e) =>
                                          setReplyDrafts((prev) => ({
                                            ...prev,
                                            [inq.id]: e.target.value
                                          }))
                                        }
                                        onKeyDown={(e) => {
                                          if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && draftValue.trim()) {
                                            e.preventDefault();
                                            handleSendInlineReply(inq);
                                          }
                                        }}
                                      />
                                      <div className="agent-worker-reply-actions-split">
                                        <button
                                          type="button"
                                          className="agent-worker-btn secondary cursor-target"
                                          onClick={() => handleInlineMarkRead(inq)}
                                        >
                                          <Check size={12} />
                                          <span>Mark Read</span>
                                        </button>

                                        <div className="agent-worker-reply-actions">
                                          <button
                                            type="button"
                                            className="agent-worker-btn secondary cursor-target"
                                            onClick={() =>
                                              setOpenReplyIds((prev) => ({
                                                ...prev,
                                                [inq.id]: false
                                              }))
                                            }
                                          >
                                            <span>Cancel</span>
                                          </button>

                                          <button
                                            type="button"
                                            className="agent-worker-btn secondary cursor-target"
                                            disabled={isDrafting}
                                            onClick={() => void handleAiDraftReply(inq)}
                                          >
                                            {isDrafting ? (
                                              <Loader2 size={12} className="animate-spin" />
                                            ) : (
                                              <Sparkles size={12} />
                                            )}
                                            <span>
                                              {isDrafting
                                                ? 'Drafting...'
                                                : draftValue.trim()
                                                  ? 'Regenerate'
                                                  : 'AI Draft'}
                                            </span>
                                          </button>

                                          <button
                                            type="button"
                                            className="agent-worker-btn approve cursor-target"
                                            disabled={!draftValue.trim()}
                                            onClick={() => handleSendInlineReply(inq)}
                                          >
                                            <Send size={12} />
                                            <span>Send Reply</span>
                                          </button>
                                        </div>
                                      </div>
                                    </div>
                                  )}

                                  {(!isReplying || inq.status !== 'unread') && (
                                    <div className="agent-worker-card-footer">
                                      {inq.status === 'unread' ? (
                                        <div className="agent-worker-btn-row">
                                          <button
                                            type="button"
                                            className="agent-worker-btn primary cursor-target"
                                            onClick={() => {
                                              setOpenReplyIds((prev) => ({
                                                ...prev,
                                                [inq.id]: true
                                              }));
                                              setTimeout(() => scrollToBottom(true), 60);
                                            }}
                                          >
                                            <MessageSquare size={12} />
                                            <span>Reply</span>
                                          </button>

                                          <button
                                            type="button"
                                            className="agent-worker-btn secondary cursor-target"
                                            disabled={isDrafting}
                                            onClick={() => void handleAiDraftReply(inq)}
                                          >
                                            {isDrafting ? (
                                              <Loader2 size={12} className="animate-spin" />
                                            ) : (
                                              <Sparkles size={12} />
                                            )}
                                            <span>{isDrafting ? 'Drafting...' : 'AI Draft'}</span>
                                          </button>

                                          <button
                                            type="button"
                                            className="agent-worker-btn secondary cursor-target"
                                            onClick={() => handleInlineMarkRead(inq)}
                                          >
                                            <Check size={12} />
                                            <span>Mark Read</span>
                                          </button>
                                        </div>
                                      ) : (
                                        <div className="agent-worker-decision-row">
                                          <span className="agent-worker-decision approved">
                                            <CheckCircle2 size={13} />
                                            {inq.status === 'replied' ? 'Replied' : 'Marked Read'}
                                          </span>
                                          {inq.status === 'archived' && (
                                            <button
                                              type="button"
                                              className="agent-worker-undo-btn"
                                              onClick={() => handleInlineReopenContact(inq)}
                                            >
                                              <RotateCcw size={11} />
                                              <span>Reopen</span>
                                            </button>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Executed Action Confirmations */}
                    {msg.executedSummaries && msg.executedSummaries.length > 0 && (
                      <div className="agent-executed-list">
                        {msg.executedSummaries.map((summary, i) => (
                          <div key={i} className="agent-executed-pill">
                            <CheckCircle2 size={13} />
                            <span>{summary}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    </div>

                    {/* Interactive Worker Buttons Outside & Below the Conversation Box */}
                    {msg.actions && msg.actions.length > 0 && (
                      <motion.div
                        className="agent-action-chips"
                        initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.28, delay: 0.14, ease: smoothEase }}
                      >
                        {msg.actions.map((act, idx) => {
                          const isExpandBtn =
                            act.type === 'show_pending_testimonials' ||
                            act.type === 'show_unread_contacts' ||
                            act.type === 'show_all_contacts';
                          return (
                            <button
                              key={`${act.type}-${idx}`}
                              type="button"
                              disabled={act.executed}
                              className={`agent-action-chip cursor-target${isExpandBtn ? ' is-primary-worker' : ''}${act.executed ? ' is-done' : ''}`}
                              onClick={() => handleActionClick(msg.id, idx, act)}
                            >
                              {act.executed ? (
                                <Check size={13} />
                              ) : isExpandBtn ? (
                                <ListChecks size={13} />
                              ) : (
                                <ArrowUpRight size={13} />
                              )}
                              <span>
                                {act.executed
                                  ? isExpandBtn
                                    ? `${act.label} (Shown)`
                                    : `${act.label} (Done)`
                                  : act.label}
                              </span>
                            </button>
                          );
                        })}
                      </motion.div>
                    )}
                  </div>
                )}
                  </motion.div>
                ))}
              </AnimatePresence>

              <AnimatePresence>
                {busy && (() => {
                  const activeStep = liveThinkingSteps.find((s) => s.status === 'active');
                  const statusSummary =
                    activeStep?.detail || activeStep?.label || 'Preparing Gemini response';
                  const elapsedLabel =
                    thinkingElapsedSec >= 60
                      ? `${Math.floor(thinkingElapsedSec / 60)}m ${thinkingElapsedSec % 60}s`
                      : `${thinkingElapsedSec}s`;

                  return (
                    <motion.div
                      key="agent-thinking-bubble"
                      className="agent-message-bubble agent"
                      initial={reduceMotion ? false : { opacity: 0, y: 12, scale: 0.985 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={reduceMotion ? undefined : { opacity: 0, y: -6, scale: 0.985 }}
                      transition={{ duration: 0.24, ease: smoothEase }}
                    >
                      <div className="agent-thinking-wrap">
                        {liveThinkingSteps.length > 0 && (
                          <div className="agent-thinking-card">
                            <ThinkingStepsList steps={liveThinkingSteps} />
                          </div>
                        )}
                        <div className="agent-thinking-status-line">
                          <span className="agent-thinking-status-text">{statusSummary}</span>
                          <span className="agent-thinking-status-time">
                            {elapsedLabel}
                            <ChevronRight size={12} strokeWidth={2} />
                          </span>
                        </div>
                      </div>
                    </motion.div>
                  );
                })()}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ─── Centered Docked Prompt Bar ─── */}
      <div className="agent-promptbar-dock">
        <PromptBar
          placeholder="Ask 'What's new today?', 'How many pending testimonials?', or type / ..."
          sources={GYMFLOW_SOURCES}
          commands={GYMFLOW_COMMANDS}
          models={[]}
          defaultModel="gemini-3.1-flash-lite"
          efforts={[]}
          defaultEffort="Medium"
          busy={busy}
          onSend={handleSend}
          onStop={handleStop}
          width={740}
        />
      </div>
    </div>
  );
};

export default AgentView;
