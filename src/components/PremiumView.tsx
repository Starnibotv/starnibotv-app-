import React, { useEffect, useState } from 'react';
import { Check, CheckCircle2, Crown, Smartphone } from 'lucide-react';
import { submitPayment } from '../lib/api';
import type {
  PaymentProvider,
  PlatformSettings,
  SubscriptionPackage,
  UserProfile,
} from '../types';

interface PremiumViewProps {
  packages: SubscriptionPackage[];
  settings: PlatformSettings;
  user: UserProfile | null;
  token: string | null;
  initialPackageId: string | null;
  onRequireSignIn: () => void;
  onSubmitted: () => void;
}

export const PremiumView: React.FC<PremiumViewProps> = ({
  packages,
  settings,
  user,
  token,
  initialPackageId,
  onRequireSignIn,
  onSubmitted,
}) => {
  const [selectedPkgId, setSelectedPkgId] = useState<string>(initialPackageId || packages[0]?.id || '');
  const enabledProviders = settings.paymentNumbers.filter((p) => p.enabled);
  const [provider, setProvider] = useState<PaymentProvider>(
    enabledProviders[0]?.provider || 'Mixx by Yas'
  );
  const [senderPhone, setSenderPhone] = useState(user?.phone || '');
  const [reference, setReference] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successRef, setSuccessRef] = useState<string | null>(null);

  useEffect(() => {
    if (initialPackageId) setSelectedPkgId(initialPackageId);
  }, [initialPackageId]);

  const selectedPkg = packages.find((p) => p.id === selectedPkgId) || packages[0];
  const providerConfig = settings.paymentNumbers.find((p) => p.provider === provider);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessRef(null);
    if (!token || !user) {
      onRequireSignIn();
      return;
    }
    if (!selectedPkg) return;
    setSubmitting(true);
    try {
      const rec = await submitPayment(token, {
        packageId: selectedPkg.id,
        provider,
        senderPhone,
        reference,
      });
      setSuccessRef(rec.reference);
      setReference('');
      onSubmitted();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit payment reference.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8 animate-view-enter">
      <div>
        <div className="flex items-center gap-2">
          <Crown className="w-6 h-6 text-amber-400" />
          <h1 className="text-2xl font-semibold text-[#F5F8FA]">Premium Subscriptions</h1>
        </div>
        <p className="text-sm text-[#8B9BB4] mt-1">
          Pay via Tanzania mobile money (Mixx by Yas, M-Pesa, Airtel Money, or HaloPesa). Premium activates immediately after admin reference verification.
        </p>
      </div>

      {user?.subscriptionStatus === 'active' && (
        <div className="p-4 rounded-xl border border-[#00C853]/40 bg-[#00C853]/10 flex items-center gap-3 text-sm">
          <CheckCircle2 className="w-5 h-5 text-[#00C853] shrink-0" />
          <div>
            <span className="font-semibold text-[#F5F8FA]">Active Premium Subscription: </span>
            <span className="text-[#CBD5E1]">
              {user.activePackageName || 'Premium'} · Expires{' '}
              {user.subscriptionExpiresAt ? new Date(user.subscriptionExpiresAt).toLocaleString() : '—'}
            </span>
          </div>
        </div>
      )}

      {/* Package Selection */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {packages.map((pkg) => {
          const active = selectedPkg?.id === pkg.id;
          return (
            <button
              key={pkg.id}
              onClick={() => setSelectedPkgId(pkg.id)}
              className={`text-left rounded-2xl border p-6 transition-colors cursor-pointer flex flex-col justify-between gap-4 ${
                active
                  ? 'border-[#00C853] bg-[#00C853]/10'
                  : 'border-[#1C2940] bg-[#0B1220] hover:border-[#2A3D5E]'
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-base font-semibold text-[#F5F8FA]">{pkg.name}</span>
                  {active && <span className="text-xs font-mono text-[#00C853]">Selected</span>}
                </div>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-3xl font-bold font-mono tabular-nums text-[#F5F8FA]">
                    {pkg.priceTzs.toLocaleString()}
                  </span>
                  <span className="text-xs text-[#8B9BB4]">TZS · {pkg.durationDays}d</span>
                </div>
                <ul className="space-y-1.5 pt-2">
                  {pkg.features.map((f, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs text-[#CBD5E1]">
                      <Check className="w-3.5 h-3.5 text-[#00C853] shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </button>
          );
        })}
      </div>

      {/* Tanzania Mobile Money Checkout */}
      {selectedPkg && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-[#1C2940] bg-[#0B1220] p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Smartphone className="w-5 h-5 text-[#00C853]" />
              <h2 className="text-lg font-semibold text-[#F5F8FA]">Step 1: Send Mobile Money Payment</h2>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {enabledProviders.map((cfg) => (
                <button
                  key={cfg.provider}
                  type="button"
                  onClick={() => setProvider(cfg.provider)}
                  className={`py-2.5 px-3 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                    provider === cfg.provider
                      ? 'border-[#00C853] bg-[#00C853]/15 text-[#00C853]'
                      : 'border-[#1C2940] bg-[#06090C] text-[#CBD5E1] hover:border-[#2A3D5E]'
                  }`}
                >
                  {cfg.provider}
                </button>
              ))}
            </div>

            {providerConfig && (
              <div className="p-4 rounded-xl bg-[#06090C] border border-[#1C2940] space-y-2 text-sm">
                <div className="flex justify-between gap-2">
                  <span className="text-[#8B9BB4]">Amount to Pay</span>
                  <span className="font-mono font-bold tabular-nums text-[#00C853]">
                    TZS {selectedPkg.priceTzs.toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#8B9BB4]">Network</span>
                  <span className="font-medium text-[#F5F8FA]">{providerConfig.provider}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#8B9BB4]">Payment Number</span>
                  <span className="font-mono font-semibold text-[#F5F8FA]">{providerConfig.number}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#8B9BB4]">Account Name</span>
                  <span className="text-[#CBD5E1]">{providerConfig.accountName}</span>
                </div>
                <p className="text-xs text-[#8B9BB4] pt-2 border-t border-[#1C2940] leading-relaxed">
                  {providerConfig.instructions}
                </p>
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="rounded-2xl border border-[#1C2940] bg-[#0B1220] p-6 space-y-4"
          >
            <h2 className="text-lg font-semibold text-[#F5F8FA]">Step 2: Submit Transaction Reference</h2>
            <p className="text-xs text-[#8B9BB4]">
              After sending payment, enter the SMS confirmation code below. Payments are never auto-approved — an administrator verifies each reference before activating your plan.
            </p>

            <div className="space-y-1.5">
              <label className="text-xs text-[#8B9BB4]">Phone Number Used for Payment</label>
              <input
                type="tel"
                required
                value={senderPhone}
                onChange={(e) => setSenderPhone(e.target.value)}
                placeholder="e.g. 0712 345 678"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA] focus:outline-none focus:border-[#00C853]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs text-[#8B9BB4]">Transaction Reference / Receipt ID</label>
              <input
                type="text"
                required
                minLength={4}
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="e.g. MP261219ABC45"
                className="w-full px-3.5 py-2.5 text-sm font-mono uppercase rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA] focus:outline-none focus:border-[#00C853]"
              />
            </div>

            {error && <p className="text-xs text-red-400">{error}</p>}
            {successRef && (
              <p className="text-xs text-[#00C853]">
                Reference <strong>{successRef}</strong> submitted! Track verification status inside My Account.
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-lg bg-[#00C853] text-[#06090C] text-sm font-semibold hover:bg-[#00a844] transition-colors cursor-pointer disabled:opacity-60"
            >
              {!user ? 'Sign In to Submit Payment' : submitting ? 'Submitting...' : 'Submit for Verification'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
