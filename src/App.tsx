import { useCallback, useEffect, useState } from 'react';
import {
  Car,
  Compass,
  Gift,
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
import { CommuteLogo } from './components/CommuteLogo';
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

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

export function App() {
  const [appState, setAppState] = useState<AppStateSnapshot | null>(null);
  const [activeTab, setActiveTab] = useState<MainTab>('passenger');
  const [theme, setTheme] = useState<ThemePreference>(getStoredTheme);
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(getSystemDark);
  const isDarkTheme = theme === 'dark' || (theme === 'system' && systemPrefersDark);
  const [toast, setToast] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);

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
      <div className="flex h-screen items-center justify-center bg-[var(--canvas)]">
        <div className="flex flex-col items-center gap-3">
          <CommuteLogo isDarkTheme={isDarkTheme} />
          <p className="text-xs font-medium text-[var(--muted)]">Se încarcă traseele...</p>
        </div>
      </div>
    );
  }

  const currentUser: UserProfile =
    appState.users.find((u) => u.id === appState.currentUserId) ?? appState.users[0];

  const chatBooking = appState.bookings.find((b) => b.id === chatBookingId) ?? null;
  const liveBooking = appState.bookings.find((b) => b.id === liveBookingId) ?? null;
  const reviewBooking = appState.bookings.find((b) => b.id === reviewBookingId) ?? null;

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

  const navItems: Array<{ id: MainTab; label: string; mobileLabel: string; icon: typeof Compass; badge?: number }> = [
    { id: 'passenger', label: 'Pasager', mobileLabel: 'Pasager', icon: Compass },
    { id: 'driver', label: 'Șofer', mobileLabel: 'Șofer', icon: Car, badge: pendingForMeAsDriver },
    { id: 'rewards', label: 'Recompense & Eco', mobileLabel: 'Recompense', icon: Gift },
    { id: 'profile', label: 'Profil', mobileLabel: 'Profil', icon: User },
  ];

  const mobilePageTitles: Record<MainTab, string> = {
    passenger: 'commute',
    driver: 'Șofer',
    rewards: 'Recompense & Eco',
    profile: 'Profil',
  };

  return (
    <div className="min-h-screen bg-[var(--canvas)] pb-20 lg:pb-0">
      {/* Top Navbar (Figma Page 3 & Page 4) */}
      <header className="sticky top-0 z-40 h-16 border-b border-[var(--border)] bg-[var(--card)]/95 backdrop-blur">
        <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-3 px-4 lg:px-6">
          {/* Brand Left */}
          <div className="flex items-center">
            <div className="hidden lg:block">
              <CommuteLogo isDarkTheme={isDarkTheme} />
            </div>
            <div className="lg:hidden">
              {activeTab === 'passenger' ? (
                <CommuteLogo isDarkTheme={isDarkTheme} size="sm" />
              ) : (
                <span className="text-[19px] font-semibold tracking-tight text-[var(--ink)]">
                  {mobilePageTitles[activeTab]}
                </span>
              )}
            </div>
          </div>

          {/* Center Navigation (Desktop) */}
          <nav aria-label="Navigare principală" className="hidden items-center gap-1 lg:flex">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative inline-flex items-center gap-2 rounded-xl px-4 py-2 text-[14px] font-medium transition ${
                    isActive
                      ? 'bg-[var(--brand-soft)] font-semibold text-[var(--brand-text)]'
                      : 'text-[var(--muted)] hover:bg-[var(--subtle)] hover:text-[var(--ink)]'
                  }`}
                >
                  {item.label}
                  {item.badge ? (
                    <span className="rounded-full bg-[var(--metro-soft)] px-1.5 py-0.5 font-mono-tabular text-[10px] font-semibold text-[var(--metro-text)]">
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setActiveTab('rewards')}
              className="hidden items-center gap-1.5 px-2 py-1.5 text-[13px] font-semibold text-[var(--ink)] transition hover:text-[var(--brand-text)] sm:inline-flex"
            >
              <Sparkles className="h-3.5 w-3.5 text-[var(--brand)]" />
              <span className="font-mono-tabular">{currentUser.points.toLocaleString('ro-RO')} pct</span>
            </button>

            <button
              type="button"
              onClick={() => setAiOpen(true)}
              aria-label="Asistent AI"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--subtle)] text-[var(--brand-text)] transition hover:bg-[var(--brand-soft)] lg:h-9 lg:w-auto lg:gap-1.5 lg:rounded-xl lg:px-3.5 lg:text-[13px] lg:font-semibold lg:text-[var(--ink)]"
            >
              <Sparkles className="h-4 w-4 text-[var(--brand)]" />
              <span className="hidden lg:inline">Asistent AI</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              aria-label="Profil utilizator"
              className="hidden h-9 w-9 items-center justify-center rounded-full bg-[var(--brand-soft)] text-xs font-semibold text-[var(--brand-text)] transition hover:ring-2 hover:ring-[var(--brand)] lg:inline-flex"
            >
              {getInitials(currentUser.name)}
            </button>
          </div>
        </div>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed top-20 right-4 z-50 rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-lg ${
            toast.tone === 'err' ? 'bg-rose-600' : 'bg-[var(--action)]'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Main Content */}
      <main
        className={
          activeTab === 'passenger'
            ? 'mx-auto max-w-[1440px]'
            : 'mx-auto max-w-[1320px] px-4 py-6 lg:px-6 lg:py-7'
        }
      >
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
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-[var(--border)] bg-[var(--card)]/95 backdrop-blur lg:hidden"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`relative flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium ${
                isActive ? 'font-semibold text-[var(--brand-text)]' : 'text-[var(--muted)]'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{item.mobileLabel}</span>
              {item.badge ? (
                <span className="absolute top-1.5 right-5 rounded-full bg-[var(--metro-text)] px-1.5 text-[9px] font-bold text-white">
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
        currentUser={currentUser}
      />
    </div>
  );
}
export default App;
