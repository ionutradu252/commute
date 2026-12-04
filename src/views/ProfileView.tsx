import { useState } from 'react';
import { Check, RotateCcw, Star } from 'lucide-react';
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

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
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
    <div className="flex flex-col gap-6">
      {/* Page Hero Header (Figma Page 3) */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-[var(--ink)] lg:text-[34px]">
            Un profil. Mai multe drumuri.
          </h1>
          <p className="mt-1 text-[14px] text-[var(--muted)]">
            Gestionează contul, preferințele și mașina ta.
          </p>
        </div>
        <span className="rounded-full bg-[var(--brand-soft)] px-3 py-1 font-mono-tabular text-[12px] font-semibold text-[var(--brand-text)]">
          Membru din {currentUser.memberSince}
        </span>
      </div>

      {/* Horizontal 1-Click Demo Persona Switcher Bar (Figma Page 3) */}
      <section className="surface-card flex flex-wrap items-center justify-between gap-3 rounded-[18px] px-4 py-3">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <p className="text-[13px] font-semibold text-[var(--ink)]">Mod Demo Rapid</p>
            <p className="text-[11px] text-[var(--muted)]">
              Schimbă persona, testează fluxul.
            </p>
          </div>

          <div className="inline-flex rounded-[12px] bg-[var(--subtle)] p-1">
            {appState.users.map((u, idx) => {
              const isCurrent = u.id === currentUser.id;
              const roleLabel = idx === 0 ? 'Pasager' : 'Șofer';
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => onSwitchPersona(u.id)}
                  className={`inline-flex items-center gap-2 rounded-[9px] px-3.5 py-1.5 text-[12px] font-semibold transition ${
                    isCurrent
                      ? 'bg-[var(--card)] text-[var(--brand-text)] shadow-sm'
                      : 'text-[var(--muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  <span>{u.name.split(' ')[0].replace('Alexandru', 'Alex')}</span>
                  <span className="hidden text-[11px] font-normal text-[var(--muted)] sm:inline">
                    {roleLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={onResetDemo}
          className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--muted)] transition hover:text-[var(--ink)]"
        >
          Resetează datele demo <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Column: Summary + Theme + About */}
        <div className="flex flex-col gap-4 lg:col-span-4">
          <section className="surface-card rounded-[20px] p-5">
            <div className="flex items-center gap-3.5">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[var(--brand-soft)] text-lg font-semibold text-[var(--brand-text)]">
                {getInitials(currentUser.name)}
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-[18px] font-semibold text-[var(--ink)]">
                  {currentUser.name}
                </h2>
                <p className="truncate text-[12px] text-[var(--muted)]">{currentUser.email}</p>
              </div>
            </div>

            <div className="mt-3.5 flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--metro-soft)] px-2.5 py-1 font-mono-tabular text-[11px] font-semibold text-[var(--metro-text)]">
                <Star className="h-3 w-3 fill-current" />{' '}
                {String(currentUser.rating).replace('.', ',')} ({currentUser.reviewsCount})
              </span>
              {currentUser.kycVerified && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--brand-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--brand-text)]">
                  <Check className="h-3 w-3" /> KYC verificat
                </span>
              )}
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2">
              <div className="rounded-[12px] bg-[var(--subtle)] p-2.5">
                <p className="font-mono-tabular text-[16px] font-semibold text-[var(--ink)]">
                  {currentUser.points.toLocaleString('ro-RO')}
                </p>
                <p className="text-[11px] text-[var(--muted)]">Puncte</p>
              </div>
              <div className="rounded-[12px] bg-[var(--subtle)] p-2.5">
                <p className="font-mono-tabular text-[16px] font-semibold text-[var(--ink)]">
                  {currentUser.co2SavedKg.toFixed(1).replace('.', ',')} kg
                </p>
                <p className="text-[11px] text-[var(--muted)]">CO₂ salvat</p>
              </div>
              <div className="rounded-[12px] bg-[var(--subtle)] p-2.5">
                <p className="font-mono-tabular text-[16px] font-semibold text-[var(--ink)]">
                  {currentUser.completedRidesCount}
                </p>
                <p className="text-[11px] text-[var(--muted)]">Curse</p>
              </div>
            </div>

            <p className="mt-3 text-[11px] text-[var(--muted)]">
              Membru din {currentUser.memberSince}
            </p>
          </section>

          {/* Segmented Theme Switcher */}
          <section className="surface-card rounded-[20px] p-5">
            <h3 className="mb-3 text-[15px] font-semibold text-[var(--ink)]">Aspect Interfață</h3>
            <div className="grid grid-cols-3 rounded-[12px] bg-[var(--subtle)] p-1">
              {(
                [
                  ['system', 'Sistem'],
                  ['light', 'Luminos'],
                  ['dark', 'Întunecat'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => onChangeTheme(val)}
                  className={`rounded-[9px] py-2 text-[12px] font-semibold transition ${
                    theme === val
                      ? 'bg-[var(--card)] text-[var(--brand-text)] shadow-sm'
                      : 'text-[var(--muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </section>

          <section className="surface-card rounded-[20px] p-5">
            <h3 className="text-[15px] font-semibold text-[var(--ink)]">Despre Commute v2</h3>
            <p className="mt-1.5 text-[12px] leading-relaxed text-[var(--muted)]">
              Inițiat la OpenHack 2025 de echipa IDCrew: Ionuț Radu & Cezar-Adrian Coman.
              Carpooling gratuit, Relay cu 2 șoferi, Metrorex M1–M5 și recompense QR.
            </p>
          </section>
        </div>

        {/* Right Column: Profile Edit Form + Reviews */}
        <div className="flex flex-col gap-4 lg:col-span-8">
          <section className="surface-card rounded-[20px] p-5">
            <h3 className="mb-4 text-[18px] font-semibold text-[var(--ink)]">
              Date profil & vehicul
            </h3>
            <form onSubmit={handleSave} className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label
                  htmlFor="prof-name"
                  className="mb-1.5 block text-xs font-medium text-[var(--muted)]"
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
                  className="w-full rounded-[12px] border border-[var(--border)] bg-[var(--card)] px-3.5 py-2.5 text-sm font-medium text-[var(--ink)] focus:border-[var(--relay)] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="prof-car"
                  className="mb-1.5 block text-xs font-medium text-[var(--muted)]"
                >
                  Model mașină
                </label>
                <input
                  id="prof-car"
                  type="text"
                  value={carModel}
                  onChange={(e) => setCarModel(e.target.value)}
                  className="w-full rounded-[12px] border border-[var(--border)] bg-[var(--card)] px-3.5 py-2.5 text-sm font-medium text-[var(--ink)] focus:border-[var(--relay)] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="prof-plate"
                  className="mb-1.5 block text-xs font-medium text-[var(--muted)]"
                >
                  Număr înmatriculare
                </label>
                <input
                  id="prof-plate"
                  type="text"
                  value={licensePlate}
                  onChange={(e) => setLicensePlate(e.target.value)}
                  className="w-full rounded-[12px] border border-[var(--border)] bg-[var(--card)] px-3.5 py-2.5 font-mono-tabular text-sm font-medium text-[var(--ink)] focus:border-[var(--relay)] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="prof-bio"
                  className="mb-1.5 block text-xs font-medium text-[var(--muted)]"
                >
                  Descriere / Preferințe cursă
                </label>
                <textarea
                  id="prof-bio"
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full rounded-[12px] border border-[var(--border)] bg-[var(--card)] p-3.5 text-sm text-[var(--ink)] focus:border-[var(--relay)] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between pt-1 sm:col-span-2">
                {savedNotice ? (
                  <span className="text-xs font-semibold text-[var(--eco-text)]">
                    Profil actualizat cu succes!
                  </span>
                ) : (
                  <span />
                )}
                <button
                  type="submit"
                  className="rounded-[12px] bg-[var(--action)] px-5 py-2.5 text-[13px] font-semibold text-white transition hover:bg-[var(--action-hover)]"
                >
                  Salvează modificările
                </button>
              </div>
            </form>
          </section>

          <section className="surface-card rounded-[20px] p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-[16px] font-semibold text-[var(--ink)]">Recenzii primite</h3>
              <span className="rounded-full bg-[var(--subtle)] px-2.5 py-0.5 font-mono-tabular text-[11px] font-medium text-[var(--muted)]">
                {receivedReviews.length} {receivedReviews.length === 1 ? 'recenzie' : 'recenzii'}
              </span>
            </div>

            {receivedReviews.length === 0 ? (
              <div>
                <p className="text-[13px] font-semibold text-[var(--ink)]">
                  Următorul drum poate aduce prima recenzie.
                </p>
                <p className="mt-1 text-[12px] text-[var(--muted)]">
                  Feedbackul de la partenerii de drum va apărea aici după cursele finalizate.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {receivedReviews.map((rev) => (
                  <div key={rev.id} className="rounded-[14px] bg-[var(--subtle)] p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[var(--ink)]">
                        {rev.authorName}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono-tabular text-xs font-semibold text-[var(--metro-text)]">
                        <Star className="h-3.5 w-3.5 fill-current" /> {rev.rating}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[var(--muted)]">{rev.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
