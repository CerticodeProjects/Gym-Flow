import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, useReducedMotion } from 'motion/react';
import type { AdminTab } from './AdminSidebar';
import { ArrowLeft, ArrowRight, Check, X } from '../ui/icons';
import './AdminHelpTour.css';

interface TourStep {
  id: string;
  tab: AdminTab;
  title: string;
  description: string;
  selector: string;
  padding?: number;
  isTabClickStep?: boolean;
}

const TOUR_STEPS: TourStep[] = [
  // ─── Tab 1: Dashboard (all 6 top Bento cards + 2 bottom queue cards) ───
  {
    id: 'overview-lifters',
    tab: 'overview',
    title: 'Registered Lifters Card',
    description:
      'Tracks your real-time lifter count from SQLite along with Google OAuth adoption and a 7-day growth curve. Scrub across the line chart to inspect daily totals, or click the card to open Users.',
    selector: '.admin-content-viewport .magic-bento:nth-of-type(1) .magic-bento__cell:nth-child(1) .magic-bento__card',
    padding: 6,
  },
  {
    id: 'overview-activity',
    tab: 'overview',
    title: 'Platform Activity Card',
    description:
      'Displays real SQLite activity over the last 7 days—combining new signups, workout logs, session bookings, and submitted reviews.',
    selector: '.admin-content-viewport .magic-bento:nth-of-type(1) .magic-bento__cell:nth-child(2) .magic-bento__card',
    padding: 6,
  },
  {
    id: 'overview-roster',
    tab: 'overview',
    title: 'Registered Lifter Roster Card',
    description:
      'Shows live athletes from SQLite with their Google profile photos, training split focus, and logged workout counts. Click to inspect full profiles in Users.',
    selector: '.admin-content-viewport .magic-bento:nth-of-type(1) .magic-bento__cell:nth-child(3) .magic-bento__card',
    padding: 6,
  },
  {
    id: 'overview-ops',
    tab: 'overview',
    title: 'Live Database Records Card',
    description:
      'Summarizes real-time database operations at a glance: total lifters, session bookings, pending review queue, and unread Contact Us inquiries.',
    selector: '.admin-content-viewport .magic-bento:nth-of-type(1) .magic-bento__cell:nth-child(4) .magic-bento__card',
    padding: 6,
  },
  {
    id: 'overview-ratings',
    tab: 'overview',
    title: 'Testimonial Ratings Card',
    description:
      'Shows the average star rating and 1★–5★ distribution histogram across all reviews. Click this card to open Testimonial Moderation.',
    selector: '.admin-content-viewport .magic-bento:nth-of-type(1) .magic-bento__cell:nth-child(5) .magic-bento__card',
    padding: 6,
  },
  {
    id: 'overview-telemetry',
    tab: 'overview',
    title: 'Database Telemetry Card',
    description:
      'Compact 2×2 record counter pulling live SQLite counts for catalog workouts, workouts logged, session bookings, and Google OAuth-connected users.',
    selector: '.admin-content-viewport .magic-bento:nth-of-type(1) .magic-bento__cell:nth-child(6) .magic-bento__card',
    padding: 6,
  },
  {
    id: 'overview-pending-queue',
    tab: 'overview',
    title: 'Pending Testimonials Queue Card',
    description:
      'Previews newly submitted user feedback awaiting approval before it appears on the live website wall. Click View All to moderate reviews.',
    selector: '.admin-content-viewport .magic-bento:nth-of-type(2) .magic-bento__cell:nth-child(1) .magic-bento__card',
    padding: 6,
  },
  {
    id: 'overview-inquiries-queue',
    tab: 'overview',
    title: 'Recent Contact Inquiries Card',
    description:
      'Shows the latest messages received from your public Contact Us form along with category tags and unread/replied status.',
    selector: '.admin-content-viewport .magic-bento:nth-of-type(2) .magic-bento__cell:nth-child(2) .magic-bento__card',
    padding: 6,
  },
  {
    id: 'overview-to-users',
    tab: 'overview',
    title: 'Click this button',
    description: 'Click the highlighted Users tab on the left to continue to User Management.',
    selector: '.sidebar-nav-link[data-cursor-label="Users"]',
    padding: 6,
    isTabClickStep: true,
  },

  // ─── Tab 2: Users (all 4 KPI cards + Filter/Add + Directory table) ───
  {
    id: 'users-card-total',
    tab: 'users',
    title: 'Total Lifters Card',
    description:
      'Displays the total count of all real registered lifters and administrator accounts synced from your SQLite database.',
    selector: '.admin-stats-grid .stat-card:nth-child(1)',
    padding: 6,
  },
  {
    id: 'users-card-google',
    tab: 'users',
    title: 'Google Verified Card',
    description:
      'Shows how many athletes signed in with Google OAuth along with the percentage linked and today’s signups or total logged workouts.',
    selector: '.admin-stats-grid .stat-card:nth-child(2)',
    padding: 6,
  },
  {
    id: 'users-card-memberships',
    tab: 'users',
    title: 'Memberships Card',
    description:
      'Tracks active Standard Access and Administrator membership accounts across your GymFlow network.',
    selector: '.admin-stats-grid .stat-card:nth-child(3)',
    padding: 6,
  },
  {
    id: 'users-card-suspended',
    tab: 'users',
    title: 'Suspended Accounts Card',
    description:
      'Counts flagged accounts whose access has been suspended so you can monitor or reactivate them quickly.',
    selector: '.admin-stats-grid .stat-card:nth-child(4)',
    padding: 6,
  },
  {
    id: 'users-add-btn',
    tab: 'users',
    title: 'Add New Lifter Button',
    description:
      'Click here to manually register a new athlete with their name, email, training style, and fitness goal.',
    selector: '.view-header-row .specular-button, .view-header-row button',
    padding: 6,
  },
  {
    id: 'users-filter-bar',
    tab: 'users',
    title: 'Search & Status Filter Card',
    description:
      'Search by athlete name, email, or training goal, and filter between All Status, Active Only, or Suspended via GlideSelect.',
    selector: '.admin-filter-bar',
    padding: 6,
  },
  {
    id: 'users-directory-table',
    tab: 'users',
    title: 'Registered Athletes Table',
    description:
      'Inspect every member’s profile photo, membership tier, training focus, workouts logged, streak, and join date—or use the row buttons on the right to view, suspend, or delete with confirmation.',
    selector: '.admin-table-container',
    padding: 6,
  },
  {
    id: 'users-to-inquiries',
    tab: 'users',
    title: 'Click this button',
    description: 'Click the highlighted Inquiries tab on the left to manage Contact Us messages.',
    selector: '.sidebar-nav-link[data-cursor-label="Inquiries"]',
    padding: 6,
    isTabClickStep: true,
  },

  // ─── Tab 3: Inquiries (Filter tabs + Inbox list card + Detail/Reply card) ───
  {
    id: 'contact-filters',
    tab: 'contact',
    title: 'Inquiry Status Filters & Search',
    description:
      'Filter Contact Us messages across All, Unread, Replied, and Archived tabs or search by sender name and subject.',
    selector: '.contact-tabs-row',
    padding: 6,
  },
  {
    id: 'contact-list-card',
    tab: 'contact',
    title: 'Inbound Inquiries List Card',
    description:
      'Browse incoming Contact Us messages on the left. Orange indicator dots mark unread messages waiting for review.',
    selector: '.contact-list-panel',
    padding: 6,
  },
  {
    id: 'contact-detail-card',
    tab: 'contact',
    title: 'Message Reader & Reply Card',
    description:
      'Displays the full inquiry body and sender details on the right so you can read, compose an admin reply, or archive completed threads.',
    selector: '.contact-detail-panel',
    padding: 6,
  },
  {
    id: 'contact-to-reviews',
    tab: 'contact',
    title: 'Click this button',
    description: 'Click the highlighted Reviews tab on the left to moderate athlete testimonials.',
    selector: '.sidebar-nav-link[data-cursor-label="Reviews"]',
    padding: 6,
    isTabClickStep: true,
  },

  // ─── Tab 4: Reviews (Tabs + Add Button + Review Moderation cards) ───
  {
    id: 'reviews-tabs',
    tab: 'testimonials',
    title: 'Moderation Queue Tabs',
    description:
      'Signed-in website users submit reviews into Pending Review first. Switch between Pending Review, Approved (Live), and Rejected / Spam tabs or search quotes.',
    selector: '.testimonials-tabs-bar',
    padding: 6,
  },
  {
    id: 'reviews-add-btn',
    tab: 'testimonials',
    title: 'Add Testimonial Button',
    description:
      'Create a testimonial manually as an admin and choose whether to publish it live immediately or place it in Pending Review.',
    selector: '.view-header-row .specular-button, .view-header-row button',
    padding: 6,
  },
  {
    id: 'reviews-cards',
    tab: 'testimonials',
    title: 'Testimonial Review Cards',
    description:
      'Each card displays the user’s real Google profile picture, star rating, and quote. Approve publishes it onto the public website Testimonials wall; Reject moves it out of the queue.',
    selector: '.testimonials-admin-grid .admin-review-card, .testimonials-admin-grid',
    padding: 6,
  },
  {
    id: 'reviews-to-content',
    tab: 'testimonials',
    title: 'Click this button',
    description: 'Click the highlighted Content tab on the left to open the Canva-style website editor.',
    selector: '.sidebar-nav-link[data-cursor-label="Content"]',
    padding: 6,
    isTabClickStep: true,
  },

  // ─── Tab 5: Content Studio (Top bar + Context bar + Layers panel + Canvas) ───
  {
    id: 'content-topbar',
    tab: 'content',
    title: 'Visual Studio Toolbar',
    description:
      'Switch between Desktop, Tablet, and Mobile views, adjust zoom, Undo or Redo edits, Save Draft, and click Publish Live whenever updates are ready.',
    selector: '.cms-topbar',
    padding: 6,
  },
  {
    id: 'content-context',
    tab: 'content',
    title: 'Formatting & Style Toolbar',
    description:
      'Select any text or image on the canvas to adjust font size, weight, color, alignment, visibility, or reset that element’s overrides.',
    selector: '.cms-context-bar',
    padding: 6,
  },
  {
    id: 'content-layers',
    tab: 'content',
    title: 'Sections & Layers Card',
    description:
      'Jump quickly to Hero, Features, AI Coach, Nutrition, Testimonials, FAQ, Contact Us, or Footer and pick any editable text or image layer.',
    selector: '.cms-layers-rail, .cms-topbar',
    padding: 6,
  },
  {
    id: 'content-canvas',
    tab: 'content',
    title: 'Live Interactive Canvas',
    description:
      'Click any text or photo on the live website preview to style it, double-click text to edit directly inline, or drag & resize elements visually like Canva.',
    selector: '.cms-canvas-stage',
    padding: 6,
  },
  {
    id: 'content-to-agent',
    tab: 'content',
    title: 'Click this button',
    description: 'Click the highlighted Agent tab on the left to open your Gemini Admin Manager.',
    selector: '.sidebar-nav-link[data-cursor-label="Agent"]',
    padding: 6,
    isTabClickStep: true,
  },

  // ─── Tab 6: Agent (Workspace card + 1-row Prompt Bar) ───
  {
    id: 'agent-workspace',
    tab: 'agent',
    title: 'AI Report & Action Card',
    description:
      'Converse naturally with your GymFlow Agent to pull live daily reports, new user counts, chatbot FAQs, and interactive Approve, Decline, and Reply cards.',
    selector: '.agent-hero-card, .agent-messages-list',
    padding: 10,
  },
  {
    id: 'agent-promptbar',
    tab: 'agent',
    title: 'Single-Row Conversational Prompt Bar',
    description:
      'Ask questions naturally, type / for instant slash commands (/today, /reviews, /inbox, /faq, /users), or click + / type @ to target specific data sources.',
    selector: '.agent-promptbar-dock .prompt-bar, .agent-promptbar-dock',
    padding: 8,
  },
];

interface CutoutRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface AdminHelpTourProps {
  isOpen: boolean;
  currentTab: AdminTab;
  onSelectTab: (tab: AdminTab) => void;
  onClose: () => void;
}

function boxesOverlap(
  aLeft: number,
  aTop: number,
  aW: number,
  aH: number,
  bLeft: number,
  bTop: number,
  bW: number,
  bH: number
) {
  return !(aLeft + aW <= bLeft || bLeft + bW <= aLeft || aTop + aH <= bTop || bTop + bH <= aTop);
}

export const AdminHelpTour: React.FC<AdminHelpTourProps> = ({
  isOpen,
  currentTab,
  onSelectTab,
  onClose,
}) => {
  const reduceMotion = useReducedMotion();
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<CutoutRect | null>(null);
  const [typedCount, setTypedCount] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [cardPos, setCardPos] = useState<{ top: number; left: number }>({
    top: 100,
    left: 260,
  });

  const infoRef = useRef<HTMLDivElement>(null);
  const lastSyncedTabRef = useRef<AdminTab>(currentTab);
  const hasDraggedThisStepRef = useRef(false);
  const dragOriginRef = useRef<{
    pointerX: number;
    pointerY: number;
    cardLeft: number;
    cardTop: number;
  } | null>(null);

  const goToStep = useCallback(
    (nextIndex: number) => {
      const clamped = Math.max(0, Math.min(TOUR_STEPS.length - 1, nextIndex));
      const targetStep = TOUR_STEPS[clamped];
      hasDraggedThisStepRef.current = false;
      setStepIndex(clamped);
      if (targetStep && targetStep.tab !== lastSyncedTabRef.current) {
        lastSyncedTabRef.current = targetStep.tab;
        onSelectTab(targetStep.tab);
      }
    },
    [onSelectTab]
  );

  // Start at current tab's first step when Help opens
  useEffect(() => {
    if (!isOpen) return;
    hasDraggedThisStepRef.current = false;
    lastSyncedTabRef.current = currentTab;
    const idx = TOUR_STEPS.findIndex((s) => s.tab === currentTab);
    setStepIndex(idx >= 0 ? idx : 0);
  }, [isOpen]); // intentionally only on open

  // Automatically sync if user clicks a real sidebar tab directly while tour is open
  useEffect(() => {
    if (!isOpen) return;
    if (currentTab !== lastSyncedTabRef.current) {
      lastSyncedTabRef.current = currentTab;
      hasDraggedThisStepRef.current = false;
      const idx = TOUR_STEPS.findIndex((s) => s.tab === currentTab);
      if (idx >= 0) {
        setStepIndex(idx);
      }
    }
  }, [isOpen, currentTab]);

  const step = TOUR_STEPS[stepIndex] ?? TOUR_STEPS[0];

  const clampInfoPos = useCallback((left: number, top: number) => {
    const w = infoRef.current?.offsetWidth || Math.min(390, window.innerWidth - 32);
    const h = infoRef.current?.offsetHeight || 180;
    return {
      left: Math.max(16, Math.min(window.innerWidth - w - 16, left)),
      top: Math.max(16, Math.min(window.innerHeight - h - 16, top)),
    };
  }, []);

  // Measure target element & place floating info cleanly beside/above/below with ZERO overlap
  useLayoutEffect(() => {
    if (!isOpen) return;
    let rafId = 0;
    let settleTimer: number | undefined;
    let lateSettleTimer: number | undefined;

    const findElement = (): HTMLElement | null => {
      const selectors = step.selector.split(',').map((s) => s.trim());
      for (const sel of selectors) {
        const el = document.querySelector<HTMLElement>(sel);
        if (el) {
          const r = el.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) return el;
        }
      }
      return null;
    };

    const measure = () => {
      const el = findElement();
      const infoW = infoRef.current?.offsetWidth || Math.min(390, window.innerWidth - 32);
      const infoH = infoRef.current?.offsetHeight || 185;

      if (!el) {
        setRect(null);
        if (!hasDraggedThisStepRef.current) {
          setCardPos(
            clampInfoPos(
              Math.round(window.innerWidth / 2 - infoW / 2),
              Math.round(window.innerHeight / 2 - infoH / 2)
            )
          );
        }
        return;
      }

      const raw = el.getBoundingClientRect();
      const pad = step.padding ?? 8;
      const top = Math.max(6, raw.top - pad);
      const left = Math.max(6, raw.left - pad);
      const right = Math.min(window.innerWidth - 6, raw.right + pad);
      const bottom = Math.min(window.innerHeight - 6, raw.bottom + pad);
      const width = Math.max(32, right - left);
      const height = Math.max(24, bottom - top);

      setRect({ top, left, width, height });

      if (hasDraggedThisStepRef.current) {
        setCardPos((prev) => clampInfoPos(prev.left, prev.top));
        return;
      }

      const gap = 20;
      const vpPad = 16;

      // Candidate positions strictly guaranteed not to overlap the highlighted spotlight box
      const candidates: { left: number; top: number }[] = [
        // 1. To the right (ideal for sidebar tabs & left-aligned cards)
        {
          left: right + gap,
          top: Math.max(vpPad, Math.min(window.innerHeight - infoH - vpPad, top + height / 2 - infoH / 2)),
        },
        // 2. Directly below (ideal for top toolbars & KPI grids)
        {
          left: Math.max(vpPad, Math.min(window.innerWidth - infoW - vpPad, left)),
          top: bottom + gap,
        },
        // 3. Directly above (ideal for bottom prompt bars & centered suggestions)
        {
          left: Math.max(vpPad, Math.min(window.innerWidth - infoW - vpPad, left)),
          top: top - infoH - gap,
        },
        // 4. To the left (ideal for right-hand buttons/panels)
        {
          left: left - infoW - gap,
          top: Math.max(vpPad, Math.min(window.innerHeight - infoH - vpPad, top)),
        },
      ];

      const valid = candidates.find((c) => {
        const inViewport =
          c.left >= vpPad &&
          c.top >= vpPad &&
          c.left + infoW <= window.innerWidth - vpPad &&
          c.top + infoH <= window.innerHeight - vpPad;
        const overlapsTarget = boxesOverlap(c.left, c.top, infoW, infoH, left, top, width, height);
        return inViewport && !overlapsTarget;
      });

      if (valid) {
        setCardPos(valid);
        return;
      }

      // Fallback: place in whichever viewport corner has maximal clearance from spotlight
      const corners = [
        { left: window.innerWidth - infoW - vpPad, top: window.innerHeight - infoH - vpPad },
        { left: window.innerWidth - infoW - vpPad, top: vpPad },
        { left: vpPad, top: window.innerHeight - infoH - vpPad },
        { left: vpPad, top: vpPad },
      ];
      const clearCorner =
        corners.find((c) => !boxesOverlap(c.left, c.top, infoW, infoH, left, top, width, height)) ||
        corners[0];
      setCardPos(clampInfoPos(clearCorner.left, clearCorner.top));
    };

    const target = findElement();
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    rafId = requestAnimationFrame(measure);
    settleTimer = window.setTimeout(measure, 180);
    lateSettleTimer = window.setTimeout(measure, 520);

    const onReflow = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(measure);
    };
    window.addEventListener('resize', onReflow);
    window.addEventListener('scroll', onReflow, true);

    return () => {
      cancelAnimationFrame(rafId);
      if (settleTimer) clearTimeout(settleTimer);
      if (lateSettleTimer) clearTimeout(lateSettleTimer);
      window.removeEventListener('resize', onReflow);
      window.removeEventListener('scroll', onReflow, true);
    };
  }, [isOpen, step, currentTab, clampInfoPos]);

  // Allow dragging the frameless guide text anywhere on the blurred background
  const handleDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest('button')) return;

    e.preventDefault();
    hasDraggedThisStepRef.current = true;
    setIsDragging(true);
    dragOriginRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      cardLeft: cardPos.left,
      cardTop: cardPos.top,
    };
  };

  useEffect(() => {
    if (!isDragging) return;
    const onMove = (e: PointerEvent) => {
      const origin = dragOriginRef.current;
      if (!origin) return;
      const dx = e.clientX - origin.pointerX;
      const dy = e.clientY - origin.pointerY;
      setCardPos(clampInfoPos(origin.cardLeft + dx, origin.cardTop + dy));
    };
    const onUp = () => {
      setIsDragging(false);
      dragOriginRef.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [isDragging, clampInfoPos]);

  // Letter-by-letter typewriter animation for explanation text
  useEffect(() => {
    if (!isOpen) return;
    const reduce =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      setTypedCount(step.description.length);
      return;
    }

    setTypedCount(0);
    const total = step.description.length;
    const interval = window.setInterval(() => {
      setTypedCount((prev) => {
        if (prev >= total) {
          clearInterval(interval);
          return prev;
        }
        return prev + 1;
      });
    }, 15);

    return () => clearInterval(interval);
  }, [isOpen, step.id, step.description]);

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowRight' && !step.isTabClickStep) {
        e.preventDefault();
        goToStep(stepIndex + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goToStep(stepIndex - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, stepIndex, goToStep, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  const isTyping = typedCount < step.description.length;
  const visibleText = step.description.slice(0, typedCount);
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STEPS.length - 1;

  return createPortal(
    <div className="admin-tour-root" role="dialog" aria-modal="true" aria-label="Admin Interactive Guide">
      {/* 4 blurred backdrop panes framing the sharp, clickable spotlight element */}
      {rect ? (
        <>
          <div
            className="admin-tour-blur-pane"
            style={{ top: 0, left: 0, width: '100vw', height: `${rect.top}px` }}
            onClick={onClose}
          />
          <div
            className="admin-tour-blur-pane"
            style={{
              top: `${rect.top}px`,
              left: 0,
              width: `${rect.left}px`,
              height: `${rect.height}px`,
            }}
            onClick={onClose}
          />
          <div
            className="admin-tour-blur-pane"
            style={{
              top: `${rect.top}px`,
              left: `${rect.left + rect.width}px`,
              width: `${Math.max(0, window.innerWidth - (rect.left + rect.width))}px`,
              height: `${rect.height}px`,
            }}
            onClick={onClose}
          />
          <div
            className="admin-tour-blur-pane"
            style={{
              top: `${rect.top + rect.height}px`,
              left: 0,
              width: '100vw',
              height: `${Math.max(0, window.innerHeight - (rect.top + rect.height))}px`,
            }}
            onClick={onClose}
          />
          <div
            className="admin-tour-spotlight-stage"
            style={{
              top: `${rect.top}px`,
              left: `${rect.left}px`,
              width: `${rect.width}px`,
              height: `${rect.height}px`,
            }}
          >
            {/* Desktop-style drag selection marquee box drawn smoothly top-left -> bottom-right */}
            <motion.div
              key={`marquee-${step.id}`}
              className="admin-tour-marquee-box"
              initial={
                reduceMotion
                  ? { width: '100%', height: '100%', opacity: 1 }
                  : { width: '0%', height: '0%', opacity: 0.25 }
              }
              animate={{
                width: reduceMotion ? '100%' : ['0%', '0%', '100%', '100%'],
                height: reduceMotion ? '100%' : ['0%', '0%', '100%', '100%'],
                opacity: reduceMotion ? 1 : [0, 0.85, 1, 1],
              }}
              transition={
                reduceMotion
                  ? { duration: 0 }
                  : {
                      duration: 0.78,
                      times: [0, 0.16, 0.86, 1],
                      ease: [0.22, 1, 0.36, 1],
                    }
              }
            />

            {/* Subtle hold-click ripple when cursor presses down at top-left */}
            {!reduceMotion && (
              <motion.span
                key={`ripple-${step.id}`}
                className="admin-tour-click-ripple"
                initial={{ scale: 0.3, opacity: 0 }}
                animate={{
                  scale: [0.3, 0.3, 1.5, 2],
                  opacity: [0, 0, 0.85, 0],
                }}
                transition={{
                  duration: 0.65,
                  times: [0, 0.14, 0.32, 0.6],
                  ease: 'easeOut',
                }}
              />
            )}

            {/* Smooth pointer cursor holding click and dragging selection diagonally */}
            {!reduceMotion && (
              <motion.svg
                key={`cursor-${step.id}`}
                className="admin-tour-drag-cursor"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                initial={{ left: '-16px', top: '-16px', scale: 1, opacity: 0 }}
                animate={{
                  left: ['-16px', '0%', '100%', '100%'],
                  top: ['-16px', '0%', '100%', '100%'],
                  scale: [1, 0.84, 0.84, 1],
                  opacity: [0, 1, 1, 0],
                }}
                transition={{
                  duration: 0.92,
                  times: [0, 0.16, 0.84, 1],
                  ease: [0.22, 1, 0.36, 1],
                }}
              >
                <path
                  d="M4.5 3.2L18.4 13.1C19 13.5 18.7 14.5 18 14.6L12.1 15.4L9.2 20.6C8.8 21.3 7.8 21.1 7.6 20.4L3.4 4.2C3.2 3.5 3.9 2.8 4.5 3.2Z"
                  fill="#ffffff"
                  stroke="#09090b"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
              </motion.svg>
            )}
          </div>
        </>
      ) : (
        <div
          className="admin-tour-blur-pane"
          style={{ inset: 0 }}
          onClick={onClose}
        />
      )}

      {/* Frameless guide laid directly on the blurred background, auto-moving & draggable */}
      <div
        ref={infoRef}
        className={`admin-tour-floating${isDragging ? ' is-dragging' : ' is-smooth'}`}
        style={{ top: `${cardPos.top}px`, left: `${cardPos.left}px` }}
        onPointerDown={handleDragStart}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="admin-tour-top-meta">
          <span className="admin-tour-step-meta">
            <span className="admin-tour-grip-dots" aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
              <span />
              <span />
            </span>
            <span>
              Step {stepIndex + 1} of {TOUR_STEPS.length}
            </span>
          </span>
          <button
            type="button"
            className="admin-tour-close"
            onClick={onClose}
            aria-label="Close tutorial"
          >
            <X size={14} />
          </button>
        </div>

        {step.isTabClickStep ? (
          <div className="admin-tour-pointer-row">
            <span className="admin-tour-point-arrow" aria-hidden="true">
              <ArrowLeft size={16} />
            </span>
            <h3 className="admin-tour-title" style={{ marginBottom: 0 }}>
              {step.title}
            </h3>
          </div>
        ) : (
          <h3 className="admin-tour-title">{step.title}</h3>
        )}
        <p
          className="admin-tour-body"
          onClick={() => {
            if (isTyping) setTypedCount(step.description.length);
          }}
          title={isTyping ? 'Click to reveal full text' : undefined}
        >
          {visibleText}
          {isTyping && <span className="admin-tour-caret" aria-hidden="true" />}
        </p>

        {!step.isTabClickStep && (
          <div className="admin-tour-footer">
            <button
              type="button"
              className="admin-tour-btn secondary"
              disabled={isFirst}
              onClick={() => goToStep(stepIndex - 1)}
            >
              <ArrowLeft size={13} />
              <span>Prev</span>
            </button>

            {isLast ? (
              <button type="button" className="admin-tour-btn primary" onClick={onClose}>
                <Check size={13} />
                <span>Finish Tour</span>
              </button>
            ) : (
              <button
                type="button"
                className="admin-tour-btn primary"
                onClick={() => goToStep(stepIndex + 1)}
              >
                <span>Next</span>
                <ArrowRight size={13} />
              </button>
            )}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};

export default AdminHelpTour;
