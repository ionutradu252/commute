import { useCallback, useEffect, useState } from 'react';
import {
  Bot,
  Car,
  Compass,
  Gift,
  Leaf,
  Sparkles,
  User,
} from 'lucide-react';
import type {
  CommuteItinerary,
  ThemePreference,
  UserProfile,
  Voucher,
} from './types/commute';
import {
  repository,
  type AppStateSnapshot,
  type CreateRideInput,
} from './services/repository';
import { PassengerView } from './views/PassengerView';
import { DriverView } from './views/DriverView';
import { RewardsEcoView } from './views/RewardsEcoView';
import { ProfileView } from './views/ProfileView';
import { BookingChatDialog } from './components/BookingChatDialog';
import { LiveTripDialog } from './components/LiveTripDialog';
import { ReviewDialog } from './components/ReviewDialog';
import { AiAssistantDrawer } from './components/AiAssistantDrawer';

type MainTab = 'passenger' | 'driver' | 'rewards' | 'profile';

function getStoredTheme(): ThemePreference {
  try {
    const val = window.localStorage.getItem('color-scheme');
    if (val === 'light' || val === 'dark') return val;
  } catch {
    // ignore
  }
  return 'system';
}

function getSystemDark(): boolean {
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
  return false;
}

export function App() {
  const [appState, setAppState] = useState<AppStateSnapshot | null>(null);
  const [activeTab, setActiveTab] = useState<MainTab>('passenger');
  const [theme, setTheme] = useState<ThemePreference>(getStoredTheme);
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(getSystemDark);
  const isDarkTheme = theme === 'dark' || (theme === 'system' && systemPrefersDark);
  const [toast, setToast] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);

  // Active modals
  const [chatBookingId, setChatBookingId] = useState<string | null>(null);
  const [liveBookingId, setLiveBookingId] = useState<string | null>(null);
  const [reviewBookingId, setReviewBookingId] = useState<string | null>(null);
  const [aiOpen, setAiOpen] = useState(false);

  const showToast = useCallback((text: string, tone: 'ok' | 'err' = 'ok') => {
    setToast({ text, tone });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3500);
  }, []);

  useEffect(() => {
    repository.getState().then(setAppState);
  }, []);

  // Sync theme preference to <meta name="color-scheme"> and localStorage (Modern Web Guidance)
  useEffect(() => {
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) {
      meta.setAttribute('content', theme === 'system' ? 'light dark' : theme);
    }
    try {
      if (theme === 'system') {
        window.localStorage.removeItem('color-scheme');
      } else {
        window.localStorage.setItem('color-scheme', theme);
      }
    } catch {
      // ignore
    }
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onMqChange = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mq.addEventListener('change', onMqChange);

    const onStorage = (e: StorageEvent) => {
      if (e.key === 'color-scheme') {
        const next: ThemePreference =
          e.newValue === 'light' || e.newValue === 'dark' ? e.newValue : 'system';
        setTheme(next);
      }
    };
    window.addEventListener('storage', onStorage);

    return () => {
      mq.removeEventListener('change', onMqChange);
      window.removeEventListener('storage', onStorage);
    };
  }, [theme]);

  if (!appState) {
    return (
      <div className="flex h-screen items-center justify-center bg-[var(--bg-app)]">
        <div className="flex flex-col items-center gap-3">
          <img src="/commute-icon.svg" alt="Commute" className="h-14 w-14 animate-pulse" />
          <p className="text-sm font-medium text-[var(--text-secondary)]">
            Se încarcă Commute...
          </p>
        </div>
      </div>
    );
  }

  const currentUser: UserProfile =
    appState.users.find((u) => u.id === appState.currentUserId) ?? appState.users[0];

  const chatBooking =
    appState.bookings.find((b) => b.id === chatBookingId) ?? null;
  const liveBooking =
    appState.bookings.find((b) => b.id === liveBookingId) ?? null;
  const reviewBooking =
    appState.bookings.find((b) => b.id === reviewBookingId) ?? null;

  const pendingForMeAsDriver = appState.bookings.filter(
    (b) => b.driverId === currentUser.id && b.status === 'pending',
  ).length;

  const handleBookItinerary = async (itinerary: CommuteItinerary) => {
    try {
      const { state, createdBookings } = await repository.bookItinerary(itinerary);
      setAppState(state);
      showToast(
        createdBookings.length > 1
          ? `Rezervare trimisă către ${createdBookings.length} șoferi (Relay)!`
          : `Cerere trimisă către ${createdBookings[0]?.driverName}!`,
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Eroare la rezervare.', 'err');
    }
  };

  const handleCreateRide = async (input: CreateRideInput) => {
    const next = await repository.createRide(input);
    setAppState(next);
    showToast('Cursa ta a fost publicată și este vizibilă pentru pasageri!');
  };

  const handleCancelRide = async (rideId: string) => {
    const next = await repository.cancelRide(rideId);
    setAppState(next);
    showToast('Cursa a fost anulată.');
  };

  const handleRespondBooking = async (bookingId: string, accept: boolean) => {
    try {
      const next = await repository.respondToBooking(bookingId, accept);
      setAppState(next);
      showToast(accept ? 'Pasager acceptat pe cursă!' : 'Cerere respinsă.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Eroare.', 'err');
    }
  };

  const handleCompleteBooking = async (bookingId: string) => {
    const next = await repository.completeBooking(bookingId);
    setAppState(next);
    showToast('Cursă finalizată! Punctele și impactul CO₂ au fost actualizate.');
    if (liveBooking?.passengerId === currentUser.id && !liveBooking.reviewedByPassenger) {
      setReviewBookingId(bookingId);
    }
  };

  const handleSendMessage = async (bookingId: string, text: string) => {
    const next = await repository.sendMessage(bookingId, text);
    setAppState(next);
  };

  const handleSubmitReview = async (bookingId: string, rating: number, comment: string) => {
    const next = await repository.submitReview(bookingId, rating, comment);
    setAppState(next);
    showToast('Mulțumim! Recenzia ta a fost salvată.');
  };

  const handleRedeemReward = async (rewardId: string): Promise<Voucher> => {
    const { state, voucher } = await repository.redeemReward(rewardId);
    setAppState(state);
    showToast(`Voucher ${voucher.partnerName} generat!`);
    return voucher;
  };

  const handleSwitchPersona = async (userId: string) => {
    const next = await repository.switchDemoPersona(userId);
    setAppState(next);
    const chosen = next.users.find((u) => u.id === userId);
    showToast(`Conectat ca ${chosen?.name ?? 'Utilizator'}`);
  };

  const handleResetDemo = async () => {
    const next = await repository.resetDemoData();
    setAppState(next);
    showToast('Datele demo au fost resetate.');
  };

  const handleUpdateProfile = async (
    patch: Partial<Pick<UserProfile, 'name' | 'bio' | 'carModel' | 'licensePlate'>>,
  ) => {
    const next = await repository.updateProfile(patch);
    setAppState(next);
    showToast('Profil actualizat.');
  };

  const navItems: Array<{ id: MainTab; label: string; icon: typeof Compass; badge?: number }> = [
    { id: 'passenger', label: 'Pasager', icon: Compass },
    { id: 'driver', label: 'Șofer', icon: Car, badge: pendingForMeAsDriver },
    { id: 'rewards', label: 'Recompense & Eco', icon: Gift },
    { id: 'profile', label: 'Profil', icon: User },
  ];

  return (
    <div className="min-h-screen bg-[var(--bg-app)] pb-20 lg:pb-8">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <img src="/commute-icon.svg" alt="Commute logo" className="h-9 w-9" />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-extrabold tracking-tight text-[var(--text-primary)]">
                  Commute
                </span>
                <span className="hidden rounded-full bg-teal-500/15 px-2 py-0.5 text-[10px] font-bold text-teal-700 sm:inline-block dark:text-teal-300">
                  Intermodal v2
                </span>
              </div>
              <p className="hidden text-[11px] text-[var(--text-secondary)] sm:block">
                Carpooling urban gratuit + Relay & Metrorex
              </p>
            </div>
          </div>

          {/* Desktop Navigation */}
          <nav aria-label="Navigare principală" className="hidden items-center gap-1 lg:flex">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
                    isActive
                      ? 'bg-teal-600 text-white shadow-sm'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                  {item.badge ? (
                    <span className="rounded-full bg-amber-500 px-1.5 py-0.2 text-[10px] font-bold text-white">
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          {/* Right Status Pills & AI Button */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('rewards')}
              className="hidden items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-bold text-[var(--text-primary)] sm:inline-flex"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
              {currentUser.points} pct
              <span className="text-[var(--text-muted)]">•</span>
              <Leaf className="h-3.5 w-3.5 text-emerald-500" />
              {currentUser.co2SavedKg} kg
            </button>

            <button
              type="button"
              onClick={() => setAiOpen(true)}
              aria-label="Asistent AI"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            >
              <Bot className="h-4 w-4" />
              <span className="hidden sm:inline">Asistent AI</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              aria-label="Profil utilizator"
              className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1 pr-2.5 text-xs font-semibold text-[var(--text-primary)]"
            >
              <img
                src={currentUser.avatarUrl}
                alt={currentUser.name}
                className="h-7 w-7 rounded-full"
              />
              <span className="hidden md:inline">{currentUser.name.split(' ')[0]}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed top-16 right-4 z-50 rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-lg ${
            toast.tone === 'err' ? 'bg-rose-600' : 'bg-teal-600'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-5">
        {activeTab === 'passenger' && (
          <PassengerView
            appState={appState}
            isDarkTheme={isDarkTheme}
            onBookItinerary={handleBookItinerary}
            onOpenChat={(b) => setChatBookingId(b.id)}
            onOpenLiveTrip={(b) => setLiveBookingId(b.id)}
            onOpenReview={(b) => setReviewBookingId(b.id)}
          />
        )}
        {activeTab === 'driver' && (
          <DriverView
            appState={appState}
            isDarkTheme={isDarkTheme}
            onCreateRide={handleCreateRide}
            onCancelRide={handleCancelRide}
            onRespondBooking={handleRespondBooking}
            onOpenChat={(b) => setChatBookingId(b.id)}
            onOpenLiveTrip={(b) => setLiveBookingId(b.id)}
          />
        )}
        {activeTab === 'rewards' && (
          <RewardsEcoView
            appState={appState}
            currentUser={currentUser}
            onRedeemReward={handleRedeemReward}
          />
        )}
        {activeTab === 'profile' && (
          <ProfileView
            appState={appState}
            currentUser={currentUser}
            theme={theme}
            onChangeTheme={setTheme}
            onSwitchPersona={handleSwitchPersona}
            onResetDemo={handleResetDemo}
            onUpdateProfile={handleUpdateProfile}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navigare mobilă"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur lg:hidden"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 py-2.5 text-[11px] font-semibold ${
                isActive ? 'text-teal-600 dark:text-teal-400' : 'text-[var(--text-secondary)]'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{item.id === 'rewards' ? 'Eco' : item.label}</span>
              {item.badge ? (
                <span className="absolute top-1.5 right-6 rounded-full bg-amber-500 px-1.5 text-[9px] font-bold text-white">
                  {item.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      <BookingChatDialog
        open={Boolean(chatBooking)}
        onClose={() => setChatBookingId(null)}
        booking={chatBooking}
        messages={appState.messages}
        currentUserId={currentUser.id}
        onSendMessage={handleSendMessage}
      />

      <LiveTripDialog
        open={Boolean(liveBooking)}
        onClose={() => setLiveBookingId(null)}
        booking={liveBooking}
        isDarkTheme={isDarkTheme}
        onCompleteBooking={handleCompleteBooking}
      />

      <ReviewDialog
        open={Boolean(reviewBooking)}
        onClose={() => setReviewBookingId(null)}
        booking={reviewBooking}
        onSubmitReview={handleSubmitReview}
      />

      <AiAssistantDrawer
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        appState={appState}
      />
    </div>
  );
}
export default App;
