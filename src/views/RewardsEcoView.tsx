import { useState } from 'react';
import { ArrowRight, Check, Copy, QrCode } from 'lucide-react';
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
  const [copiedCode, setCopiedCode] = useState(false);

  const sortedRewards = [...appState.rewards].sort((a, b) => {
    const canA = currentUser.points >= a.pointsCost ? 0 : 1;
    const canB = currentUser.points >= b.pointsCost ? 0 : 1;
    if (canA !== canB) return canA - canB;
    return a.pointsCost - b.pointsCost;
  });

  const myVouchers = appState.vouchers.filter((v) => v.userId === currentUser.id);
  const treesEquivalent = (currentUser.co2SavedKg / 21).toFixed(1).replace('.', ',');
  const co2Formatted = currentUser.co2SavedKg.toFixed(1).replace('.', ',');
  const estimatedFuelSavedRon = Math.round(currentUser.sharedKm * 0.55);

  const badges = [
    {
      title: 'Primul Drum Împărțit',
      unlocked: currentUser.completedRidesCount >= 1,
    },
    {
      title: 'Eco Pioneer · 25+ kg CO₂',
      unlocked: currentUser.co2SavedKg >= 25,
    },
    {
      title: '50+ curse · Navetist Constant',
      unlocked: currentUser.completedRidesCount >= 50,
    },
  ];

  const handleConfirmRedeem = async () => {
    if (!confirmReward || redeeming) return;
    setRedeeming(true);
    try {
      const voucher = await onRedeemReward(confirmReward.id);
      setConfirmReward(null);
      setCopiedCode(false);
      setActiveVoucher(voucher);
    } finally {
      setRedeeming(false);
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // ignore clipboard restrictions
    }
  };

  return (
    <div className="flex flex-col gap-7">
      {/* Page Hero Header (Figma Page 3 & Page 4) */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-[var(--ink)] lg:text-[34px]">
            Drumuri comune. Impact real.
          </h1>
          <p className="mt-1 text-[14px] text-[var(--muted)]">
            Fiecare kilometru împărțit contează pentru București.
          </p>
        </div>
        <span className="rounded-full bg-[var(--brand-soft)] px-3 py-1 text-[12px] font-semibold text-[var(--brand-text)]">
          Actualizat astăzi
        </span>
      </div>

      {/* 4-Column KPI Bento Grid */}
      <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4 lg:gap-4">
        <div className="surface-card rounded-[16px] p-4 lg:p-5">
          <p className="text-[12px] font-medium text-[var(--muted)]">Puncte disponibile</p>
          <p className="mt-2 font-mono-tabular text-[28px] font-semibold leading-none tracking-tight text-[var(--brand-text)] lg:text-[32px]">
            {currentUser.points.toLocaleString('ro-RO')}
          </p>
          <p className="mt-2.5 text-[11px] text-[var(--muted)]">Câștigate din curse finalizate</p>
        </div>

        <div className="surface-card rounded-[16px] p-4 lg:p-5">
          <p className="text-[12px] font-medium text-[var(--muted)]">CO₂ economisit</p>
          <p className="mt-2 font-mono-tabular text-[28px] font-semibold leading-none tracking-tight text-[var(--eco-text)] lg:text-[32px]">
            {co2Formatted} kg
          </p>
          <p className="mt-2.5 text-[11px] text-[var(--muted)]">
            {currentUser.sharedKm} km parcurși împreună
          </p>
        </div>

        <div className="surface-card rounded-[16px] p-4 lg:p-5">
          <p className="text-[12px] font-medium text-[var(--muted)]">Echivalent copaci</p>
          <p className="mt-2 font-mono-tabular text-[28px] font-semibold leading-none tracking-tight text-[var(--eco-text)] lg:text-[32px]">
            {treesEquivalent}
          </p>
          <p className="mt-2.5 text-[11px] text-[var(--muted)]">Un oraș mai respirabil</p>
        </div>

        <div className="surface-card rounded-[16px] p-4 lg:p-5">
          <p className="text-[12px] font-medium text-[var(--muted)]">Combustibil economisit</p>
          <p className="mt-2 font-mono-tabular text-[28px] font-semibold leading-none tracking-tight text-[var(--ink)] lg:text-[32px]">
            ~{estimatedFuelSavedRon} RON
          </p>
          <p className="mt-2.5 text-[11px] text-[var(--muted)]">Impact estimat în comunitate</p>
        </div>
      </section>

      {/* Achievement Badges Strip */}
      <section className="flex flex-wrap items-center gap-2.5">
        <span className="mr-1 text-[14px] font-semibold text-[var(--ink)]">Realizări Eco</span>
        {badges.map((b) => (
          <span
            key={b.title}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-semibold ${
              b.unlocked
                ? 'bg-[var(--brand-soft)] text-[var(--brand-text)]'
                : 'bg-[var(--subtle)] text-[var(--muted)]'
            }`}
          >
            {b.unlocked && <Check className="h-3.5 w-3.5" />}
            {b.title}
          </span>
        ))}
      </section>

      {/* Partner Rewards Catalog (3x2 Grid) */}
      <section>
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[18px] font-semibold text-[var(--ink)]">
            Catalog Recompense
          </h2>
          <span className="text-[12px] text-[var(--muted)]">
            Catalog demonstrativ · Sortate după disponibilitate
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {sortedRewards.map((reward) => {
            const canAfford = currentUser.points >= reward.pointsCost;
            const progressPct = Math.min(100, Math.round((currentUser.points / reward.pointsCost) * 100));
            return (
              <article
                key={reward.id}
                className="surface-card flex flex-col justify-between gap-4 rounded-[18px] p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-[15px] font-semibold"
                      style={{ color: reward.accentColor }}
                    >
                      {reward.partnerName}
                    </span>
                    <span className="rounded-full bg-[var(--subtle)] px-2.5 py-0.5 font-mono-tabular text-[11px] font-semibold text-[var(--ink)]">
                      {reward.pointsCost} pct
                    </span>
                  </div>
                  <h3 className="mt-2 text-[15px] font-semibold text-[var(--ink)]">
                    {reward.title}
                  </h3>
                  <p className="mt-1 text-[12px] leading-relaxed text-[var(--muted)]">
                    {reward.description}
                  </p>
                </div>

                {canAfford ? (
                  <button
                    type="button"
                    onClick={() => setConfirmReward(reward)}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-[12px] bg-[var(--subtle)] py-2.5 text-[13px] font-semibold text-[var(--ink)] transition hover:bg-[var(--action)] hover:text-white"
                  >
                    Revendică Voucher QR <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <div className="flex flex-col gap-1.5">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--subtle)]">
                      <div
                        className="h-full rounded-full bg-[var(--brand)]"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between font-mono-tabular text-[11px] text-[var(--muted)]">
                      <span>
                        {currentUser.points.toLocaleString('ro-RO')} / {reward.pointsCost} pct
                      </span>
                      <span>Mai ai nevoie de {reward.pointsCost - currentUser.points} pct</span>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* My Redeemed Vouchers Bar */}
      <section className="surface-card rounded-[16px] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h3 className="text-[15px] font-semibold text-[var(--ink)]">Voucherele mele</h3>
            <span className="rounded-full bg-[var(--subtle)] px-2.5 py-0.5 font-mono-tabular text-[11px] font-medium text-[var(--muted)]">
              {myVouchers.length} {myVouchers.length === 1 ? 'voucher' : 'vouchere'}
            </span>
          </div>
          {myVouchers.length === 0 && (
            <p className="text-[12px] text-[var(--muted)]">
              Niciun voucher încă. Alege o recompensă și transformă punctele în ceva bun.
            </p>
          )}
        </div>

        {myVouchers.length > 0 && (
          <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {myVouchers.map((v) => (
              <div
                key={v.id}
                className="flex items-center justify-between gap-3 rounded-[12px] bg-[var(--subtle)] px-3.5 py-2.5"
              >
                <div>
                  <p className="text-[13px] font-semibold text-[var(--ink)]">{v.title}</p>
                  <p className="text-[11px] text-[var(--muted)]">
                    {v.partnerName} · <code className="font-mono-tabular font-semibold">{v.code}</code>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCopiedCode(false);
                    setActiveVoucher(v);
                  }}
                  className="inline-flex items-center gap-1 rounded-[10px] bg-[var(--action)] px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-[var(--action-hover)]"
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
            <p className="text-sm text-[var(--ink)]">
              Ești sigur că vrei să revendici <strong>{confirmReward.title}</strong> (
              {confirmReward.partnerName}) pentru{' '}
              <strong className="font-mono-tabular">{confirmReward.pointsCost} puncte</strong>?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmReward(null)}
                className="rounded-[12px] bg-[var(--subtle)] px-4 py-2 text-sm font-medium text-[var(--ink)]"
              >
                Anulează
              </button>
              <button
                type="button"
                disabled={redeeming}
                onClick={handleConfirmRedeem}
                className="rounded-[12px] bg-[var(--action)] px-5 py-2 text-sm font-semibold text-white hover:bg-[var(--action-hover)] disabled:opacity-50"
              >
                {redeeming ? 'Se generează...' : 'Confirmă & Generează QR'}
              </button>
            </div>
          </div>
        )}
      </NativeDialog>

      {/* Voucher QR Code Dialog (Figma Page 5) */}
      <NativeDialog
        open={Boolean(activeVoucher)}
        onClose={() => setActiveVoucher(null)}
        title="Voucher QR"
        subtitle={activeVoucher ? `Recompensă revendicată · ${activeVoucher.partnerName}` : undefined}
        maxWidthClass="max-w-sm"
      >
        {activeVoucher && (
          <div className="flex flex-col items-center gap-4 text-center">
            <div>
              <p className="text-[24px] font-semibold text-[var(--brand-text)]">
                {activeVoucher.partnerName}
              </p>
              <p className="mt-0.5 text-[15px] font-semibold text-[var(--ink)]">
                {activeVoucher.title}
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-white p-4">
              <QRCodeSVG
                value={`COMMUTE:${activeVoucher.code}:${activeVoucher.partnerName}`}
                size={172}
                fgColor="#122b36"
              />
            </div>

            <div>
              <p className="font-mono-tabular text-[20px] font-semibold tracking-wider text-[var(--ink)]">
                {activeVoucher.code}
              </p>
              <p className="mt-1 text-[12px] text-[var(--muted)]">
                Arată codul la casă · o singură utilizare
              </p>
            </div>

            <span className="rounded-full bg-[var(--brand-soft)] px-3 py-1 font-mono-tabular text-[11px] font-semibold text-[var(--brand-text)]">
              Voucher activ · {activeVoucher.pointsSpent} pct
            </span>

            <button
              type="button"
              onClick={() => handleCopyCode(activeVoucher.code)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-[12px] bg-[var(--action)] py-3 text-sm font-semibold text-white transition hover:bg-[var(--action-hover)]"
            >
              {copiedCode ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copiedCode ? 'Cod copiat!' : 'Copiază codul'}
            </button>
          </div>
        )}
      </NativeDialog>
    </div>
  );
}
