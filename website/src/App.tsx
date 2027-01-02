import React, { useState, useEffect, useRef } from 'react';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { Navbar } from './components/Navbar';
import LaserFlow from './components/LaserFlow';
import TargetCursor from './components/TargetCursor';
import AnimatedContent from './components/AnimatedContent';
import MarketingButton from './components/ui/MarketingButton';
import { BentoFeatures } from './components/BentoFeatures';
import { AiCoachSection } from './components/AiCoachSection';
import { NutritionScannerSection } from './components/NutritionScannerSection';
import { ExerciseLibraryScreen } from './components/ExerciseLibraryScreen';
import { DeleteAccountPage } from './components/DeleteAccountPage';
import { Testimonials } from './components/Testimonials';
import { TestimonialsCta } from './components/TestimonialsCta';
import { ContactSection } from './components/ContactSection';
import { FaqSection } from './components/FaqSection';
import { Footer } from './components/Footer';
import { ChatbotSidePanel } from './components/ChatbotSidePanel';
import { HeroMonitor } from './components/HeroMonitor';
import { AdminLogin } from './components/admin/AdminLogin';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { adminStorage } from './services/adminStorage';
import { CmsProvider, isCmsPreviewWindow } from './cms/CmsContext';
import { EditableText } from './cms/EditableText';
import './components/HeroSection.css';
import { Dumbbell, ArrowRight, ShieldCheck, Activity, Flame } from './components/ui/icons';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

export type AppView = 'home' | 'exercises' | 'delete-account' | 'admin-login' | 'admin';

export const App: React.FC = () => {
  const isCmsEditor = isCmsPreviewWindow();
  const monitorSurfaceRef = useRef<HTMLDivElement | null>(null);
  const [currentView, setCurrentView] = useState<AppView>(() => {
    if (typeof window === 'undefined') return 'home';
    if (isCmsPreviewWindow()) return 'home';
    const hash = window.location.hash;
    const path = window.location.pathname;

    if (hash === '#admin' || path === '/admin') {
      return adminStorage.getAuthSession().isAuthenticated ? 'admin' : 'admin-login';
    }
    if (hash === '#admin-login' || path === '/admin/login') {
      return 'admin-login';
    }
    if (hash === '#exercises' || path === '/exercises') {
      return 'exercises';
    }
    if (hash === '#delete-account' || path === '/delete-account') {
      return 'delete-account';
    }
    return 'home';
  });

  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash;
      const path = window.location.pathname;

      if (hash === '#admin' || path === '/admin') {
        const isAuth = adminStorage.getAuthSession().isAuthenticated;
        setCurrentView(isAuth ? 'admin' : 'admin-login');
        window.scrollTo({ top: 0, behavior: 'instant' });
      } else if (hash === '#admin-login' || path === '/admin/login') {
        setCurrentView('admin-login');
        window.scrollTo({ top: 0, behavior: 'instant' });
      } else if (hash === '#exercises' || path === '/exercises') {
        setCurrentView('exercises');
        window.scrollTo({ top: 0, behavior: 'instant' });
      } else if (hash === '#delete-account' || path === '/delete-account') {
        setCurrentView('delete-account');
        window.scrollTo({ top: 0, behavior: 'instant' });
      } else {
        setCurrentView('home');
      }
    };

    const handleCmsSectionJump = (e: Event) => {
      if (!isCmsEditor) return;
      const sectionId = (e as CustomEvent<{ sectionId?: string }>).detail?.sectionId;
      if (sectionId === 'exercises') {
        setCurrentView('exercises');
        window.scrollTo({ top: 0, behavior: 'instant' });
      } else {
        setCurrentView('home');
      }
    };

    window.addEventListener('hashchange', handleHashChange);
    window.addEventListener('popstate', handleHashChange);
    window.addEventListener('gymflow:cms-section-jump', handleCmsSectionJump);
    return () => {
      window.removeEventListener('hashchange', handleHashChange);
      window.removeEventListener('popstate', handleHashChange);
      window.removeEventListener('gymflow:cms-section-jump', handleCmsSectionJump);
    };
  }, [isCmsEditor]);

  const navigateToHome = () => {
    if (!isCmsEditor) {
      window.location.hash = '';
    }
    setCurrentView('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToExercises = (e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    if (!isCmsEditor) {
      window.location.hash = '#exercises';
    }
    setCurrentView('exercises');
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const navigateToAdmin = () => {
    const isAuth = adminStorage.getAuthSession().isAuthenticated;
    window.location.hash = isAuth ? '#admin' : '#admin-login';
    setCurrentView(isAuth ? 'admin' : 'admin-login');
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleLoginSuccess = () => {
    window.location.hash = '#admin';
    setCurrentView('admin');
  };

  const handleLogout = () => {
    adminStorage.logout();
    window.location.hash = '#admin-login';
    setCurrentView('admin-login');
  };

  useEffect(() => {
    // Only initialize Lenis momentum smooth scrolling on public landing page / exercises (not admin or CMS visual editor)
    if (currentView === 'admin' || currentView === 'admin-login' || currentView === 'delete-account' || isCmsEditor) {
      return;
    }

    const lenis = new Lenis({
      duration: 0.85,
      lerp: 0.12,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      wheelMultiplier: 1,
      touchMultiplier: 1.5,
    });

    lenis.on('scroll', ScrollTrigger.update);

    const refreshTimer = setTimeout(() => {
      ScrollTrigger.refresh();
      if (window.location.hash) {
        const target = document.querySelector(window.location.hash);
        if (target) {
          lenis.scrollTo(target as HTMLElement, { offset: -80, immediate: true });
          window.scrollTo(0, (target as HTMLElement).offsetTop - 80);
        }
      }
    }, 150);

    let rafId: number;
    function raf(time: number) {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    }

    rafId = requestAnimationFrame(raf);

    return () => {
      clearTimeout(refreshTimer);
      cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, [currentView]);

  return (
    <CmsProvider>
      {/* Target Reticle Cursor Component - Disabled inside Canva CMS preview canvas */}
      {!isCmsEditor && (
        <TargetCursor
          spinDuration={2}
          hideDefaultCursor
          parallaxOn
          cursorColor="#ffffff"
          cursorColorOnTarget="#ffffff"
          showLabel
          targetSelector=".cursor-target, button, a, [role='button'], .clickable-card"
        />
      )}

      {currentView === 'admin' ? (
        <AdminDashboard onBackToWebsite={navigateToHome} onLogout={handleLogout} />
      ) : currentView === 'admin-login' ? (
        <AdminLogin onLoginSuccess={handleLoginSuccess} onBackToWebsite={navigateToHome} />
      ) : currentView === 'delete-account' ? (
        <DeleteAccountPage onBackToHome={navigateToHome} />
      ) : (
        <div
          style={{
            minHeight: '100vh',
            backgroundColor: '#000000',
            color: '#ffffff',
            fontFamily: 'var(--font-sans)',
            position: 'relative',
            overflowX: 'clip',
          }}
        >
          {currentView === 'exercises' ? (
            <ExerciseLibraryScreen
              onBackToHome={navigateToHome}
              onOpenAiCoach={(query) => {
                window.dispatchEvent(
                  new CustomEvent('gymflow:open-chatbot', {
                    detail: { query, autoSend: true },
                  })
                );
              }}
            />
          ) : (
            <>
              {/* Dynamic Floating Navbar */}
              <Navbar
                brandName="GymFlow"
                onNavigateExercises={navigateToExercises}
                onNavigateAdmin={navigateToAdmin}
              />

          {/* Hero Section with LaserFlow WebGL Simulation */}
          <section
            id="hero-section"
            data-cms-section="hero"
            style={{
              position: 'relative',
              width: '100%',
              minHeight: '720px',
              paddingBottom: '80px',
              overflow: 'hidden',
              backgroundColor: '#000000',
            }}
          >
        {/* Ambient Laser Flow WebGL Simulation */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 1,
            pointerEvents: 'none',
          }}
        >
          <LaserFlow
            surfaceRef={monitorSurfaceRef}
            beamPosition={0.7}
            color="#4b5bff"
            intensity={2.1}
            beamWidth={1.65}
            flare={1.9}
            spread={1.7}
            spill={1.4}
            fog={0.28}
            dust={1.8}
            streaks={1.6}
            dots={1}
            pulse={1.5}
            speed={1.4}
            dpr={1.25}
            intro={false}
            mouseInteraction={true}
          />
        </div>

        {/* Seamless Bottom Gradient Fade into "What's Inside" Section */}
        <div
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            height: '240px',
            background:
              'linear-gradient(to bottom, rgba(0, 0, 0, 0) 0%, rgba(0, 0, 0, 0.45) 50%, #000000 100%)',
            pointerEvents: 'none',
            zIndex: 1,
          }}
        />

        {/* Hero Content: 2-Column Layout (Typography Left, Studio Monitor Right) */}
        <div className="hero-two-col-container">
          {/* Left Column: Headline, Description & CTA */}
          <div className="hero-text-col">
            <AnimatedContent
              trigger="mount"
              distance={35}
              duration={0.95}
              delay={0.15}
              stagger={0.08}
              ease="power3.out"
            >
              {/* Hero Headline (2 Rows Only) */}
              <h1 className="hero-main-title">
                <EditableText
                  id="hero.title.line1"
                  label="Hero Headline Line 1"
                  section="hero"
                  as="span"
                  className="hero-title-line"
                  defaultText="Build Muscle Smarter."
                  multiline={false}
                />
                <EditableText
                  id="hero.title.line2"
                  label="Hero Headline Line 2"
                  section="hero"
                  as="span"
                  className="hero-title-line hero-title-gradient"
                  defaultText="Track Every Rep with AI."
                  multiline={false}
                />
              </h1>

              {/* Hero Subtitle */}
              <EditableText
                id="hero.subtitle"
                label="Hero Subtitle"
                section="hero"
                as="p"
                className="hero-main-desc"
                defaultText="Hypertrophy-focused exercise database, hands-free voice coach, automatic 1RM analytics, and weekly volume progression designed for real lifters."
              />

              {/* CTA Buttons */}
              <div className="hero-cta-group">
                <MarketingButton
                  as="a"
                  href={isCmsEditor ? undefined : '#features'}
                  onClick={isCmsEditor ? (e) => e.preventDefault() : undefined}
                  size="md"
                  data-cursor-label="Start"
                >
                  <EditableText
                    id="hero.cta.primary"
                    label="Primary CTA Button"
                    section="hero"
                    as="span"
                    defaultText="Start Free Workout"
                    multiline={false}
                  />
                  <ArrowRight size={16} />
                </MarketingButton>

                <MarketingButton
                  as="a"
                  href="#exercises"
                  onClick={isCmsEditor ? (e) => e.preventDefault() : navigateToExercises}
                  size="md"
                  tintOpacity={0.07}
                  data-cursor-label="Exercises"
                >
                  <Dumbbell size={16} />
                  <EditableText
                    id="hero.cta.secondary"
                    label="Secondary CTA Button"
                    section="hero"
                    as="span"
                    defaultText="Browse 300+ Exercise API"
                    multiline={false}
                  />
                </MarketingButton>
              </div>

              {/* Trust Badges */}
              <div className="hero-trust-badges">
                <div className="hero-trust-item">
                  <ShieldCheck size={14} color="#ffffff" />
                  <EditableText
                    id="hero.trust.1"
                    label="Trust Badge 1"
                    section="hero"
                    as="span"
                    defaultText="100% Offline Capable"
                    multiline={false}
                  />
                </div>
                <span className="hero-trust-sep">•</span>
                <div className="hero-trust-item">
                  <Activity size={14} color="#ffffff" />
                  <EditableText
                    id="hero.trust.2"
                    label="Trust Badge 2"
                    section="hero"
                    as="span"
                    defaultText="1RM Brzycki Algorithm"
                    multiline={false}
                  />
                </div>
                <span className="hero-trust-sep">•</span>
                <div className="hero-trust-item">
                  <Flame size={14} color="#ffffff" />
                  <EditableText
                    id="hero.trust.3"
                    label="Trust Badge 3"
                    section="hero"
                    as="span"
                    defaultText="Validated SFR Metrics"
                    multiline={false}
                  />
                </div>
              </div>
            </AnimatedContent>
          </div>

          {/* Right Column: Studio Monitor Screen Mockup */}
          <div className="hero-monitor-col">
            <AnimatedContent
              trigger="mount"
              distance={45}
              duration={1.05}
              delay={0.25}
              ease="power3.out"
            >
              <HeroMonitor surfaceRef={monitorSurfaceRef} />
            </AnimatedContent>
          </div>
        </div>
      </section>

      {/* "What's Inside" GymFlow Bento Section */}
      <AnimatedContent
        distance={60}
        duration={0.85}
        threshold={0.12}
        scale={0.99}
        ease="power3.out"
      >
        <BentoFeatures />
      </AnimatedContent>

      {/* "An Artificial Intelligence Coach that knows everything" 2-Column Section */}
      <AnimatedContent
        distance={60}
        duration={0.85}
        threshold={0.12}
        scale={0.99}
        ease="power3.out"
      >
        <AiCoachSection />
      </AnimatedContent>

      {/* "Point, Snap, and Hit Your Macros in Seconds" Nutrition Scanner Section */}
      <AnimatedContent
        distance={60}
        duration={0.85}
        threshold={0.12}
        scale={0.99}
        ease="power3.out"
      >
        <NutritionScannerSection />
      </AnimatedContent>

      {/* Community Testimonials Wall */}
      <AnimatedContent
        distance={60}
        duration={0.85}
        threshold={0.12}
        scale={0.99}
        ease="power3.out"
      >
        <Testimonials />
      </AnimatedContent>

      {/* Conversion CTA Card (Pure Black Background, No Light Rays) */}
      <AnimatedContent
        distance={50}
        duration={0.85}
        threshold={0.12}
        scale={0.99}
        ease="power3.out"
      >
        <TestimonialsCta onNavigateExercises={navigateToExercises} />
      </AnimatedContent>

      {/* Frequently Asked Questions Section */}
      <AnimatedContent
        distance={60}
        duration={0.85}
        threshold={0.12}
        scale={0.99}
        ease="power3.out"
      >
        <FaqSection />
      </AnimatedContent>

      {/* Inbound Contact Section (Connected to Admin Contact Management) */}
      <AnimatedContent
        distance={60}
        duration={0.85}
        threshold={0.12}
        scale={0.99}
        ease="power3.out"
      >
        <ContactSection />
      </AnimatedContent>

      {/* Footer with Glowing Purple Dunes & Links */}
      <AnimatedContent
        distance={60}
        duration={0.85}
        threshold={0.12}
        scale={0.99}
        ease="power3.out"
      >
        <Footer
          brandName="GymFlow"
          onNavigateAdmin={navigateToAdmin}
          onNavigateExercises={navigateToExercises}
        />
      </AnimatedContent>
        </>
      )}

      {/* Floating Circle Chatbot & Side Panel (Hidden inside CMS preview) */}
      {!isCmsEditor && <ChatbotSidePanel />}
    </div>
      )}
    </CmsProvider>
  );
};

export default App;
