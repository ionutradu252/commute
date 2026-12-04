import { useState } from 'react';
import {
  CheckCircle2,
  Database,
  Info,
  Monitor,
  Moon,
  RotateCcw,
  Save,
  ShieldCheck,
  Star,
  Sun,
  UserCheck,
} from 'lucide-react';
import type { ThemePreference, UserProfile } from '../types/commute';
import type { AppStateSnapshot } from '../services/repository';

interface ProfileViewProps {
  appState: AppStateSnapshot;
  currentUser: UserProfile;
  theme: ThemePreference;
  onChangeTheme: (next: ThemePreference) => void;
  onSwitchPersona: (userId: string) => Promise<void>;
  onResetDemo: () => Promise<void>;
  onUpdateProfile: (
    patch: Partial<Pick<UserProfile, 'name' | 'bio' | 'carModel' | 'licensePlate'>>,
  ) => Promise<void>;
}

export function ProfileView({
  appState,
  currentUser,
  theme,
  onChangeTheme,
  onSwitchPersona,
  onResetDemo,
  onUpdateProfile,
}: ProfileViewProps) {
  const [name, setName] = useState(currentUser.name);
  const [bio, setBio] = useState(currentUser.bio);
  const [carModel, setCarModel] = useState(currentUser.carModel);
  const [licensePlate, setLicensePlate] = useState(currentUser.licensePlate);
  const [savedNotice, setSavedNotice] = useState(false);

  // Keep local inputs synced when switching demo personas
  const [lastUserId, setLastUserId] = useState(currentUser.id);
  if (lastUserId !== currentUser.id) {
    setLastUserId(currentUser.id);
    setName(currentUser.name);
    setBio(currentUser.bio);
    setCarModel(currentUser.carModel);
    setLicensePlate(currentUser.licensePlate);
  }

  const receivedReviews = appState.reviews.filter((r) => r.driverId === currentUser.id);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdateProfile({ name, bio, carModel, licensePlate });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Left: Profile Card + Demo Persona Switcher + Theme Settings */}
      <div className="flex flex-col gap-4 lg:col-span-5">
        <section className="surface-card rounded-2xl p-5 shadow-sm">
          <div className="flex items-center gap-4">
            <img
              src={currentUser.avatarUrl}
              alt={currentUser.name}
              className="h-16 w-16 rounded-full border-2 border-teal-500"
            />
            <div>
              <h2 className="text-lg font-bold text-[var(--text-primary)]">{currentUser.name}</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                {currentUser.email} • Membru din {currentUser.memberSince}
              </p>
              <div className="mt-1.5 flex flex-wrap gap-2 text-xs">
                <span className="inline-flex items-center gap-1 font-semibold text-amber-500">
                  <Star className="h-3.5 w-3.5 fill-amber-400" /> {currentUser.rating} ({currentUser.reviewsCount})
                </span>
                {currentUser.kycVerified && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                    <ShieldCheck className="h-3 w-3" /> KYC Verificat
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            <div className="surface-subtle rounded-xl p-2.5">
              <p className="text-base font-bold text-[var(--text-primary)]">{currentUser.points}</p>
              <p className="text-[11px] text-[var(--text-secondary)]">Puncte</p>
            </div>
            <div className="surface-subtle rounded-xl p-2.5">
              <p className="text-base font-bold text-emerald-600 dark:text-emerald-400">
                {currentUser.co2SavedKg} kg
              </p>
              <p className="text-[11px] text-[var(--text-secondary)]">CO₂ salvat</p>
            </div>
            <div className="surface-subtle rounded-xl p-2.5">
              <p className="text-base font-bold text-[var(--text-primary)]">
                {currentUser.completedRidesCount}
              </p>
              <p className="text-[11px] text-[var(--text-secondary)]">Curse</p>
            </div>
          </div>
        </section>

        {/* 1-Click Demo Persona Switcher */}
        <section className="surface-card rounded-2xl p-4 shadow-sm">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
              <UserCheck className="h-4 w-4 text-teal-500" /> Mod Demo Rapid (1-Click Persona)
            </h3>
            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/15 px-2 py-0.5 text-[10px] font-semibold text-indigo-600 dark:text-indigo-300">
              <Database className="h-3 w-3" />
              {appState.mode === 'supabase' ? 'Supabase Live' : 'Local Demo'}
            </span>
          </div>
          <p className="mb-3 text-xs text-[var(--text-secondary)]">
            Testează imediat fluxul cap-coadă schimbând între Pasager și Șofer:
          </p>
          <div className="flex flex-col gap-2">
            {appState.users.map((u) => {
              const isCurrent = u.id === currentUser.id;
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => onSwitchPersona(u.id)}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left transition ${
                    isCurrent
                      ? 'border-teal-500 bg-teal-500/10'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] hover:border-teal-500/50'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <img src={u.avatarUrl} alt={u.name} className="h-8 w-8 rounded-full" />
                    <div>
                      <p className="text-xs font-bold text-[var(--text-primary)]">{u.name}</p>
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        {u.carModel} • {u.points} pct
                      </p>
                    </div>
                  </div>
                  {isCurrent && <CheckCircle2 className="h-4 w-4 text-teal-500" />}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={onResetDemo}
            className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] py-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Resetează Datele Demo
          </button>
        </section>

        {/* 3-State Theme Selector (Modern Web Guidance) */}
        <section className="surface-card rounded-2xl p-4 shadow-sm">
          <h3 className="mb-2 text-sm font-bold text-[var(--text-primary)]">Aspect Interfață</h3>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ['system', 'Sistem', Monitor],
                ['light', 'Luminos', Sun],
                ['dark', 'Întunecat', Moon],
              ] as const
            ).map(([val, label, Icon]) => (
              <button
                key={val}
                type="button"
                onClick={() => onChangeTheme(val)}
                className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition ${
                  theme === val
                    ? 'border-teal-500 bg-teal-600 text-white'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Right: Edit Profile & Vehicle + Reviews + About */}
      <div className="flex flex-col gap-4 lg:col-span-7">
        <section className="surface-card rounded-2xl p-5 shadow-sm">
          <h3 className="mb-3 text-base font-bold text-[var(--text-primary)]">
            Date profil & vehicul
          </h3>
          <form onSubmit={handleSave} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label
                htmlFor="prof-name"
                className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
              >
                Nume afișat
              </label>
              <input
                id="prof-name"
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
              />
            </div>

            <div>
              <label
                htmlFor="prof-car"
                className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
              >
                Model mașină
              </label>
              <input
                id="prof-car"
                type="text"
                value={carModel}
                onChange={(e) => setCarModel(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
              />
            </div>

            <div>
              <label
                htmlFor="prof-plate"
                className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
              >
                Număr înmatriculare
              </label>
              <input
                id="prof-plate"
                type="text"
                value={licensePlate}
                onChange={(e) => setLicensePlate(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="prof-bio"
                className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
              >
                Descriere / Preferințe cursă
              </label>
              <textarea
                id="prof-bio"
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-sm text-[var(--text-primary)]"
              />
            </div>

            <div className="flex items-center justify-between sm:col-span-2">
              {savedNotice ? (
                <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  Profil actualizat cu succes!
                </span>
              ) : (
                <span />
              )}
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-700"
              >
                <Save className="h-4 w-4" /> Salvează modificările
              </button>
            </div>
          </form>
        </section>

        <section className="surface-card rounded-2xl p-5 shadow-sm">
          <h3 className="mb-3 text-sm font-bold text-[var(--text-primary)]">
            Recenzii primite ({receivedReviews.length})
          </h3>
          {receivedReviews.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">
              Nicio recenzie încă pe acest profil.
            </p>
          ) : (
            <div className="flex flex-col gap-2.5">
              {receivedReviews.map((rev) => (
                <div key={rev.id} className="surface-subtle rounded-xl p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[var(--text-primary)]">
                      {rev.authorName}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-500">
                      <Star className="h-3.5 w-3.5 fill-amber-400" /> {rev.rating}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">{rev.comment}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="surface-card rounded-2xl p-4 shadow-sm">
          <div className="flex items-start gap-3">
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-teal-500" />
            <div className="text-xs leading-relaxed text-[var(--text-secondary)]">
              <strong className="text-[var(--text-primary)]">Despre Commute v2:</strong>{' '}
              Inițiat la <strong>OpenHack 2025</strong> (Echipa IDCrew: Ionuț Radu & Cezar-Adrian Coman) și evoluat într-o platformă web intermodală de carpooling urban (PostGIS corridor matching, 2-driver relay, integrare Metrorex M1–M5, ecosistem de recompense QR și asistent Gemini 4).
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
