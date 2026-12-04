import { useState } from 'react';
import { Award, CheckCircle2, Gift, Leaf, QrCode, Sparkles, Ticket, Trees, Wallet } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type { RewardItem, UserProfile, Voucher } from '../types/commute';
import type { AppStateSnapshot } from '../services/repository';
import { NativeDialog } from '../components/NativeDialog';

interface RewardsEcoViewProps {
  appState: AppStateSnapshot;
  currentUser: UserProfile;
  onRedeemReward: (rewardId: string) => Promise<Voucher>;
}

export function RewardsEcoView({
  appState,
  currentUser,
  onRedeemReward,
}: RewardsEcoViewProps) {
  const [confirmReward, setConfirmReward] = useState<RewardItem | null>(null);
  const [activeVoucher, setActiveVoucher] = useState<Voucher | null>(null);
  const [redeeming, setRedeeming] = useState(false);

  const sortedRewards = [...appState.rewards].sort((a, b) => {
    const canA = currentUser.points >= a.pointsCost ? 0 : 1;
    const canB = currentUser.points >= b.pointsCost ? 0 : 1;
    if (canA !== canB) return canA - canB;
    return a.pointsCost - b.pointsCost;
  });

  const myVouchers = appState.vouchers.filter((v) => v.userId === currentUser.id);
  const treesEquivalent = (currentUser.co2SavedKg / 21).toFixed(1);
  const estimatedFuelSavedRon = Math.round(currentUser.sharedKm * 0.55);

  const badges = [
    {
      title: 'Primul Drum Împărțit',
      unlocked: currentUser.completedRidesCount >= 1,
    },
    {
      title: 'Eco Pioneer (25+ kg CO₂)',
      unlocked: currentUser.co2SavedKg >= 25,
    },
    {
      title: 'Navetist Constant (50+ curse)',
      unlocked: currentUser.completedRidesCount >= 50,
    },
  ];

  const handleConfirmRedeem = async () => {
    if (!confirmReward || redeeming) return;
    setRedeeming(true);
    try {
      const voucher = await onRedeemReward(confirmReward.id);
      setConfirmReward(null);
      setActiveVoucher(voucher);
    } finally {
      setRedeeming(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Eco-Impact KPI Cards */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="surface-card rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)]">
            <span>Puncte disponibile</span>
            <Sparkles className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[var(--text-primary)]">
            {currentUser.points.toLocaleString('ro-RO')}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
            Câștigate din curse finalizate
          </p>
        </div>

        <div className="surface-card rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)]">
            <span>CO₂ economisit</span>
            <Leaf className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
            {currentUser.co2SavedKg} kg
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
            ~0.145 kg CO₂ / km împărțit
          </p>
        </div>

        <div className="surface-card rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)]">
            <span>Echivalent copaci</span>
            <Trees className="h-4 w-4 text-teal-500" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[var(--text-primary)]">
            {treesEquivalent}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
            {currentUser.sharedKm} km parcurși împreună
          </p>
        </div>

        <div className="surface-card rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)]">
            <span>Combustibil salvat</span>
            <Wallet className="h-4 w-4 text-indigo-500" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[var(--text-primary)]">
            ~{estimatedFuelSavedRon} RON
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
            Impact estimat în comunitate
          </p>
        </div>
      </section>

      {/* Achievement Badges */}
      <section className="surface-card rounded-2xl p-4 shadow-sm">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
          <Award className="h-4 w-4 text-amber-500" /> Realizări Eco
        </h3>
        <div className="flex flex-wrap gap-2">
          {badges.map((b) => (
            <span
              key={b.title}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${
                b.unlocked
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {b.title}
            </span>
          ))}
        </div>
      </section>

      {/* Rewards Marketplace */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-base font-bold text-[var(--text-primary)]">
            <Gift className="h-5 w-5 text-teal-500" /> Catalog Recompense Parteneri
          </h3>
          <span className="text-xs text-[var(--text-secondary)]">
            Sortate după disponibilitate
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {sortedRewards.map((reward) => {
            const canAfford = currentUser.points >= reward.pointsCost;
            return (
              <article
                key={reward.id}
                className="surface-card flex flex-col justify-between overflow-hidden rounded-2xl shadow-sm"
              >
                <div>
                  <div
                    className="flex items-center justify-between px-4 py-3 text-white"
                    style={{ backgroundColor: reward.accentColor }}
                  >
                    <span className="text-xs font-bold uppercase tracking-wider">
                      {reward.partnerName}
                    </span>
                    <span className="rounded-full bg-black/25 px-2.5 py-0.5 text-xs font-bold">
                      {reward.pointsCost} pct
                    </span>
                  </div>
                  <div className="p-4">
                    <h4 className="text-sm font-bold text-[var(--text-primary)]">
                      {reward.title}
                    </h4>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {reward.description}
                    </p>
                  </div>
                </div>

                <div className="px-4 pb-4">
                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => setConfirmReward(reward)}
                    className={`w-full rounded-xl py-2.5 text-xs font-semibold transition ${
                      canAfford
                        ? 'bg-teal-600 text-white hover:bg-teal-700'
                        : 'cursor-not-allowed bg-[var(--bg-subtle)] text-[var(--text-muted)]'
                    }`}
                  >
                    {canAfford
                      ? 'Revendică Voucher QR'
                      : `Mai ai nevoie de ${reward.pointsCost - currentUser.points} pct`}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* My Redeemed Vouchers */}
      <section className="surface-card rounded-2xl p-4 shadow-sm">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
          <Ticket className="h-4 w-4 text-indigo-500" /> Voucherele mele ({myVouchers.length})
        </h3>
        {myVouchers.length === 0 ? (
          <p className="text-xs text-[var(--text-secondary)]">
            Nu ai revendicat niciun voucher încă. Alege o recompensă din catalogul de mai sus!
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {myVouchers.map((v) => (
              <div
                key={v.id}
                className="surface-subtle flex items-center justify-between gap-3 rounded-xl p-3"
              >
                <div>
                  <p className="text-sm font-semibold text-[var(--text-primary)]">{v.title}</p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {v.partnerName} • Cod: <code className="font-mono font-bold">{v.code}</code>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveVoucher(v)}
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <QrCode className="h-3.5 w-3.5" /> Arată QR
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Confirmation Native Dialog */}
      <NativeDialog
        open={Boolean(confirmReward)}
        onClose={() => setConfirmReward(null)}
        title="Confirmare Revendicare"
        maxWidthClass="max-w-md"
      >
        {confirmReward && (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-[var(--text-primary)]">
              Ești sigur că vrei să revendici{' '}
              <strong>{confirmReward.title}</strong> ({confirmReward.partnerName}) pentru{' '}
              <strong>{confirmReward.pointsCost} puncte</strong>?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmReward(null)}
                className="rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-sm font-medium text-[var(--text-secondary)]"
              >
                Anulează
              </button>
              <button
                type="button"
                disabled={redeeming}
                onClick={handleConfirmRedeem}
                className="rounded-xl bg-teal-600 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
              >
                {redeeming ? 'Se generează...' : 'Confirmă & Generează QR'}
              </button>
            </div>
          </div>
        )}
      </NativeDialog>

      {/* Voucher QR Code Dialog */}
      <NativeDialog
        open={Boolean(activeVoucher)}
        onClose={() => setActiveVoucher(null)}
        title={activeVoucher?.title ?? 'Voucher'}
        subtitle={activeVoucher ? `Partener: ${activeVoucher.partnerName}` : undefined}
        maxWidthClass="max-w-sm"
      >
        {activeVoucher && (
          <div className="flex flex-col items-center gap-4 text-center">
            <p className="text-xs text-[var(--text-secondary)]">
              Prezintă acest cod QR unic la casa partenerului:
            </p>
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-white p-4">
              <QRCodeSVG value={`COMMUTE:${activeVoucher.code}:${activeVoucher.partnerName}`} size={184} />
            </div>
            <div className="surface-subtle w-full rounded-xl px-3 py-2">
              <span className="font-mono text-sm font-bold tracking-wider text-[var(--text-primary)]">
                {activeVoucher.code}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveVoucher(null)}
              className="w-full rounded-xl bg-teal-600 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
            >
              Gata
            </button>
          </div>
        )}
      </NativeDialog>
    </div>
  );
}
