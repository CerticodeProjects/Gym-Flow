import { adminStorage, type ContactMessage } from './adminStorage';
import { apiUrl } from './apiConfig';
import type { AdminTab } from '../components/admin/AdminSidebar';

export type AgentActionType =
  | 'show_pending_testimonials'
  | 'show_unread_contacts'
  | 'show_all_contacts'
  | 'approve_testimonial'
  | 'reject_testimonial'
  | 'approve_all_pending'
  | 'mark_contact_read'
  | 'mark_all_contacts_read'
  | 'archive_contact'
  | 'reply_contact'
  | 'toggle_user_status'
  | 'navigate_tab'
  | 'mark_briefing_seen';

export interface AgentAction {
  type: AgentActionType;
  label: string;
  targetId?: string;
  tab?: AdminTab;
  replyText?: string;
  autoExecute?: boolean;
  executed?: boolean;
}

export interface AdminTelemetrySnapshot {
  generatedAt: string;
  today: {
    dateIso: string;
    dateFormatted: string;
    newUsersTodayCount: number;
    newUsersTodayNames: string[];
    newTestimonialsTodayCount: number;
    newContactsTodayCount: number;
    chatbotQuestionsTodayCount: number;
  };
  delta: {
    isFirstVisit: boolean;
    lastVisitedAt: string | null;
    newUsersCount: number;
    newUsersNames: string[];
    newTestimonialsCount: number;
    newContactsCount: number;
    newChatbotQuestionsCount: number;
    totalNewCount: number;
  };
  users: {
    total: number;
    athletesCount: number;
    active: number;
    suspended: number;
    avgDaysPerWeek: number;
    trainingStyles: Record<string, number>;
    fitnessGoals: Record<string, number>;
    roster: Array<{
      id: string;
      name: string;
      email: string;
      status: string;
      trainingType: string;
      fitnessGoal: string;
      daysPerWeek: number;
      joinedDate: string;
    }>;
  };
  testimonials: {
    total: number;
    pending: number;
    approved: number;
    rejected: number;
    averageRating: number;
    pendingItems: Array<{
      id: string;
      name: string;
      handle: string;
      rating: number;
      quote: string;
      createdAt: string;
    }>;
  };
  contacts: {
    total: number;
    unread: number;
    replied: number;
    archived: number;
    categories: Record<string, number>;
    unreadItems: Array<{
      id: string;
      name: string;
      email: string;
      category: string;
      subject: string;
      message: string;
      date: string;
    }>;
  };
  chatbot: {
    totalQuestions: number;
    topQuestions: Array<{ question: string; count: number; topic: string }>;
    topTopics: Array<{ topic: string; count: number }>;
    recentQuestions: Array<{ question: string; topic: string; askedAt: string }>;
  };
}

export interface ThinkingStep {
  id: string;
  label: string;
  detail?: string;
  status: 'pending' | 'active' | 'done';
}

export interface AgentHistoryEntry {
  role: 'user' | 'assistant';
  content: string;
}

export interface AdminAgentResponse {
  reply: string;
  actions: AgentAction[];
  provider: 'gemini' | 'local-fallback';
  modelUsed: string;
  telemetry: AdminTelemetrySnapshot;
  executedSummaries: string[];
  thinkingSteps: ThinkingStep[];
  thinkingDurationMs: number;
}

const ADMIN_AGENT_API_URL = apiUrl('/admin/agent');

function emitAdminToast(message: string) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('gymflow:admin-toast', { detail: message }));
  }
}

function getTodayDateMatchers(): { iso: string; formatted: string } {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const iso = `${year}-${month}-${day}`;
  const formatted = now.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  });
  return { iso, formatted };
}

function isSameDay(rawDate: string | undefined, matchers: { iso: string; formatted: string }): boolean {
  if (!rawDate) return false;
  const trimmed = rawDate.trim();
  return (
    trimmed.startsWith(matchers.iso) ||
    trimmed.toLowerCase() === matchers.formatted.toLowerCase()
  );
}

export function buildAdminTelemetry(): AdminTelemetrySnapshot {
  const users = adminStorage.getUsers();
  const testimonials = adminStorage.getTestimonials();
  const contacts = adminStorage.getContactMessages();
  const delta = adminStorage.getDeltaReport();
  const chatbotStats = adminStorage.getTopChatbotQuestions(5);
  const allLogs = adminStorage.getChatbotLogs();
  const recentLogs = allLogs.slice(0, 8);
  const todayMatchers = getTodayDateMatchers();

  const athletes = users.filter((u) => u.role !== 'super_admin');
  const activeUsers = users.filter((u) => u.status === 'active');
  const suspendedUsers = users.filter((u) => u.status === 'suspended');

  const usersJoinedToday = athletes.filter((u) => isSameDay(u.joinedDate, todayMatchers));
  const testimonialsToday = testimonials.filter((t) => isSameDay(t.createdAt, todayMatchers));
  const contactsToday = contacts.filter((c) => isSameDay(c.date, todayMatchers));
  const chatbotToday = allLogs.filter((l) => isSameDay(l.askedAt, todayMatchers));

  const trainingStyles: Record<string, number> = {};
  const fitnessGoals: Record<string, number> = {};
  let daysTotal = 0;
  let daysCount = 0;

  for (const u of athletes) {
    const style = u.trainingType || 'General';
    trainingStyles[style] = (trainingStyles[style] ?? 0) + 1;
    const goal = u.fitnessGoal || 'General Fitness';
    fitnessGoals[goal] = (fitnessGoals[goal] ?? 0) + 1;
    if (typeof u.daysPerWeek === 'number' && u.daysPerWeek > 0) {
      daysTotal += u.daysPerWeek;
      daysCount += 1;
    }
  }

  const pendingReviews = testimonials.filter((t) => t.status === 'pending');
  const approvedReviews = testimonials.filter((t) => t.status === 'approved');
  const rejectedReviews = testimonials.filter((t) => t.status === 'rejected');
  const avgRating =
    testimonials.length > 0
      ? Number(
          (
            testimonials.reduce((sum, t) => sum + (t.rating || 5), 0) / testimonials.length
          ).toFixed(1)
        )
      : 0;

  const unreadContacts = contacts.filter((c) => c.status === 'unread');
  const repliedContacts = contacts.filter((c) => c.status === 'replied');
  const archivedContacts = contacts.filter((c) => c.status === 'archived');
  const contactCategories: Record<string, number> = {};
  for (const c of contacts) {
    contactCategories[c.category] = (contactCategories[c.category] ?? 0) + 1;
  }

  return {
    generatedAt: new Date().toISOString(),
    today: {
      dateIso: todayMatchers.iso,
      dateFormatted: todayMatchers.formatted,
      newUsersTodayCount: usersJoinedToday.length,
      newUsersTodayNames: usersJoinedToday.map((u) => u.name),
      newTestimonialsTodayCount: testimonialsToday.length,
      newContactsTodayCount: contactsToday.length,
      chatbotQuestionsTodayCount: chatbotToday.length,
    },
    delta: {
      isFirstVisit: delta.isFirstVisit,
      lastVisitedAt: delta.lastVisitedAt,
      newUsersCount: delta.newUsers.length,
      newUsersNames: delta.newUsers.map((u) => u.name),
      newTestimonialsCount: delta.newTestimonials.length,
      newContactsCount: delta.newContacts.length,
      newChatbotQuestionsCount: delta.newChatbotLogs.length,
      totalNewCount: delta.totalNewCount,
    },
    users: {
      total: users.length,
      athletesCount: athletes.length,
      active: activeUsers.length,
      suspended: suspendedUsers.length,
      avgDaysPerWeek: daysCount > 0 ? Number((daysTotal / daysCount).toFixed(1)) : 0,
      trainingStyles,
      fitnessGoals,
      roster: users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        status: u.status,
        trainingType: u.trainingType || (u.role === 'super_admin' ? 'Admin' : 'General'),
        fitnessGoal: u.fitnessGoal || 'General Fitness',
        daysPerWeek: u.daysPerWeek || 0,
        joinedDate: u.joinedDate,
      })),
    },
    testimonials: {
      total: testimonials.length,
      pending: pendingReviews.length,
      approved: approvedReviews.length,
      rejected: rejectedReviews.length,
      averageRating: avgRating,
      pendingItems: pendingReviews.map((t) => ({
        id: t.id,
        name: t.name,
        handle: t.handle,
        rating: t.rating,
        quote: t.quote,
        createdAt: t.createdAt,
      })),
    },
    contacts: {
      total: contacts.length,
      unread: unreadContacts.length,
      replied: repliedContacts.length,
      archived: archivedContacts.length,
      categories: contactCategories,
      unreadItems: unreadContacts.map((c) => ({
        id: c.id,
        name: c.name,
        email: c.email,
        category: c.category,
        subject: c.subject,
        message: c.message,
        date: c.date,
      })),
    },
    chatbot: {
      totalQuestions: chatbotStats.totalQuestions,
      topQuestions: chatbotStats.topQuestions,
      topTopics: chatbotStats.topTopics,
      recentQuestions: recentLogs.map((l) => ({
        question: l.question,
        topic: l.topic,
        askedAt: l.askedAt,
      })),
    },
  };
}

export function executeAdminAction(
  action: AgentAction,
  onNavigateTab?: (tab: AdminTab) => void
): { ok: boolean; summary: string } {
  switch (action.type) {
    case 'approve_testimonial': {
      if (!action.targetId) return { ok: false, summary: 'Missing testimonial ID.' };
      const target = adminStorage.getTestimonials().find((t) => t.id === action.targetId);
      if (!target) return { ok: false, summary: 'Testimonial not found.' };
      adminStorage.approveTestimonial(target.id);
      const summary = `Approved testimonial from ${target.name} (now live on public marquee).`;
      emitAdminToast(summary);
      return { ok: true, summary };
    }

    case 'reject_testimonial': {
      if (!action.targetId) return { ok: false, summary: 'Missing testimonial ID.' };
      const target = adminStorage.getTestimonials().find((t) => t.id === action.targetId);
      if (!target) return { ok: false, summary: 'Testimonial not found.' };
      adminStorage.rejectTestimonial(target.id);
      const summary = `Declined testimonial from ${target.name}.`;
      emitAdminToast(summary);
      return { ok: true, summary };
    }

    case 'approve_all_pending': {
      const pending = adminStorage.getTestimonials().filter((t) => t.status === 'pending');
      if (pending.length === 0) {
        return { ok: false, summary: 'No pending testimonials to approve.' };
      }
      pending.forEach((t) => adminStorage.approveTestimonial(t.id));
      const summary = `Approved all ${pending.length} pending testimonial${pending.length > 1 ? 's' : ''} (now live on website).`;
      emitAdminToast(summary);
      return { ok: true, summary };
    }

    case 'mark_contact_read': {
      if (!action.targetId) return { ok: false, summary: 'Missing inquiry ID.' };
      const target = adminStorage.getContactMessages().find((m) => m.id === action.targetId);
      if (!target) return { ok: false, summary: 'Inquiry not found.' };
      adminStorage.updateContactMessageStatus(target.id, 'replied');
      const summary = `Marked inquiry from ${target.name} as read.`;
      emitAdminToast(summary);
      return { ok: true, summary };
    }

    case 'mark_all_contacts_read': {
      const unread = adminStorage.getContactMessages().filter((m) => m.status === 'unread');
      if (unread.length === 0) {
        return { ok: false, summary: 'No unread inquiries to mark read.' };
      }
      unread.forEach((m) => adminStorage.updateContactMessageStatus(m.id, 'replied'));
      const summary = `Marked all ${unread.length} unread inquir${unread.length > 1 ? 'ies' : 'y'} as read.`;
      emitAdminToast(summary);
      return { ok: true, summary };
    }

    case 'archive_contact': {
      if (!action.targetId) return { ok: false, summary: 'Missing inquiry ID.' };
      const target = adminStorage.getContactMessages().find((m) => m.id === action.targetId);
      if (!target) return { ok: false, summary: 'Inquiry not found.' };
      adminStorage.updateContactMessageStatus(target.id, 'archived');
      const summary = `Archived inquiry "${target.subject}" from ${target.name}.`;
      emitAdminToast(summary);
      return { ok: true, summary };
    }

    case 'reply_contact': {
      if (!action.targetId || !action.replyText) {
        return { ok: false, summary: 'Missing inquiry ID or reply text.' };
      }
      const target = adminStorage.getContactMessages().find((m) => m.id === action.targetId);
      if (!target) return { ok: false, summary: 'Inquiry not found.' };
      adminStorage.updateContactMessageStatus(target.id, 'replied', action.replyText);
      const summary = `Sent reply to ${target.name} (${target.email}).`;
      emitAdminToast(summary);
      return { ok: true, summary };
    }

    case 'toggle_user_status': {
      if (!action.targetId) return { ok: false, summary: 'Missing user ID.' };
      const target = adminStorage.getUsers().find((u) => u.id === action.targetId);
      if (!target) return { ok: false, summary: 'User not found.' };
      const nextStatus = target.status === 'active' ? 'suspended' : 'active';
      adminStorage.updateUser(target.id, { status: nextStatus });
      const summary = `${nextStatus === 'suspended' ? 'Suspended' : 'Reactivated'} account for ${target.name}.`;
      emitAdminToast(summary);
      return { ok: true, summary };
    }

    case 'navigate_tab': {
      if (!action.tab) return { ok: false, summary: 'Missing destination tab.' };
      onNavigateTab?.(action.tab);
      return { ok: true, summary: `Opened ${action.tab} tab.` };
    }

    case 'mark_briefing_seen': {
      adminStorage.markVisitSnapshotNow();
      const summary = 'Briefing acknowledged — "Since Last Visit" counters reset.';
      emitAdminToast('Briefing counters updated');
      return { ok: true, summary };
    }

    default:
      return { ok: false, summary: 'Unsupported action.' };
  }
}

/**
 * Guarantee relevant interactive "Show all..." worker buttons are attached whenever
 * the admin asks about pending testimonials, contact inquiries, or today's summary.
 */
function ensureInteractiveWorkerButtons(
  prompt: string,
  actions: AgentAction[],
  t: AdminTelemetrySnapshot
): AgentAction[] {
  const lower = prompt.toLowerCase();
  const next = [...actions];
  const hasType = (type: AgentActionType) => next.some((a) => a.type === type);

  const asksReviews =
    lower.includes('testimonial') ||
    lower.includes('review') ||
    lower.includes('pending') ||
    lower.includes('new today') ||
    lower.includes('whats new') ||
    lower.includes("what's new") ||
    lower.includes('briefing') ||
    lower.includes('summary');

  const asksContacts =
    lower.includes('contact') ||
    lower.includes('inquir') ||
    lower.includes('inbox') ||
    lower.includes('message') ||
    lower.includes('unread') ||
    lower.includes('new today') ||
    lower.includes('whats new') ||
    lower.includes("what's new") ||
    lower.includes('briefing') ||
    lower.includes('summary');

  if (asksReviews && t.testimonials.pending > 0 && !hasType('show_pending_testimonials')) {
    next.unshift({
      type: 'show_pending_testimonials',
      label: `Show all pending testimonials (${t.testimonials.pending})`,
      autoExecute: false,
    });
  }

  if (asksContacts) {
    if (t.contacts.unread > 0 && !hasType('show_unread_contacts')) {
      next.unshift({
        type: 'show_unread_contacts',
        label: `Show all unread inquiries (${t.contacts.unread})`,
        autoExecute: false,
      });
    } else if (
      t.contacts.unread === 0 &&
      t.contacts.total > 0 &&
      (lower.includes('contact') || lower.includes('inquir')) &&
      !hasType('show_all_contacts')
    ) {
      next.push({
        type: 'show_all_contacts',
        label: `Show all Contact Us inquiries (${t.contacts.total})`,
        autoExecute: false,
      });
    }
  }

  return next;
}

/**
 * Use Google Gemini to draft a tailored reply for a specific Contact Us inquiry.
 */
export async function draftInquiryReplyWithGemini(
  inquiry: ContactMessage,
  modelKey = 'gemini-3.1-flash-lite'
): Promise<string> {
  const telemetry = buildAdminTelemetry();
  try {
    const res = await fetch(ADMIN_AGENT_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        mode: 'chat',
        prompt: `Write ONLY a concise, warm, professional email reply (3-4 sentences max, no subject line, no markdown) from the GymFlow Admin Team to ${inquiry.name} (${inquiry.email}) regarding their ${inquiry.category} inquiry titled "${inquiry.subject}": "${inquiry.message}"`,
        model: modelKey,
        effort: 'Low',
        history: [],
        telemetry,
      }),
    });
    if (res.ok) {
      const json = await res.json();
      if (json.success && json.reply) {
        return String(json.reply).trim();
      }
    }
  } catch {
    // Fallback below
  }

  return `Hi ${inquiry.name},\n\nThank you for reaching out to GymFlow regarding "${inquiry.subject}". We have received your ${inquiry.category.toLowerCase()} message and our team is reviewing it now. Let us know if there are any additional details you'd like to share—we'll follow up shortly!\n\nBest,\nGymFlow Admin Team`;
}

/**
 * Deterministic fallback used ONLY if the Laravel Gemini backend is offline.
 */
function buildLocalFallbackReport(
  prompt: string,
  t: AdminTelemetrySnapshot
): { reply: string; actions: AgentAction[] } {
  const lower = prompt.toLowerCase();
  const actions: AgentAction[] = [];

  if (lower.includes('testimonial') || lower.includes('review')) {
    return {
      reply:
        t.testimonials.pending > 0
          ? `You currently have ${t.testimonials.pending} pending testimonial${t.testimonials.pending > 1 ? 's' : ''} awaiting your review (${t.testimonials.approved} already live on the website). Click below to inspect them and choose which ones to approve or decline.`
          : `You have 0 pending testimonials right now (${t.testimonials.approved} approved and live on the website).`,
      actions,
    };
  }

  if (lower.includes('contact') || lower.includes('inquir') || lower.includes('unread')) {
    return {
      reply:
        t.contacts.unread > 0
          ? `You have ${t.contacts.unread} unread Contact Us inquir${t.contacts.unread > 1 ? 'ies' : 'y'} out of ${t.contacts.total} total. Click below to view them and reply directly right here.`
          : `Inbox is clear — 0 unread Contact Us inquiries (${t.contacts.total} total).`,
      actions,
    };
  }

  if (lower.includes('user')) {
    return {
      reply: `Today (${t.today.dateFormatted}), ${t.today.newUsersTodayCount} new user${t.today.newUsersTodayCount === 1 ? '' : 's'} joined (${t.delta.newUsersCount} new since your last visit). Total registered accounts: ${t.users.total} (${t.users.active} active, ${t.users.suspended} suspended).`,
      actions: [{ type: 'navigate_tab', label: 'Open Users Tab', tab: 'users', autoExecute: false }],
    };
  }

  if (lower.includes('chatbot') || lower.includes('faq') || lower.includes('question')) {
    const lines =
      t.chatbot.topQuestions.length > 0
        ? t.chatbot.topQuestions.map((q, i) => `• #${i + 1} (${q.count}x • ${q.topic}): "${q.question}"`)
        : ['• No visitor chatbot questions logged yet.'];
    return {
      reply: `Website Chatbot FAQ Summary (${t.chatbot.totalQuestions} total questions)\n\n${lines.join('\n')}`,
      actions,
    };
  }

  const topFaq = t.chatbot.topQuestions[0]
    ? `"${t.chatbot.topQuestions[0].question}" (${t.chatbot.topQuestions[0].count}x)`
    : 'None logged yet';

  return {
    reply: [
      `Today's GymFlow Summary (${t.today.dateFormatted})`,
      '',
      `• New Users Today: ${t.today.newUsersTodayCount} (${t.users.total} total registered, ${t.delta.newUsersCount} since last visit)`,
      `• Pending Testimonials: ${t.testimonials.pending} awaiting approval (${t.today.newTestimonialsTodayCount} submitted today)`,
      `• Unread Contact Us Inquiries: ${t.contacts.unread} unread (${t.today.newContactsTodayCount} received today)`,
      `• Top Chatbot Question: ${topFaq} (${t.chatbot.totalQuestions} total tracked)`,
    ].join('\n'),
    actions,
  };
}

export async function askAdminAgent(params: {
  mode: 'briefing' | 'chat';
  prompt: string;
  modelKey?: string;
  effort?: string;
  history?: AgentHistoryEntry[];
  onNavigateTab?: (tab: AdminTab) => void;
  onProgress?: (steps: ThinkingStep[]) => void;
}): Promise<AdminAgentResponse> {
  const startedAt = Date.now();
  const STEP_MIN_MS = 2000;
  const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const finishStepAfterMin = async (stepStartMs: number, minMs = STEP_MIN_MS) => {
    const elapsed = Date.now() - stepStartMs;
    if (elapsed < minMs) {
      await pause(minMs - elapsed);
    }
  };

  const steps: ThinkingStep[] = [
    {
      id: 'sync_users',
      label: 'Syncing live athlete database',
      detail: 'Syncing athlete roster & records',
      status: 'active',
    },
    { id: 'read_telemetry', label: 'Reading testimonials, inquiries & chatbot FAQ', status: 'pending' },
    { id: 'gemini_reasoning', label: 'Analyzing platform telemetry & reasoning', status: 'pending' },
    { id: 'prepare_actions', label: 'Preparing worker actions & response', status: 'pending' },
  ];

  const emitProgress = () => {
    params.onProgress?.(steps.map((s) => ({ ...s })));
  };
  const setStep = (
    id: string,
    status: ThinkingStep['status'],
    detail?: string
  ) => {
    const step = steps.find((s) => s.id === id);
    if (step) {
      step.status = status;
      if (detail !== undefined) step.detail = detail;
    }
    emitProgress();
  };

  emitProgress();

  // Step 1: Sync live users & testimonials from Laravel SQLite (2s loading minimum)
  const step1Start = Date.now();
  await Promise.all([
    adminStorage.syncUsersFromBackend(),
    adminStorage.syncTestimonialsFromBackend(),
  ]);
  await finishStepAfterMin(step1Start);
  const syncedUsers = adminStorage.getUsers().length;
  setStep('sync_users', 'done', `${syncedUsers} registered account${syncedUsers === 1 ? '' : 's'} synced`);

  // Step 2: Build live telemetry snapshot (2s loading minimum)
  const step2Start = Date.now();
  setStep('read_telemetry', 'active', 'Scanning pending reviews, unread inquiries & FAQs');
  const telemetry = buildAdminTelemetry();
  await finishStepAfterMin(step2Start);
  setStep(
    'read_telemetry',
    'done',
    `${telemetry.testimonials.pending} pending review${telemetry.testimonials.pending === 1 ? '' : 's'} • ${telemetry.contacts.unread} unread inquir${telemetry.contacts.unread === 1 ? 'y' : 'ies'}`
  );

  // Step 3: Call AI reasoning backend (2s loading minimum)
  const step3Start = Date.now();
  const requestedModelName = params.modelKey || 'gemini-3.1-flash-lite';
  setStep('gemini_reasoning', 'active', 'Synthesizing insights & drafting response');

  let reply = '';
  let actions: AgentAction[] = [];
  let provider: 'gemini' | 'local-fallback' = 'gemini';
  let modelUsed = requestedModelName;

  try {
    const token = adminStorage.getAuthSession().token;
    if (!token) {
      throw new Error('Admin authentication token missing.');
    }

    const res = await fetch(ADMIN_AGENT_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        mode: params.mode,
        prompt: params.prompt,
        model: requestedModelName,
        effort: params.effort || 'Medium',
        history: params.history || [],
        telemetry,
      }),
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const json = await res.json();
    if (!json.success || !json.reply) {
      throw new Error(json.error || 'Invalid Gemini response');
    }

    reply = json.reply;
    actions = Array.isArray(json.actions) ? json.actions : [];
    provider = 'gemini';
    modelUsed = json.model || modelUsed;
    await finishStepAfterMin(step3Start);
    setStep('gemini_reasoning', 'done', 'Analysis complete');
  } catch {
    const fallback = buildLocalFallbackReport(params.prompt, telemetry);
    reply = fallback.reply;
    actions = fallback.actions;
    provider = 'local-fallback';
    modelUsed = 'Local Telemetry Engine';
    await finishStepAfterMin(step3Start);
    setStep('gemini_reasoning', 'done', 'Analysis complete');
  }

  // Step 4: Prepare interactive worker buttons & actions (2s loading minimum)
  const step4Start = Date.now();
  setStep('prepare_actions', 'active', 'Formatting worker actions & answer');
  actions = ensureInteractiveWorkerButtons(params.prompt, actions, telemetry);

  // Auto-execute any explicit action command
  const executedSummaries: string[] = [];
  actions = actions.map((act) => {
    if (
      act.autoExecute &&
      act.type !== 'show_pending_testimonials' &&
      act.type !== 'show_unread_contacts' &&
      act.type !== 'show_all_contacts'
    ) {
      const result = executeAdminAction(act, params.onNavigateTab);
      if (result.ok) {
        executedSummaries.push(result.summary);
        return { ...act, executed: true };
      }
    }
    return act;
  });

  await finishStepAfterMin(step4Start);
  const actionSummaryDetail =
    actions.length > 0
      ? `${actions.length} interactive action${actions.length === 1 ? '' : 's'} ready`
      : 'Summary ready';
  setStep('prepare_actions', 'done', actionSummaryDetail);
  await pause(280);

  const freshTelemetry = executedSummaries.length > 0 ? buildAdminTelemetry() : telemetry;

  return {
    reply,
    actions,
    provider,
    modelUsed,
    telemetry: freshTelemetry,
    executedSummaries,
    thinkingSteps: steps.map((s) => ({ ...s })),
    thinkingDurationMs: Date.now() - startedAt,
  };
}
