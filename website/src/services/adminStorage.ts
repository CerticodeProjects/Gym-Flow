// =============================================================
// adminStorage.ts — Persistent Storage Service for GymFlow Admin
// Handles Users, Contact Inquiries, Testimonials (with Approval Workflow)
// and Admin Authentication. Clean baseline with zero mock data.
// =============================================================

import { apiUrl } from './apiConfig';

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: 'super_admin' | 'trainer' | 'pro_lifter' | 'athlete';
  status: 'active' | 'suspended' | 'pending';
  workoutsLogged: number;
  streakDays: number;
  joinedDate: string;
  avatarText: string;
  avatarBg: string;
  avatarUrl?: string | null;
  googleId?: string | null;
  bio?: string;
  membershipTier?: string;
  phone?: string | null;
  fitnessGoal?: string | null;
  trainingType?: string | null;
  daysPerWeek?: number | null;
  heightCm?: number | null;
  weightKg?: number | null;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  category: 'General' | 'Support' | 'Feature Request' | 'Enterprise' | 'Bug Report' | 'Partnership';
  subject: string;
  message: string;
  date: string;
  status: 'unread' | 'replied' | 'archived';
  replyText?: string;
  repliedAt?: string;
}

export interface TestimonialItem {
  id: string;
  name: string;
  handle: string;
  role: string;
  quote: string;
  rating: number; // 1-5
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  avatarText: string;
  avatarBg: string;
  avatarUrl?: string | null;
  verifiedLifter?: boolean;
}

export interface AdminSession {
  isAuthenticated: boolean;
  user: {
    name: string;
    email: string;
    role: string;
    avatar: string;
  } | null;
  token?: string;
}

export interface ChatbotQueryLog {
  id: string;
  question: string;
  topic: string;
  askedAt: string;
}

export interface AdminVisitSnapshot {
  visitedAt: string;
  userIds: string[];
  contactIds: string[];
  testimonialIds: string[];
  chatbotLogIds: string[];
}

export interface AdminDeltaReport {
  isFirstVisit: boolean;
  lastVisitedAt: string | null;
  newUsers: AdminUser[];
  newTestimonials: TestimonialItem[];
  newContacts: ContactMessage[];
  newChatbotLogs: ChatbotQueryLog[];
  totalNewCount: number;
}

export interface AdminOverviewData {
  lifters: {
    total: number;
    active: number;
    google_verified: number;
    joined_today: number;
    growth_dates: string[];
    growth_counts: number[];
  };
  activity: {
    dates: string[];
    daily_bars: number[];
    weekly_events: number;
    today_events: number;
    workouts_logged: number;
    session_bookings: number;
    catalog_workouts: number;
    nutrition_entries: number;
    water_entries: number;
  };
  reviews: {
    total: number;
    approved: number;
    pending: number;
    rejected: number;
    avg_rating: number;
    rating_distribution: number[];
  };
}

const STORAGE_KEYS = {
  AUTH: 'gymflow_admin_auth',
  USERS: 'gymflow_admin_real_users_v4',
  CONTACT: 'gymflow_contact_messages_v2',
  TESTIMONIALS: 'gymflow_testimonials_v2',
  CHATBOT_LOGS: 'gymflow_chatbot_logs_v1',
  LAST_VISIT: 'gymflow_admin_last_visit_v1',
};

// Verified Real Mobile App Users & Admin Account (Mock & Test accounts purged)
const SEED_USERS: AdminUser[] = [
  {
    id: '7',
    name: 'Christian Roldan',
    email: 'roldancchristian@gmail.com',
    role: 'athlete',
    status: 'active',
    workoutsLogged: 0,
    streakDays: 4,
    joinedDate: 'Oct 09, 2026',
    avatarText: 'CR',
    avatarBg: 'linear-gradient(135deg, #3b82f6, #1d4ed8)',
    avatarUrl: 'https://lh3.googleusercontent.com/a/ACg8ocKxa8peBhRLtBHdcn3whG4Wkbukxp1nrmE9_n1er9lONBAPZdw=s96-c',
    googleId: '109203867141965083253',
    bio: 'Mobile App Member (Standard Access). Goal: Lose Fat • Training: Powerlifting (4x/week). Thin physique, beginner level.',
    membershipTier: 'Standard Access',
    fitnessGoal: 'Lose Fat',
    trainingType: 'Powerlifting',
    daysPerWeek: 4,
  },
  {
    id: '11',
    name: 'CHRISTIAN ROLDAN',
    email: 'col.2023010024@lsb.edu.ph',
    role: 'athlete',
    status: 'active',
    workoutsLogged: 0,
    streakDays: 5,
    joinedDate: 'Oct 09, 2026',
    avatarText: 'CR',
    avatarBg: 'linear-gradient(135deg, #10b981, #047857)',
    avatarUrl: 'https://lh3.googleusercontent.com/a/ACg8ocL9nvyshI7VyLacJwloLOA7Dc_2YFaIqtSfdDWXuEBJmypL9Qvf=s96-c',
    googleId: '117465843651877888706',
    bio: 'Mobile App Member (Standard Access). Goal: Lose Fat • Training: Powerlifting (5x/week). Height: 175cm, Weight: 200kg, Intermediate level.',
    membershipTier: 'Standard Access',
    fitnessGoal: 'Lose Fat',
    trainingType: 'Powerlifting',
    daysPerWeek: 5,
    heightCm: 175,
    weightKg: 200,
  },
  {
    id: '10',
    name: 'Edgar Mendigorin',
    email: 'menatwork0110@gmail.com',
    role: 'athlete',
    status: 'active',
    workoutsLogged: 0,
    streakDays: 2,
    joinedDate: 'Oct 09, 2026',
    avatarText: 'EM',
    avatarBg: 'linear-gradient(135deg, #f59e0b, #b45309)',
    avatarUrl: 'https://lh3.googleusercontent.com/a/ACg8ocLZvsPPvyZqPbaomgAc6rtJQAdo8y3WUANkj6LWfXq8T1D1VNo=s96-c',
    googleId: '103204310244728818699',
    bio: 'Mobile App Member (Standard Access). Goal: Lose Fat • Training: Powerlifting (2x/week). Regular physique, intermediate level.',
    membershipTier: 'Standard Access',
    fitnessGoal: 'Lose Fat',
    trainingType: 'Powerlifting',
    daysPerWeek: 2,
  },
  {
    id: '12',
    name: 'Christian Roldan',
    email: 'bakachristianto10@gmail.com',
    role: 'athlete',
    status: 'active',
    workoutsLogged: 0,
    streakDays: 2,
    joinedDate: 'Oct 09, 2026',
    avatarText: 'CR',
    avatarBg: 'linear-gradient(135deg, #8b5cf6, #6d28d9)',
    avatarUrl: 'https://lh3.googleusercontent.com/a/ACg8ocJGCszd8X6Yibv9jwuspLH86kL5JiTZJQSg4efFMHkTG8QMzA=s96-c',
    googleId: '115243354352171341257',
    bio: 'Mobile App Member (Standard Access). Authenticated via Google OAuth.',
    membershipTier: 'Standard Access',
    fitnessGoal: 'Hypertrophy',
    trainingType: 'Strength',
    daysPerWeek: 3,
  },
  {
    id: '4',
    name: 'GymFlow Admin',
    email: 'admin@gymflow.test',
    role: 'super_admin',
    status: 'active',
    workoutsLogged: 0,
    streakDays: 0,
    joinedDate: 'Sep 11, 2026',
    avatarText: 'GA',
    avatarBg: 'linear-gradient(135deg, #64748b, #334155)',
    bio: 'Super Administrator Account for GymFlow platform control & telemetry.',
    membershipTier: 'Super Admin',
    fitnessGoal: 'System Control',
    trainingType: 'Administration',
  },
];
const SEED_CONTACT_MESSAGES: ContactMessage[] = [];
const SEED_TESTIMONIALS: TestimonialItem[] = [];

// Helper to notify listeners of changes across tabs/components
const dispatchStorageEvent = (eventType: string) => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('gymflow:admin-storage-updated', { detail: { eventType } }));
  }
};

// Purge legacy mock/test data keys from older sessions
if (typeof window !== 'undefined') {
  try {
    localStorage.removeItem('gymflow_admin_users');
    localStorage.removeItem('gymflow_admin_users_v2');
    localStorage.removeItem('gymflow_admin_real_users_v3');
    localStorage.removeItem('gymflow_contact_messages');
    localStorage.removeItem('gymflow_testimonials');
  } catch {}
}

class AdminStorageService {
  // ── Auth (Real Laravel Sanctum Admin Authentication) ──────────────────
  getAuthSession(): AdminSession {
    if (typeof window === 'undefined') return { isAuthenticated: false, user: null };
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.AUTH);
      if (raw) {
        const parsed = JSON.parse(raw) as AdminSession;
        if (parsed?.isAuthenticated && parsed?.user?.email && parsed?.token) {
          return parsed;
        }
      }
    } catch (e) {
      console.error('Failed to parse admin session', e);
    }
    return { isAuthenticated: false, user: null };
  }

  async login(email: string, pass: string): Promise<{ success: boolean; error?: string }> {
    try {
      const res = await fetch(apiUrl('/admin/login'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          email: email.trim(),
          password: pass,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success || !data?.token || !data?.user) {
        const firstValidationErr =
          data?.errors && typeof data.errors === 'object'
            ? (Object.values(data.errors).flat()[0] as string | undefined)
            : undefined;
        return {
          success: false,
          error:
            firstValidationErr ||
            data?.message ||
            'Invalid administrator credentials.',
        };
      }

      const session: AdminSession = {
        isAuthenticated: true,
        user: {
          name: data.user.name,
          email: data.user.email,
          role: data.user.role || 'Super Administrator',
          avatar: data.user.avatar || 'AD',
        },
        token: data.token,
      };
      localStorage.setItem(STORAGE_KEYS.AUTH, JSON.stringify(session));
      dispatchStorageEvent('auth:login');
      return { success: true };
    } catch {
      return {
        success: false,
        error: 'Unable to reach the GymFlow backend server (port 8000).',
      };
    }
  }

  async verifySession(): Promise<boolean> {
    const session = this.getAuthSession();
    if (!session.isAuthenticated || !session.token) {
      return false;
    }

    try {
      const res = await fetch(apiUrl('/admin/me'), {
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${session.token}`,
        },
      });
      if (res.status === 401 || res.status === 403) {
        this.logout();
        return false;
      }
      if (res.ok) {
        const data = await res.json().catch(() => null);
        if (data?.success && data?.user) {
          const updated: AdminSession = {
            ...session,
            user: data.user,
          };
          localStorage.setItem(STORAGE_KEYS.AUTH, JSON.stringify(updated));
        }
      }
      return true;
    } catch {
      // Keep cached token if backend is temporarily unreachable
      return true;
    }
  }

  logout(): void {
    if (typeof window !== 'undefined') {
      const session = this.getAuthSession();
      if (session.token) {
        void fetch(apiUrl('/admin/logout'), {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${session.token}`,
          },
        }).catch(() => {});
      }
      localStorage.removeItem(STORAGE_KEYS.AUTH);
      dispatchStorageEvent('auth:logout');
    }
  }

  // ── Users ─────────────────────────────────────────────
  getUsers(): AdminUser[] {
    if (typeof window === 'undefined') return SEED_USERS;
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.USERS);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {}
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(SEED_USERS));
    return SEED_USERS;
  }

  saveUsers(users: AdminUser[]): void {
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
      dispatchStorageEvent('users:updated');
    }
  }

  addUser(user: Omit<AdminUser, 'id' | 'workoutsLogged' | 'streakDays' | 'joinedDate'>): AdminUser {
    const users = this.getUsers();
    const tempId = 'usr-' + Date.now();
    const newUser: AdminUser = {
      ...user,
      id: tempId,
      workoutsLogged: 0,
      streakDays: 0,
      joinedDate: new Date().toISOString().split('T')[0],
    };
    users.unshift(newUser);
    this.saveUsers(users);

    const token = this.getAuthSession().token;
    if (token) {
      void fetch(apiUrl('/admin/users'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: user.name,
          email: user.email,
          training_type: user.trainingType,
          fitness_goal: user.fitnessGoal,
          days_per_week: user.daysPerWeek ?? 4,
        }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((json) => {
          if (json?.success && json.data?.id) {
            const updated = this.getUsers().map((u) => (u.id === tempId ? json.data : u));
            this.saveUsers(updated);
          }
        })
        .catch(() => {});
    }

    return newUser;
  }

  updateUser(id: string, updates: Partial<AdminUser>): void {
    const users = this.getUsers().map((u) => (u.id === id ? { ...u, ...updates } : u));
    this.saveUsers(users);

    const token = this.getAuthSession().token;
    if (token && /^\d+$/.test(id) && updates.status && (updates.status === 'active' || updates.status === 'suspended')) {
      void fetch(apiUrl(`/admin/users/${id}/status`), {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: updates.status }),
      }).catch(() => {});
    }
  }

  deleteUser(id: string): void {
    const users = this.getUsers().filter((u) => u.id !== id);
    this.saveUsers(users);

    const token = this.getAuthSession().token;
    if (token && /^\d+$/.test(id)) {
      void fetch(apiUrl(`/admin/users/${id}`), {
        method: 'DELETE',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
      }).catch(() => {});
    }
  }

  async syncUsersFromBackend(): Promise<AdminUser[]> {
    try {
      const res = await fetch(apiUrl('/admin/users'), {
        headers: { Accept: 'application/json' },
      });
      if (res.ok) {
        const json = await res.json();
        if (json && json.success && Array.isArray(json.data) && json.data.length > 0) {
          this.saveUsers(json.data);
          return json.data;
        }
      }
    } catch {
      // Backend server offline, fallback to database roster
    }
    return this.getUsers();
  }

  // ── Contact Messages ──────────────────────────────────
  getContactMessages(): ContactMessage[] {
    if (typeof window === 'undefined') return SEED_CONTACT_MESSAGES;
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.CONTACT);
      if (raw) return JSON.parse(raw);
    } catch {}
    localStorage.setItem(STORAGE_KEYS.CONTACT, JSON.stringify(SEED_CONTACT_MESSAGES));
    return SEED_CONTACT_MESSAGES;
  }

  saveContactMessages(messages: ContactMessage[]): void {
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEYS.CONTACT, JSON.stringify(messages));
      dispatchStorageEvent('contact:updated');
    }
  }

  addContactMessage(data: Omit<ContactMessage, 'id' | 'date' | 'status'>): ContactMessage {
    const messages = this.getContactMessages();
    const now = new Date();
    const dateStr = now.toISOString().replace('T', ' ').substring(0, 16);
    const tempId = 'msg-' + Date.now();
    const newMsg: ContactMessage = {
      ...data,
      id: tempId,
      date: dateStr,
      status: 'unread',
    };
    messages.unshift(newMsg);
    this.saveContactMessages(messages);

    void fetch(apiUrl('/contact'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        name: data.name,
        email: data.email,
        category: data.category,
        subject: data.subject,
        message: data.message,
      }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json?.success && json.data?.id) {
          const updated = this.getContactMessages().map((m) =>
            m.id === tempId ? json.data : m
          );
          this.saveContactMessages(updated);
        }
      })
      .catch(() => {});

    return newMsg;
  }

  updateContactMessageStatus(id: string, status: ContactMessage['status'], replyText?: string): void {
    const messages = this.getContactMessages().map((m) => {
      if (m.id === id) {
        const updated: ContactMessage = { ...m, status };
        if (replyText) {
          updated.replyText = replyText;
          updated.repliedAt = new Date().toISOString().replace('T', ' ').substring(0, 16);
        }
        return updated;
      }
      return m;
    });
    this.saveContactMessages(messages);

    const token = this.getAuthSession().token;
    if (token && /^\d+$/.test(id)) {
      void fetch(apiUrl(`/admin/contact/${id}`), {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          status,
          reply_text: replyText || undefined,
        }),
      }).catch(() => {});
    }
  }

  deleteContactMessage(id: string): void {
    const messages = this.getContactMessages().filter((m) => m.id !== id);
    this.saveContactMessages(messages);

    const token = this.getAuthSession().token;
    if (token && /^\d+$/.test(id)) {
      void fetch(apiUrl(`/admin/contact/${id}`), {
        method: 'DELETE',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
      }).catch(() => {});
    }
  }

  async syncContactMessagesFromBackend(): Promise<ContactMessage[]> {
    const token = this.getAuthSession().token;
    if (!token) return this.getContactMessages();
    try {
      const res = await fetch(apiUrl('/admin/contact'), {
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      if (res.ok) {
        const json = await res.json();
        if (json?.success && Array.isArray(json.data)) {
          this.saveContactMessages(json.data);
          return json.data;
        }
      }
    } catch {
      // Backend unreachable, retain cached messages
    }
    return this.getContactMessages();
  }

  getUnreadContactCount(): number {
    return this.getContactMessages().filter((m) => m.status === 'unread').length;
  }

  // ── Testimonials (Real SQLite + Approval Workflow) ─────────
  private updateTestimonialStatusLocalAndRemote(
    id: string,
    status: TestimonialItem['status']
  ): void {
    const list = this.getTestimonials().map((t) =>
      t.id === id ? { ...t, status } : t
    );
    this.saveTestimonials(list);

    const token = this.getAuthSession().token;
    if (token && /^\d+$/.test(id)) {
      void fetch(apiUrl(`/admin/testimonials/${id}/status`), {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status }),
      }).catch(() => {});
    }
  }

  async syncTestimonialsFromBackend(): Promise<TestimonialItem[]> {
    const token = this.getAuthSession().token;
    if (!token) {
      return this.syncPublicApprovedTestimonialsFromBackend();
    }
    try {
      const res = await fetch(apiUrl('/admin/testimonials'), {
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      if (res.ok) {
        const json = await res.json();
        if (json?.success && Array.isArray(json.data)) {
          this.saveTestimonials(json.data);
          return json.data;
        }
      }
    } catch {
      // Backend unreachable
    }
    return this.getTestimonials();
  }

  async syncPublicApprovedTestimonialsFromBackend(): Promise<TestimonialItem[]> {
    try {
      const res = await fetch(apiUrl('/testimonials'), {
        headers: { Accept: 'application/json' },
      });
      if (res.ok) {
        const json = await res.json();
        if (json?.success && Array.isArray(json.data)) {
          const nonApproved = this.getTestimonials().filter((t) => t.status !== 'approved');
          const merged = [...json.data, ...nonApproved];
          this.saveTestimonials(merged);
          return json.data;
        }
      }
    } catch {
      // Backend unreachable
    }
    return this.getApprovedTestimonials();
  }

  getTestimonials(): TestimonialItem[] {
    if (typeof window === 'undefined') return SEED_TESTIMONIALS;
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.TESTIMONIALS);
      if (raw) return JSON.parse(raw);
    } catch {}
    localStorage.setItem(STORAGE_KEYS.TESTIMONIALS, JSON.stringify(SEED_TESTIMONIALS));
    return SEED_TESTIMONIALS;
  }

  saveTestimonials(items: TestimonialItem[]): void {
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEYS.TESTIMONIALS, JSON.stringify(items));
      dispatchStorageEvent('testimonials:updated');
    }
  }

  getApprovedTestimonials(): TestimonialItem[] {
    return this.getTestimonials().filter((t) => t.status === 'approved');
  }

  getPendingTestimonialsCount(): number {
    return this.getTestimonials().filter((t) => t.status === 'pending').length;
  }

  approveTestimonial(id: string): void {
    this.updateTestimonialStatusLocalAndRemote(id, 'approved');
  }

  rejectTestimonial(id: string): void {
    this.updateTestimonialStatusLocalAndRemote(id, 'rejected');
  }

  setTestimonialPending(id: string): void {
    this.updateTestimonialStatusLocalAndRemote(id, 'pending');
  }

  addTestimonial(
    data: Omit<TestimonialItem, 'id' | 'createdAt' | 'avatarText' | 'avatarBg'> & {
      avatarText?: string;
      avatarBg?: string;
      email?: string;
    },
    initialStatus: 'pending' | 'approved' = 'pending',
    fromAdmin = false
  ): TestimonialItem {
    const list = this.getTestimonials();
    const initials =
      data.avatarText ||
      data.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .substring(0, 2) ||
      'GF';
    const solidGradients = [
      'linear-gradient(135deg, #3f3f46, #18181b)',
      'linear-gradient(135deg, #52525b, #27272a)',
      'linear-gradient(135deg, #71717a, #3f3f46)',
    ];
    const defaultBg = solidGradients[Math.floor(Math.random() * solidGradients.length)];

    const { email, ...itemFields } = data;
    const tempId = 'tst-' + Date.now();
    const newItem: TestimonialItem = {
      ...itemFields,
      id: tempId,
      status: initialStatus,
      createdAt: new Date().toISOString().split('T')[0],
      avatarText: initials,
      avatarBg: data.avatarBg || defaultBg,
      avatarUrl: data.avatarUrl ?? null,
      verifiedLifter: true,
    };
    list.unshift(newItem);
    this.saveTestimonials(list);

    const token = this.getAuthSession().token;
    const url =
      fromAdmin && token
        ? apiUrl('/admin/testimonials')
        : apiUrl('/testimonials');
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };
    if (fromAdmin && token) {
      headers.Authorization = `Bearer ${token}`;
    }

    void fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        name: newItem.name,
        handle: newItem.handle,
        role: newItem.role,
        quote: newItem.quote,
        rating: newItem.rating,
        status: initialStatus,
        email: email || undefined,
        avatar_text: newItem.avatarText,
        avatar_bg: newItem.avatarBg,
        avatar_url: newItem.avatarUrl || undefined,
      }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json?.success && json.data?.id) {
          const updated = this.getTestimonials().map((item) =>
            item.id === tempId ? json.data : item
          );
          this.saveTestimonials(updated);
        }
      })
      .catch(() => {});

    return newItem;
  }

  deleteTestimonial(id: string): void {
    const list = this.getTestimonials().filter((t) => t.id !== id);
    this.saveTestimonials(list);

    const token = this.getAuthSession().token;
    if (token && /^\d+$/.test(id)) {
      void fetch(apiUrl(`/admin/testimonials/${id}`), {
        method: 'DELETE',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
      }).catch(() => {});
    }
  }

  // ── Website Chatbot Telemetry (Live Question Tracking) ──
  classifyChatbotTopic(question: string): string {
    const lower = question.toLowerCase();
    if (lower.includes('protein') || lower.includes('macro') || lower.includes('nutrition') || lower.includes('calorie')) {
      return 'Nutrition & Protein';
    }
    if (lower.includes('squat') || lower.includes('depth') || lower.includes('mobility') || lower.includes('form')) {
      return 'Form & Mobility';
    }
    if (lower.includes('snack') || lower.includes('pre-workout') || lower.includes('meal')) {
      return 'Pre-Workout Fuel';
    }
    if (lower.includes('1rm') || lower.includes('volume') || lower.includes('pr') || lower.includes('analytic') || lower.includes('track')) {
      return '1RM & PR Analytics';
    }
    if (lower.includes('offline') || lower.includes('internet') || lower.includes('wifi') || lower.includes('sync')) {
      return 'Offline & Sync';
    }
    if (lower.includes('voice') || lower.includes('hands-free') || lower.includes('audio') || lower.includes('coach')) {
      return 'Voice & AI Coach';
    }
    if (lower.includes('split') || lower.includes('push') || lower.includes('chest') || lower.includes('routine') || lower.includes('workout') || lower.includes('arnold') || lower.includes('ppl')) {
      return 'Workout Splits & Routines';
    }
    return 'General Training';
  }

  getChatbotLogs(): ChatbotQueryLog[] {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.CHATBOT_LOGS);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  }

  logChatbotQuestion(question: string): ChatbotQueryLog {
    const clean = question.trim();
    const topic = this.classifyChatbotTopic(clean);
    const entry: ChatbotQueryLog = {
      id: 'chat-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      question: clean,
      topic,
      askedAt: new Date().toISOString(),
    };
    if (typeof window !== 'undefined' && clean) {
      const logs = this.getChatbotLogs();
      logs.unshift(entry);
      localStorage.setItem(STORAGE_KEYS.CHATBOT_LOGS, JSON.stringify(logs.slice(0, 500)));
      dispatchStorageEvent('chatbot:logged');

      void fetch(apiUrl('/chatbot/logs'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ question: clean, topic }),
      }).catch(() => {});
    }
    return entry;
  }

  async syncChatbotLogsFromBackend(): Promise<ChatbotQueryLog[]> {
    const token = this.getAuthSession().token;
    if (!token) return this.getChatbotLogs();
    try {
      const res = await fetch(apiUrl('/admin/chatbot-logs'), {
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      if (res.ok) {
        const json = await res.json();
        if (json?.success && Array.isArray(json.data) && typeof window !== 'undefined') {
          localStorage.setItem(STORAGE_KEYS.CHATBOT_LOGS, JSON.stringify(json.data));
          dispatchStorageEvent('chatbot:synced');
          return json.data;
        }
      }
    } catch {
      // Retain local cache if backend offline
    }
    return this.getChatbotLogs();
  }

  getTopChatbotQuestions(limit = 5): {
    topQuestions: Array<{ question: string; count: number; topic: string }>;
    topTopics: Array<{ topic: string; count: number }>;
    totalQuestions: number;
  } {
    const logs = this.getChatbotLogs();
    const questionCounts = new Map<string, { question: string; count: number; topic: string }>();
    const topicCounts = new Map<string, number>();

    for (const log of logs) {
      const normKey = log.question.trim().toLowerCase().replace(/[?!.]+$/, '');
      const existing = questionCounts.get(normKey);
      if (existing) {
        existing.count += 1;
      } else {
        questionCounts.set(normKey, { question: log.question, count: 1, topic: log.topic });
      }
      topicCounts.set(log.topic, (topicCounts.get(log.topic) ?? 0) + 1);
    }

    const topQuestions = Array.from(questionCounts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, limit);

    const topTopics = Array.from(topicCounts.entries())
      .map(([topic, count]) => ({ topic, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, limit);

    return {
      topQuestions,
      topTopics,
      totalQuestions: logs.length,
    };
  }

  // ── Admin Visit Snapshot ("Since Last Visit" Delta Tracking) ──
  getVisitSnapshot(): AdminVisitSnapshot | null {
    if (typeof window === 'undefined') return null;
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.LAST_VISIT);
      if (raw) return JSON.parse(raw);
    } catch {}
    return null;
  }

  getDeltaReport(): AdminDeltaReport {
    const snapshot = this.getVisitSnapshot();
    const users = this.getUsers();
    const testimonials = this.getTestimonials();
    const contacts = this.getContactMessages();
    const chatbotLogs = this.getChatbotLogs();

    if (!snapshot) {
      const nonAdminUsers = users.filter((u) => u.role !== 'super_admin');
      return {
        isFirstVisit: true,
        lastVisitedAt: null,
        newUsers: nonAdminUsers,
        newTestimonials: testimonials,
        newContacts: contacts,
        newChatbotLogs: chatbotLogs,
        totalNewCount:
          nonAdminUsers.length + testimonials.length + contacts.length + chatbotLogs.length,
      };
    }

    const prevUsers = new Set(snapshot.userIds || []);
    const prevTestimonials = new Set(snapshot.testimonialIds || []);
    const prevContacts = new Set(snapshot.contactIds || []);
    const prevLogs = new Set(snapshot.chatbotLogIds || []);

    const newUsers = users.filter((u) => !prevUsers.has(u.id));
    const newTestimonials = testimonials.filter((t) => !prevTestimonials.has(t.id));
    const newContacts = contacts.filter((c) => !prevContacts.has(c.id));
    const newChatbotLogs = chatbotLogs.filter((l) => !prevLogs.has(l.id));

    return {
      isFirstVisit: false,
      lastVisitedAt: snapshot.visitedAt,
      newUsers,
      newTestimonials,
      newContacts,
      newChatbotLogs,
      totalNewCount:
        newUsers.length + newTestimonials.length + newContacts.length + newChatbotLogs.length,
    };
  }

  markVisitSnapshotNow(): AdminVisitSnapshot {
    const snapshot: AdminVisitSnapshot = {
      visitedAt: new Date().toISOString(),
      userIds: this.getUsers().map((u) => u.id),
      contactIds: this.getContactMessages().map((c) => c.id),
      testimonialIds: this.getTestimonials().map((t) => t.id),
      chatbotLogIds: this.getChatbotLogs().map((l) => l.id),
    };
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEYS.LAST_VISIT, JSON.stringify(snapshot));
      dispatchStorageEvent('visit:marked');
    }
    return snapshot;
  }

  async fetchOverviewFromBackend(): Promise<AdminOverviewData | null> {
    const token = this.getAuthSession().token;
    if (!token) return null;
    try {
      const res = await fetch(apiUrl('/admin/overview'), {
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      if (!res.ok) return null;
      const json = await res.json();
      if (json?.success && json?.data) {
        return json.data as AdminOverviewData;
      }
    } catch {
      // Fallback gracefully when backend is unreachable
    }
    return null;
  }

  // Clear data back to default mobile app baseline
  resetAllToSeeds(): void {
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(SEED_USERS));
      localStorage.setItem(STORAGE_KEYS.CONTACT, JSON.stringify([]));
      localStorage.setItem(STORAGE_KEYS.TESTIMONIALS, JSON.stringify([]));
      localStorage.setItem(STORAGE_KEYS.CHATBOT_LOGS, JSON.stringify([]));
      localStorage.removeItem(STORAGE_KEYS.LAST_VISIT);
      dispatchStorageEvent('all:reset');
    }
  }
}

export const adminStorage = new AdminStorageService();
export default adminStorage;
