import React, { useEffect, useState } from 'react';
import { Bell, Crown, LogOut, ShieldCheck, User as UserIcon } from 'lucide-react';
import {
  claimOwner,
  fetchSetupStatus,
  loginUser,
  registerUser,
  requestPasswordReset,
  updateProfile,
} from '../lib/api';
import {
  firebaseEmailSignIn,
  firebaseResetPassword,
  firebaseSignOutUser,
  isFirebaseConfigured,
  verifyFirebaseAdminRole,
} from '../lib/firebase';
import type { NotificationItem, PaymentRecord, UserProfile } from '../types';

interface AccountViewProps {
  user: UserProfile | null;
  token: string | null;
  payments: PaymentRecord[];
  notifications: NotificationItem[];
  onAuthenticated: (token: string, user: UserProfile) => void;
  onLogout: () => void;
  onProfileUpdated: (user: UserProfile) => void;
  onGoPremium: () => void;
  onGoAdmin: () => void;
}

export const AccountView: React.FC<AccountViewProps> = ({
  user,
  token,
  payments,
  notifications,
  onAuthenticated,
  onLogout,
  onProfileUpdated,
  onGoPremium,
  onGoAdmin,
}) => {
  const [mode, setMode] = useState<'login' | 'register' | 'reset' | 'owner'>('login');
  const [hasOwner, setHasOwner] = useState(true);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [editName, setEditName] = useState(user?.name || '');
  const [editPhone, setEditPhone] = useState(user?.phone || '');
  const [saveProfileMsg, setSaveProfileMsg] = useState<string | null>(null);

  useEffect(() => {
    void fetchSetupStatus()
      .then((s) => setHasOwner(s.hasOwner))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    setEditName(user?.name || '');
    setEditPhone(user?.phone || '');
  }, [user]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      if (mode === 'login') {
        const res = await loginUser({ email, password });
        if (isFirebaseConfigured) {
          // Best-effort parallel Firebase Auth sign-in & Firestore role check when keys are configured
          try {
            const cred = await firebaseEmailSignIn(email, password);
            await verifyFirebaseAdminRole(cred.user);
          } catch {
            // Keep server session active if user hasn't mirrored account in Firebase Auth yet
          }
        }
        onAuthenticated(res.token, res.user);
      } else if (mode === 'register') {
        const res = await registerUser({ name, email, phone, password });
        onAuthenticated(res.token, res.user);
      } else if (mode === 'owner') {
        const res = await claimOwner({ name, email, password });
        setHasOwner(true);
        onAuthenticated(res.token, res.user);
      } else {
        if (isFirebaseConfigured) {
          try {
            await firebaseResetPassword(email);
            setMessage('Password reset email sent via Firebase Authentication.');
            setPassword('');
            return;
          } catch {
            // Fall through to backend message
          }
        }
        const res = await requestPasswordReset(email);
        setMessage(res.message);
      }
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSaveProfileMsg(null);
    try {
      const res = await updateProfile(token, { name: editName, phone: editPhone });
      onProfileUpdated(res.user);
      setSaveProfileMsg('Profile updated.');
    } catch (err) {
      setSaveProfileMsg(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  if (!user) {
    return (
      <div className="max-w-md mx-auto py-8 animate-view-enter space-y-5">
        <div className="rounded-2xl border border-[#1C2940] bg-[#0B1220] p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-3">
            <img
              src="/src/assets/images/starnibo_tv_emblem_1797698983337.jpg"
              alt="STARNIBO FOOTBALL TV"
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-xl border border-[#1C2940] object-cover"
            />
            <div>
              <h1 className="text-xl font-semibold text-[#F5F8FA]">
                {mode === 'login'
                  ? 'Sign In'
                  : mode === 'register'
                  ? 'Create Free Account'
                  : mode === 'owner'
                  ? 'Platform Owner Setup'
                  : 'Reset Password'}
              </h1>
              <p className="text-xs text-[#8B9BB4]">STARNIBO FOOTBALL TV</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#06090C] border border-[#1C2940]">
            <button
              type="button"
              onClick={() => { setMode('login'); setError(null); setMessage(null); }}
              className={`flex-1 py-1.5 px-2 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${mode === 'login' ? 'bg-[#111B30] text-[#00C853]' : 'text-[#8B9BB4]'}`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => { setMode('register'); setError(null); setMessage(null); }}
              className={`flex-1 py-1.5 px-2 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${mode === 'register' ? 'bg-[#111B30] text-[#00C853]' : 'text-[#8B9BB4]'}`}
            >
              Register
            </button>
            <button
              type="button"
              onClick={() => { setMode('reset'); setError(null); setMessage(null); }}
              className={`flex-1 py-1.5 px-2 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${mode === 'reset' ? 'bg-[#111B30] text-[#00C853]' : 'text-[#8B9BB4]'}`}
            >
              Reset
            </button>
            {!hasOwner && (
              <button
                type="button"
                onClick={() => { setMode('owner'); setError(null); setMessage(null); }}
                className={`flex-1 py-1.5 px-2 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${mode === 'owner' ? 'bg-[#111B30] text-amber-400' : 'text-amber-400/80 hover:text-amber-400'}`}
              >
                Owner Setup
              </button>
            )}
          </div>

          {mode === 'owner' && (
            <div className="px-3.5 py-2.5 rounded-lg border border-amber-400/30 bg-amber-400/10 text-xs text-amber-200 leading-relaxed">
              One-time secure setup for the authorized platform owner account. No default or hardcoded password exists—set your own strong password (at least 10 characters).
            </div>
          )}

          <form onSubmit={(e) => void handleAuth(e)} className="space-y-3.5">
            {(mode === 'register' || mode === 'owner') && (
              <div className="space-y-1">
                <label className="text-xs text-[#8B9BB4]">Full Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA] focus:outline-none focus:border-[#00C853]"
                />
              </div>
            )}

            <div className="space-y-1">
              <label className="text-xs text-[#8B9BB4]">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA] focus:outline-none focus:border-[#00C853]"
              />
            </div>

            {mode === 'register' && (
              <div className="space-y-1">
                <label className="text-xs text-[#8B9BB4]">Phone Number (Optional, Tanzania)</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+255..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA] focus:outline-none focus:border-[#00C853]"
                />
              </div>
            )}

            {mode !== 'reset' && (
              <div className="space-y-1">
                <label className="text-xs text-[#8B9BB4]">
                  Password {mode === 'owner' ? '(min 10 characters)' : mode === 'register' ? '(min 8 characters)' : ''}
                </label>
                <input
                  type="password"
                  required
                  minLength={mode === 'owner' ? 10 : mode === 'register' ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA] focus:outline-none focus:border-[#00C853]"
                />
              </div>
            )}

            {error && <p className="text-xs text-red-400">{error}</p>}
            {message && <p className="text-xs text-[#00C853]">{message}</p>}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-lg bg-[#00C853] text-[#06090C] text-sm font-semibold hover:bg-[#00a844] transition-colors cursor-pointer disabled:opacity-60"
            >
              {busy
                ? 'Please wait...'
                : mode === 'login'
                ? 'Sign In'
                : mode === 'register'
                ? 'Create Account'
                : mode === 'owner'
                ? 'Claim Owner Account'
                : 'Request Reset Link'}
            </button>
          </form>

          {isFirebaseConfigured && (
            <p className="text-[11px] text-center text-[#8B9BB4]">
              Firebase Authentication enabled for verified role checks.
            </p>
          )}
        </div>
      </div>
    );
  }

  const isAdmin = user.role === 'admin' || user.role === 'owner';

  return (
    <div className="space-y-6 animate-view-enter">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#F5F8FA]">My Account</h1>
          <p className="text-sm text-[#8B9BB4]">
            {user.email} · Role: <span className="capitalize text-[#00C853]">{user.role}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {isAdmin && (
            <button
              onClick={onGoAdmin}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111B30] border border-[#00C853]/40 text-xs font-semibold text-[#00C853] cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              Open Admin Dashboard
            </button>
          )}
          <button
            onClick={() => {
              void firebaseSignOutUser().catch(() => undefined);
              onLogout();
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#1C2940] bg-[#0B1220] text-xs font-medium text-[#CBD5E1] hover:text-white cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </div>

      {!isAdmin && !hasOwner && (
        <div className="rounded-xl border border-amber-400/30 bg-amber-400/5 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="text-xs text-[#CBD5E1] leading-relaxed">
            <span className="font-semibold text-amber-300">Initial Owner Setup not completed yet.</span>{' '}
            If you are the authorized platform owner and signed in as a standard user first, sign out and open <strong className="text-[#F5F8FA]">Owner Setup</strong> to verify your account password and enable the Admin Dashboard.
          </div>
          <button
            type="button"
            onClick={() => {
              setMode('owner');
              onLogout();
            }}
            className="px-3.5 py-2 rounded-lg border border-amber-400/40 text-amber-300 text-xs font-semibold hover:bg-amber-400/10 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Go to Owner Setup
          </button>
        </div>
      )}

      {/* Subscription Status */}
      <div className="rounded-2xl border border-[#1C2940] bg-[#0B1220] p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-[#8B9BB4]">
            <Crown className={`w-4 h-4 ${user.subscriptionStatus === 'active' ? 'text-[#00C853]' : 'text-amber-400'}`} />
            <span>Subscription Status</span>
          </div>
          <div className="text-xl font-semibold text-[#F5F8FA] capitalize">
            {user.subscriptionStatus === 'active'
              ? `${user.activePackageName || 'Premium'} (Active)`
              : user.subscriptionStatus === 'expired'
              ? 'Expired — Free Access Only'
              : 'Free Account'}
          </div>
          <p className="text-xs text-[#8B9BB4]">
            {user.subscriptionExpiresAt
              ? `Expiry: ${new Date(user.subscriptionExpiresAt).toLocaleString()}`
              : 'Upgrade to unlock all authorized Premium live football broadcasts.'}
          </p>
        </div>
        <button
          onClick={onGoPremium}
          className="px-4 py-2.5 rounded-lg bg-[#00C853] text-[#06090C] text-sm font-semibold hover:bg-[#00a844] cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          {user.subscriptionStatus === 'active' ? 'Extend Subscription' : 'Upgrade to Premium'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Profile Form */}
        <form onSubmit={(e) => void handleProfileSave(e)} className="rounded-2xl border border-[#1C2940] bg-[#0B1220] p-6 space-y-4">
          <div className="flex items-center gap-2">
            <UserIcon className="w-4 h-4 text-[#00C853]" />
            <h2 className="text-base font-semibold text-[#F5F8FA]">Profile Details</h2>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-[#8B9BB4]">Display Name</label>
            <input
              type="text"
              required
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-[#8B9BB4]">Phone Number</label>
            <input
              type="tel"
              value={editPhone}
              onChange={(e) => setEditPhone(e.target.value)}
              className="w-full px-3.5 py-2 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA]"
            />
          </div>
          {saveProfileMsg && <p className="text-xs text-[#00C853]">{saveProfileMsg}</p>}
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-[#111B30] border border-[#1C2940] text-sm font-medium text-[#F5F8FA] hover:bg-[#172542] cursor-pointer"
          >
            Save Profile
          </button>
        </form>

        {/* Notifications */}
        <div className="rounded-2xl border border-[#1C2940] bg-[#0B1220] p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#00C853]" />
            <h2 className="text-base font-semibold text-[#F5F8FA]">Notifications</h2>
          </div>
          <div className="divide-y divide-[#1C2940] max-h-[260px] overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="text-xs text-[#8B9BB4] py-4">No notifications yet.</p>
            ) : (
              notifications.map((n) => (
                <div key={n.id} className="py-3 space-y-0.5">
                  <div className="text-xs font-semibold text-[#F5F8FA]">{n.title}</div>
                  <p className="text-xs text-[#8B9BB4]">{n.message}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Payment History */}
      <div className="rounded-2xl border border-[#1C2940] bg-[#0B1220] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#1C2940]">
          <h2 className="text-base font-semibold text-[#F5F8FA]">My Payment Submissions</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#1C2940] text-left text-xs text-[#8B9BB4]">
                <th className="py-3 px-6 font-medium">Reference</th>
                <th className="py-3 px-6 font-medium">Package</th>
                <th className="py-3 px-6 font-medium">Provider</th>
                <th className="py-3 px-6 font-medium text-right">Amount</th>
                <th className="py-3 px-6 font-medium text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1C2940]">
              {payments.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 px-6 text-xs text-[#8B9BB4] text-center">
                    No payment submissions yet.
                  </td>
                </tr>
              ) : (
                payments.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 px-6 font-mono text-xs text-[#F5F8FA]">{p.reference}</td>
                    <td className="py-3 px-6 text-xs text-[#CBD5E1]">{p.packageName}</td>
                    <td className="py-3 px-6 text-xs text-[#8B9BB4]">{p.provider}</td>
                    <td className="py-3 px-6 text-right font-mono tabular-nums text-xs text-[#F5F8FA]">
                      TZS {p.amountTzs.toLocaleString()}
                    </td>
                    <td
                      className={`py-3 px-6 text-right font-mono text-xs uppercase ${
                        p.status === 'approved'
                          ? 'text-[#00C853]'
                          : p.status === 'rejected'
                          ? 'text-red-400'
                          : 'text-amber-400'
                      }`}
                    >
                      {p.status}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
