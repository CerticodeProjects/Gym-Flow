import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Send,
  RotateCcw,
  ArrowRight,
} from './ui/icons';
import { LatticeLoader } from './LatticeLoader';
import { adminStorage } from '../services/adminStorage';
import { apiUrl } from '../services/apiConfig';
import gymflowWordmark from '../assets/gymflow-wordmark-tight.png';
import './ChatbotSidePanel.css';

interface ChatMessage {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  time: string;
  isStreaming?: boolean;
  actions?: Array<{
    label: string;
    href?: string;
    onClickType?: string;
  }>;
}

// ─── Starting Phrases from Mobile AI Coach (GREETING_VARIANTS) ───────────────
const STARTING_PHRASES = [
  'The floor is yours',
  'The mic is yours',
  'Ready when you are',
  'What are we crushing today?',
  'The barbell is yours',
  'Locked in and ready',
  'How can I coach you today?',
  "Let's make progress",
];

interface PresetQuestion {
  label: string;
  query: string;
}

const PRESET_QUESTIONS: PresetQuestion[] = [
  {
    label: 'Daily protein target?',
    query: 'How much protein do I need today for hypertrophy?',
  },
  {
    label: 'Squat depth',
    query: 'How can I improve my squat depth without hip pinch?',
  },
  {
    label: '4-day split',
    query: 'Build a 4-day muscle workout split for hypertrophy',
  },
  {
    label: 'Pre-workout snack ideas',
    query: 'What is an optimal pre-workout meal 45m before lifting?',
  },
  {
    label: 'Offline mode?',
    query: 'Does GymFlow work offline without wifi?',
  },
  {
    label: '45m Push Routine',
    query: 'Recommend a 45m hypertrophy push workout routine',
  },
  {
    label: 'Voice coach?',
    query: 'How does hands-free voice coaching work?',
  },
  {
    label: 'How 1RM works?',
    query: 'How does GymFlow calculate my 1RM and volume load?',
  },
];

const INITIAL_MESSAGES: ChatMessage[] = [];

export const ChatbotSidePanel: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [showTooltip, setShowTooltip] = useState(false);
  const [greetingIndex, setGreetingIndex] = useState(() =>
    Math.floor(Math.random() * STARTING_PHRASES.length)
  );
  const [chatSessionKey, setChatSessionKey] = useState(0);
  const [isResetting, setIsResetting] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const streamIntervalRef = useRef<number | null>(null);
  const botTimerRef = useRef<number | null>(null);
  const resetTimerRef = useRef<number | null>(null);
  const sendMessageRef = useRef<(textToSend?: string) => void>(() => {});

  // Clear timers on component unmount
  useEffect(() => {
    return () => {
      if (streamIntervalRef.current) clearInterval(streamIntervalRef.current);
      if (botTimerRef.current) clearTimeout(botTimerRef.current);
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    };
  }, []);

  // Update starting phrase on panel open
  useEffect(() => {
    if (isOpen) {
      setGreetingIndex((prev) => (prev + 1) % STARTING_PHRASES.length);
    }
  }, [isOpen]);

  // Auto-scroll when new message appears or during active streaming
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isTyping, isStreaming, isOpen]);

  // Focus input when opened
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        inputRef.current?.focus();
      }, 300);
    }
  }, [isOpen]);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  // Global listener to open coach from FAQ, Exercise modal, etc.
  useEffect(() => {
    const handleGlobalOpen = (e: Event) => {
      const detail = (e as CustomEvent<{ query?: string; autoSend?: boolean }>).detail;
      setIsOpen(true);
      if (detail?.query) {
        if (detail.autoSend) {
          setTimeout(() => {
            sendMessageRef.current(detail.query);
          }, 80);
        } else {
          setInputValue(detail.query);
        }
      }
    };
    window.addEventListener('gymflow:open-chatbot', handleGlobalOpen);
    return () => window.removeEventListener('gymflow:open-chatbot', handleGlobalOpen);
  }, []);

  const getCurrentTime = () => {
    const now = new Date();
    return now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const handleSendMessage = async (textToSend?: string) => {
    const q = (textToSend || inputValue).trim();
    if (!q || isTyping || isStreaming) return;

    if (streamIntervalRef.current) {
      clearInterval(streamIntervalRef.current);
      streamIntervalRef.current = null;
    }
    if (botTimerRef.current) {
      clearTimeout(botTimerRef.current);
      botTimerRef.current = null;
    }

    const userMsg: ChatMessage = {
      id: 'msg-' + Date.now(),
      sender: 'user',
      text: q,
      time: getCurrentTime(),
    };

    // Track real visitor chatbot questions in SQLite + local telemetry
    adminStorage.logChatbotQuestion(q);

    const historyForApi = [...messages.slice(-8), userMsg].map((m) => ({
      role: m.sender === 'user' ? 'user' : 'assistant',
      content: m.text,
    }));

    setMessages((prev) => [...prev, userMsg]);
    setInputValue('');
    setIsTyping(true);

    // Build fallback offline response in case backend AI Coach is unreachable
    const buildOfflineFallback = (): { text: string; actions?: ChatMessage['actions'] } => {
      const lower = q.toLowerCase();
      if (lower.includes('protein') || lower.includes('macro') || lower.includes('nutrition')) {
        return {
          text:
            "**Optimal Daily Protein Intake for Hypertrophy**:\n\n" +
            "• **Evidence-Based Range**: Aim for **1.8g–2.2g per kg of bodyweight** (0.8g–1.0g per lb). For an 80kg lifter, that is **144g–176g daily**.\n" +
            "• **Per-Meal Distribution**: Consume 0.40–0.55g/kg across 3–5 feedings to stimulate muscle protein synthesis (MPS) repeatedly.",
          actions: [
            { label: 'Explore Features', href: '#features' },
            { label: 'Download App', href: '#download' },
          ],
        };
      }
      if (lower.includes('squat') || lower.includes('depth') || lower.includes('mobility')) {
        return {
          text:
            "**3 Evidence-Based Cues to Improve Squat Depth**:\n\n" +
            "1. **Elevate Heels 0.5–1 Inch**: Decreases ankle dorsiflexion requirement.\n" +
            "2. **Turn Toes 25°–30° Outward**: Opens the hip socket cleanly.\n" +
            "3. **3-Second Pause Squats**: Builds control in the bottom hole with 60–65% 1RM.",
          actions: [{ label: 'View Exercise Library', href: '#exercises' }],
        };
      }
      if (lower.includes('1rm') || lower.includes('volume') || lower.includes('pr') || lower.includes('analytic') || lower.includes('track')) {
        return {
          text:
            "**GymFlow Real-Time PR Analytics**:\n\n" +
            "• **1RM Estimation**: Uses Brzycki & Epley formulas dynamically after every logged set.\n" +
            "• **Total Volume Load**: Tracks Sets × Reps × Weight across each muscle group.",
          actions: [{ label: 'View Analytics Feature', href: '#features' }],
        };
      }
      if (lower.includes('push') || lower.includes('chest') || lower.includes('routine') || lower.includes('workout') || lower.includes('split')) {
        return {
          text:
            "Here is an optimized **45-minute Hypertrophy Push Routine**:\n\n" +
            "1. **Incline DB Bench Press**: 3 sets × 8–10 reps\n" +
            "2. **Barbell Flat Bench**: 3 sets × 6–8 reps\n" +
            "3. **Cable Lateral Raises**: 4 sets × 12–15 reps\n" +
            "4. **Overhead Rope Tricep Extension**: 3 sets × 10–12 reps",
          actions: [
            { label: 'Explore 200+ Exercises', href: '#exercises' },
            { label: 'Download App', href: '#download' },
          ],
        };
      }
      return {
        text:
          "Great question! GymFlow combines progressive overload tracking, hands-free voice rest coaching, 1RM analytics, and offline-first logging so every gym session counts.",
        actions: [
          { label: 'Recommend Workout Routine', onClickType: 'routine' },
          { label: 'How 1RM Works', onClickType: '1rm' },
        ],
      };
    };

    const startStreamingReply = (botResponse: string, actions?: ChatMessage['actions']) => {
      setIsTyping(false);
      setIsStreaming(true);

      const botMsgId = 'msg-' + Date.now();
      const initialBotMsg: ChatMessage = {
        id: botMsgId,
        sender: 'bot',
        text: '',
        time: getCurrentTime(),
        isStreaming: true,
        actions: undefined,
      };

      setMessages((prev) => [...prev, initialBotMsg]);

      let charIndex = 0;
      const tickSpeed = 18;

      streamIntervalRef.current = window.setInterval(() => {
        charIndex = Math.min(botResponse.length, charIndex + Math.floor(Math.random() * 4) + 3);
        const streamedText = botResponse.slice(0, charIndex);
        const isDone = charIndex >= botResponse.length;

        setMessages((prev) =>
          prev.map((m) =>
            m.id === botMsgId
              ? {
                  ...m,
                  text: streamedText,
                  isStreaming: !isDone,
                  actions: isDone ? actions : undefined,
                }
              : m
          )
        );

        if (isDone) {
          if (streamIntervalRef.current) {
            clearInterval(streamIntervalRef.current);
            streamIntervalRef.current = null;
          }
          setIsStreaming(false);
        }
      }, tickSpeed);
    };

    try {
      const res = await fetch(apiUrl('/chat'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ source: 'website', messages: historyForApi }),
      });

      if (res.ok) {
        const json = await res.json();
        const liveContent = typeof json?.content === 'string' ? json.content.trim() : '';
        if (liveContent) {
          const lower = q.toLowerCase();
          const quickActions: ChatMessage['actions'] =
            lower.includes('download') || lower.includes('apk') || lower.includes('install')
              ? [{ label: 'Download App Section', href: '#download' }]
              : lower.includes('contact') || lower.includes('support') || lower.includes('email')
                ? [{ label: 'Contact Us', href: '#contact' }]
                : lower.includes('1rm')
                  ? [{ label: 'View Analytics Feature', href: '#features' }]
                  : lower.includes('exercise') || lower.includes('squat')
                    ? [{ label: 'View Exercise Library', href: '#exercises' }]
                    : [{ label: 'Explore Features', href: '#features' }];
          startStreamingReply(liveContent, quickActions);
          return;
        }
      }
    } catch {
      // Fallback below when backend AI is offline
    }

    const fallback = buildOfflineFallback();
    startStreamingReply(fallback.text, fallback.actions);
  };

  sendMessageRef.current = handleSendMessage;

  const handleResetChat = () => {
    if (isResetting) return;
    if (streamIntervalRef.current) {
      clearInterval(streamIntervalRef.current);
      streamIntervalRef.current = null;
    }
    if (botTimerRef.current) {
      clearTimeout(botTimerRef.current);
      botTimerRef.current = null;
    }
    if (resetTimerRef.current) {
      clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }

    setIsResetting(true);
    setIsStreaming(false);
    setIsTyping(false);

    // Wait for current contents to vanish cleanly, then mount refreshed session
    resetTimerRef.current = window.setTimeout(() => {
      setMessages(INITIAL_MESSAGES);
      setInputValue('');
      setGreetingIndex((prev) => (prev + 1) % STARTING_PHRASES.length);
      setChatSessionKey((prev) => prev + 1);
      setIsResetting(false);
      resetTimerRef.current = null;
      window.setTimeout(() => inputRef.current?.focus(), 60);
    }, 240);
  };

  const handleActionClick = (action: { label: string; href?: string; onClickType?: string }) => {
    if (action.href) {
      setIsOpen(false);
      if (action.href === '#exercises') {
        window.location.hash = '#exercises';
        window.scrollTo({ top: 0, behavior: 'instant' });
        return;
      }
      const target = document.querySelector(action.href);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
      }
    } else if (action.onClickType === 'routine') {
      handleSendMessage('Recommend a 45m Push Routine');
    } else if (action.onClickType === '1rm') {
      handleSendMessage('How does GymFlow calculate my 1RM and volume load?');
    }
  };

  return (
    <>
      {/* ─── Detailed Rotating 20 KG Olympic Plate Chatbot Button ───── */}
      <motion.button
        type="button"
        className="chatbot-trigger-btn cursor-target"
        data-cursor-label={isOpen ? 'Close' : 'Chat'}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={isOpen ? 'Close AI Coach side panel' : 'Open GymFlow AI Coach'}
        whileHover={{ scale: 1.06 }}
        whileTap={{ scale: 0.94 }}
        onMouseEnter={() => setShowTooltip(true)}
        onMouseLeave={() => setShowTooltip(false)}
      >
        <div className={`gym-plate-spin-wrapper ${!isOpen ? 'is-spinning' : 'is-open'}`}>
          <svg
            viewBox="0 0 100 100"
            className="gym-plate-svg"
            aria-hidden="true"
          >
            <defs>
              <radialGradient id="plateBodyGrad" cx="40%" cy="35%" r="65%">
                <stop offset="0%" stopColor="#2e2e36" />
                <stop offset="55%" stopColor="#1a1a1f" />
                <stop offset="100%" stopColor="#0c0c0e" />
              </radialGradient>
              <linearGradient id="plateRimBevel" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#52525c" />
                <stop offset="45%" stopColor="#27272d" />
                <stop offset="100%" stopColor="#09090b" />
              </linearGradient>
              <linearGradient id="steelBushingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="25%" stopColor="#e4e4e7" />
                <stop offset="55%" stopColor="#71717a" />
                <stop offset="85%" stopColor="#a1a1aa" />
                <stop offset="100%" stopColor="#3f3f46" />
              </linearGradient>
              <radialGradient id="plateRecessGrad" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#16161b" />
                <stop offset="80%" stopColor="#111114" />
                <stop offset="100%" stopColor="#08080a" />
              </radialGradient>
              <path id="plateTopArc" d="M 19,50 A 31,31 0 0,1 81,50" fill="none" />
              <path id="plateBottomArc" d="M 81,50 A 31,31 0 0,1 19,50" fill="none" />
            </defs>

            {/* Outer Rim Lip & Bevel */}
            <circle cx="50" cy="50" r="47.5" fill="url(#plateRimBevel)" stroke="#52525b" strokeWidth="0.8" />
            <circle cx="50" cy="50" r="43.5" fill="url(#plateBodyGrad)" stroke="#18181b" strokeWidth="1" />
            <circle cx="50" cy="50" r="40" fill="none" stroke="rgba(255, 255, 255, 0.08)" strokeWidth="0.8" />

            {/* Recessed Center Surface */}
            <circle cx="50" cy="50" r="38" fill="url(#plateRecessGrad)" stroke="rgba(0, 0, 0, 0.7)" strokeWidth="1" />
            <circle cx="50" cy="50" r="23" fill="none" stroke="rgba(255, 255, 255, 0.05)" strokeWidth="0.6" strokeDasharray="2 1.5" />

            {/* Symmetrical Ergonomic Grip Cutouts (Left & Right) */}
            <rect x="11.5" y="40" width="6" height="20" rx="3" fill="#070709" stroke="#3f3f46" strokeWidth="0.7" />
            <rect x="12.5" y="41.5" width="4" height="17" rx="2" fill="#000000" stroke="rgba(255, 255, 255, 0.12)" strokeWidth="0.4" />

            <rect x="82.5" y="40" width="6" height="20" rx="3" fill="#070709" stroke="#3f3f46" strokeWidth="0.7" />
            <rect x="83.5" y="41.5" width="4" height="17" rx="2" fill="#000000" stroke="rgba(255, 255, 255, 0.12)" strokeWidth="0.4" />

            {/* Molded Typography Along Top and Bottom Arcs */}
            <text fill="#ffffff" fontSize="7.2" fontWeight="800" letterSpacing="2.2" textAnchor="middle" className="plate-text">
              <textPath href="#plateTopArc" startOffset="50%">GYMFLOW</textPath>
            </text>

            <text fill="#ffffff" fontSize="8" fontWeight="900" letterSpacing="1.8" textAnchor="middle" className="plate-text">
              <textPath href="#plateBottomArc" startOffset="50%">20 KG</textPath>
            </text>

            {/* Stainless Steel Olympic Collar Bushing */}
            <circle cx="50" cy="50" r="13.5" fill="url(#steelBushingGrad)" stroke="#a1a1aa" strokeWidth="0.8" />
            <circle cx="50" cy="50" r="11" fill="#202024" stroke="#52525b" strokeWidth="0.6" />
            <circle cx="50" cy="50" r="7.5" fill="#08080a" stroke="#27272a" strokeWidth="0.8" />
            <circle cx="50" cy="50" r="4.5" fill="#000000" />

            {/* Stainless Steel Bushing Rivets */}
            <circle cx="58.6" cy="45" r="0.9" fill="#f4f4f5" stroke="#71717a" strokeWidth="0.3" />
            <circle cx="41.4" cy="45" r="0.9" fill="#f4f4f5" stroke="#71717a" strokeWidth="0.3" />
            <circle cx="50" cy="60" r="0.9" fill="#f4f4f5" stroke="#71717a" strokeWidth="0.3" />
          </svg>
        </div>

        {/* Center Close Icon when open */}
        <AnimatePresence>
          {isOpen && (
            <motion.div
              key="plate-close-icon"
              className="chatbot-plate-close-overlay"
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.6, opacity: 0 }}
              transition={{ duration: 0.18 }}
            >
              <X size={20} color="#ffffff" strokeWidth={2.5} />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Hover Tooltip (Without Bot Icon) */}
        <AnimatePresence>
          {showTooltip && !isOpen && (
            <motion.div
              className="chatbot-trigger-tooltip"
              initial={{ opacity: 0, x: 8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 8 }}
              transition={{ duration: 0.18 }}
            >
              <span>Ask GymFlow AI Coach</span>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.button>

      {/* ─── Smooth Side Panel & Backdrop ───────────────────────────── */}
      <AnimatePresence>
        {isOpen && (
          <>
            {/* Backdrop Overlay with Smooth Fade */}
            <motion.div
              key="chatbot-backdrop"
              className="chatbot-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.28, ease: 'easeOut' }}
              onClick={() => setIsOpen(false)}
            />

            {/* Slide-In Side Panel with High-Precision Spring Physics */}
            <motion.aside
              key="chatbot-sidepanel"
              className="chatbot-sidepanel"
              initial={{ x: '100%', opacity: 0.4 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: '100%', opacity: 0.4 }}
              transition={{
                type: 'spring',
                damping: 30,
                stiffness: 300,
                mass: 0.9,
              }}
              role="dialog"
              aria-modal="true"
              aria-label="GymFlow AI Assistant"
            >
              {/* Header */}
              <div className="chatbot-header">
                <div className="chatbot-header-left">
                  <div className="chatbot-header-info">
                    <div className="chatbot-header-title">
                      <img
                        src={gymflowWordmark}
                        alt="GymFlow"
                        style={{
                          height: '18px',
                          width: 'auto',
                          display: 'block',
                          objectFit: 'contain',
                        }}
                      />
                    </div>
                  </div>
                </div>

                <div className="chatbot-header-actions">
                  <motion.button
                    type="button"
                    className="chatbot-icon-btn cursor-target"
                    data-cursor-label="Reset"
                    onClick={handleResetChat}
                    disabled={isResetting}
                    title="Reset chat conversation"
                    aria-label="Reset chat"
                    whileTap={{ scale: 0.9 }}
                  >
                    <motion.span
                      style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                      animate={{ rotate: isResetting ? -360 : 0 }}
                      transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
                    >
                      <RotateCcw size={15} />
                    </motion.span>
                  </motion.button>

                  <button
                    type="button"
                    className="chatbot-icon-btn cursor-target"
                    data-cursor-label="Close"
                    onClick={() => setIsOpen(false)}
                    title="Close side panel"
                    aria-label="Close panel"
                  >
                    <X size={17} />
                  </button>
                </div>
              </div>

              {/* Scrollable Messages Body */}
              <div className="chatbot-messages-body" data-lenis-prevent>
                <AnimatePresence mode="wait">
                  {!isResetting && (
                    <motion.div
                      key={`chat-session-${chatSessionKey}`}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '16px',
                        width: '100%',
                      }}
                      initial={{ opacity: 0, y: 14, scale: 0.98, filter: 'blur(6px)' }}
                      animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
                      exit={{ opacity: 0, y: -12, scale: 0.96, filter: 'blur(6px)' }}
                      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                    >
                      <AnimatePresence mode="wait">
                        {messages.length > 0 || isTyping ? (
                          <motion.div
                            key="chat-thread"
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '16px',
                              width: '100%',
                            }}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0, y: -8, filter: 'blur(4px)' }}
                            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                          >
                            {messages.length > 0 && (
                              <div className="chatbot-time-divider">
                                Today · GymFlow AI Coach Online
                              </div>
                            )}

                            {messages.map((m) => (
                              <motion.div
                                key={m.id}
                                className={`chatbot-msg-row ${m.sender}`}
                                initial={{ opacity: 0, y: 10, scale: 0.98 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                              >
                                <div className={`chatbot-bubble ${m.sender}`}>
                                  {m.text.split('\n\n').map((para, i, arr) => (
                                    <p key={i}>
                                      {para.split('\n').map((line, j) => {
                                        // Simple parser for bold text (**text**)
                                        const parts = line.split(/(\*\*.*?\*\*)/g);
                                        return (
                                          <React.Fragment key={j}>
                                            {parts.map((part, k) => {
                                              if (
                                                part.startsWith('**') &&
                                                part.endsWith('**')
                                              ) {
                                                return <strong key={k}>{part.slice(2, -2)}</strong>;
                                              }
                                              return part;
                                            })}
                                            {j < para.split('\n').length - 1 && <br />}
                                          </React.Fragment>
                                        );
                                      })}
                                      {/* Live typing cursor on the final paragraph while streaming */}
                                      {m.isStreaming && i === arr.length - 1 && (
                                        <span
                                          className="chatbot-streaming-cursor"
                                          aria-hidden="true"
                                        />
                                      )}
                                    </p>
                                  ))}

                                  {/* Bot Action Chips — fade in smoothly when typing completes */}
                                  {!m.isStreaming && m.actions && m.actions.length > 0 && (
                                    <motion.div
                                      className="chatbot-msg-actions"
                                      initial={{ opacity: 0, y: 4 }}
                                      animate={{ opacity: 1, y: 0 }}
                                      transition={{ duration: 0.25 }}
                                    >
                                      {m.actions.map((act, idx) => (
                                        <button
                                          key={idx}
                                          type="button"
                                          className="chatbot-action-chip cursor-target"
                                          data-cursor-label="Open"
                                          onClick={() => handleActionClick(act)}
                                        >
                                          <span>{act.label}</span>
                                          <ArrowRight size={12} />
                                        </button>
                                      ))}
                                    </motion.div>
                                  )}
                                </div>
                              </motion.div>
                            ))}

                            {/* Formulating / Thinking Indicator with Micro-Matrix LatticeLoader */}
                            {isTyping && (
                              <motion.div
                                className="chatbot-msg-row bot"
                                initial={{ opacity: 0, y: 6 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0 }}
                              >
                                <div className="chatbot-lattice-wrap">
                                  <LatticeLoader
                                    label="Synthesizing routine & PR insights..."
                                    pattern="orbit"
                                    color="#ffffff"
                                    doneColor="#ffffff"
                                    glowColor="#ffffff"
                                    shape="round"
                                    grid={3}
                                    cellSize={5}
                                    gap={2.5}
                                    fontSize={12}
                                    showTimer={true}
                                    status="working"
                                  />
                                </div>
                              </motion.div>
                            )}
                          </motion.div>
                        ) : (
                          /* Empty State with Starting Phrases (Copied from Mobile AI Coach) */
                          <motion.div
                            key="chat-empty-state"
                            className="chatbot-empty-state"
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -10, scale: 0.97, filter: 'blur(5px)' }}
                            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                          >
                            <div className="chatbot-greeting-wrap">
                              <motion.h2
                                key={greetingIndex}
                                initial={{ opacity: 0, y: 8, scale: 0.98 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                                className="chatbot-empty-greeting cursor-target"
                                data-cursor-label="Shuffle"
                                onClick={() =>
                                  setGreetingIndex((prev) => (prev + 1) % STARTING_PHRASES.length)
                                }
                                title="Click to shuffle coach phrase"
                              >
                                {STARTING_PHRASES[greetingIndex]}
                              </motion.h2>
                              <p className="chatbot-empty-sub">
                                Ask anything about hypertrophy splits, 1RM analytics, nutrition, or
                                live recovery pacing.
                              </p>
                            </div>

                            <div className="chatbot-suggestions-wrap">
                              <span className="chatbot-suggestions-label">Suggested Questions</span>
                              <div className="chatbot-suggestions-grid">
                                {PRESET_QUESTIONS.map((q, idx) => (
                                  <motion.button
                                    key={idx}
                                    type="button"
                                    className="chatbot-suggest-btn cursor-target"
                                    data-cursor-label="Ask"
                                    initial={{ opacity: 0, y: 6, scale: 0.96 }}
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    transition={{
                                      duration: 0.22,
                                      delay: 0.04 + idx * 0.025,
                                      ease: [0.16, 1, 0.3, 1],
                                    }}
                                    onClick={() => handleSendMessage(q.query)}
                                  >
                                    <span>{q.label}</span>
                                  </motion.button>
                                ))}
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div ref={messagesEndRef} />
              </div>

              {/* Footer Input Form */}
              <div className="chatbot-footer">
                <form
                  className="chatbot-input-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSendMessage();
                  }}
                >
                  <input
                    ref={inputRef}
                    type="text"
                    className="chatbot-input-field"
                    placeholder="Ask about workouts, splits, 1RM..."
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    disabled={isTyping || isStreaming}
                  />

                  <button
                    type="submit"
                    className="chatbot-send-btn cursor-target"
                    data-cursor-label="Send"
                    disabled={!inputValue.trim() || isTyping || isStreaming}
                    aria-label="Send message to GymFlow Coach"
                  >
                    <Send size={15} />
                  </button>
                </form>
                <div className="chatbot-footer-caption">
                  GymFlow AI Coach · Trained on athletic progressive overload principles
                </div>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
};

export default ChatbotSidePanel;
