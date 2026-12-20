import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Calendar,
  Crown,
  Globe,
  Home,
  Mail,
  Menu,
  MessageCircle,
  Newspaper,
  Phone,
  RefreshCw,
  ShieldCheck,
  Table2,
  Trophy,
  Tv,
  User,
  X,
} from 'lucide-react';
import { fetchBootstrap, fetchMe } from './lib/api';
import type {
  AppPage,
  MatchPublic,
  NotificationItem,
  PaymentRecord,
  PublicBootstrap,
  TvChannelPublic,
  UserProfile,
} from './types';
import { HomeView } from './components/HomeView';
import { LeaguesView, LiveTvView, MatchesView } from './components/CatalogViews';
import { FixturesView, FootballCentreView, StandingsView } from './components/FootballCentreView';
import { NewsView } from './components/NewsView';
import { PremiumView } from './components/PremiumView';
import { AccountView } from './components/AccountView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { StreamPlayer } from './components/StreamPlayer';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';

const FALLBACK_LOGO = '/src/assets/images/starnibo_tv_emblem_1797698983337.jpg';

function safeLogoUrl(raw?: string | null): string {
  if (!raw) return FALLBACK_LOGO;
  const trimmed = raw.trim();
  if (trimmed.startsWith('/') || trimmed.startsWith('https://')) return trimmed;
  return FALLBACK_LOGO;
}

function safeWhatsappUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const digits = raw.replace(/[^0-9]/g, '');
  if (!digits || digits.length < 7) return null;
  return `https://wa.me/${digits}`;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error?.message || 'Unexpected display error.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#06090C] text-[#F5F8FA] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl border border-[#1C2940] bg-[#0B1220] p-6 space-y-4 text-center">
            <h1 className="text-xl font-semibold">STARNIBO FOOTBALL TV</h1>
            <p className="text-sm text-[#8B9BB4]">
              {this.state.message || 'The interface encountered an unexpected error.'}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-lg bg-[#00C853] text-[#06090C] text-sm font-semibold cursor-pointer"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

interface NavItem {
  id: AppPage;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const BASE_NAV: NavItem[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'live', label: 'Live TV', icon: Tv },
  { id: 'football-centre', label: 'Football Centre', icon: Activity },
  { id: 'fixtures', label: 'Fixtures', icon: Calendar },
  { id: 'standings', label: 'Standings', icon: Table2 },
  { id: 'news', label: 'News', icon: Newspaper },
];

const SECONDARY_NAV: NavItem[] = [
  { id: 'leagues', label: 'All Leagues', icon: Trophy },
  { id: 'matches', label: 'Matches', icon: Calendar },
  { id: 'premium', label: 'Premium', icon: Crown },
  { id: 'account', label: 'My Account', icon: User },
];

function FootballApp() {
  const [page, setPage] = useState<AppPage>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [bootstrap, setBootstrap] = useState<PublicBootstrap | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Strictly in-memory bearer token (never stored in localStorage)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const [selectedPackageId, setSelectedPackageId] = useState<string | null>(null);
  const [watchingMatch, setWatchingMatch] = useState<MatchPublic | null>(null);
  const [watchingChannel, setWatchingChannel] = useState<TvChannelPublic | null>(null);

  const isAdmin = Boolean(user && (user.role === 'admin' || user.role === 'owner'));

  const loadBootstrap = useCallback(async () => {
    setLoadError(null);
    try {
      const res = await fetchBootstrap();
      setBootstrap(res);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load STARNIBO FOOTBALL TV.');
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshMe = useCallback(async (activeToken: string) => {
    try {
      const res = await fetchMe(activeToken);
      setUser(res.user);
      setPayments(res.payments);
      setNotifications(res.notifications);
    } catch {
      setToken(null);
      setUser(null);
      setPayments([]);
      setNotifications([]);
    }
  }, []);

  useEffect(() => {
    void loadBootstrap();
  }, [loadBootstrap]);

  useEffect(() => {
    if (!token) return;
    void refreshMe(token);
  }, [token, refreshMe]);

  const navigate = useCallback((next: AppPage) => {
    setPage(next);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSelectPackage = useCallback(
    (pkgId: string) => {
      setSelectedPackageId(pkgId);
      navigate('premium');
    },
    [navigate]
  );

  const handleAuthenticated = useCallback(
    (newToken: string, authedUser: UserProfile) => {
      setToken(newToken);
      setUser(authedUser);
      void refreshMe(newToken);
      if (authedUser.role === 'owner' || authedUser.role === 'admin') {
        setPage('admin');
        setMobileMenuOpen(false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [refreshMe]
  );

  const handleLogout = useCallback(() => {
    setToken(null);
    setUser(null);
    setPayments([]);
    setNotifications([]);
    if (page === 'admin') {
      setPage('home');
    }
  }, [page]);

  const handleDataChanged = useCallback(() => {
    void loadBootstrap();
    if (token) void refreshMe(token);
  }, [loadBootstrap, refreshMe, token]);

  const navItems: NavItem[] = isAdmin
    ? [...BASE_NAV, { id: 'admin', label: 'Admin Dashboard', icon: ShieldCheck }]
    : BASE_NAV;

  const activePage: AppPage = page === 'admin' && !isAdmin ? 'account' : page;

  if (loading) {
    return (
      <div className="min-h-screen bg-[#06090C] text-[#F5F8FA] flex flex-col items-center justify-center p-6 gap-4">
        <img
          src={FALLBACK_LOGO}
          alt="STARNIBO FOOTBALL TV"
          className="w-16 h-16 rounded-2xl object-cover border border-[#1C2940]"
        />
        <div className="w-7 h-7 rounded-full border-2 border-[#1C2940] border-t-[#00C853] animate-spin" />
        <p className="text-sm text-[#8B9BB4]">Loading STARNIBO FOOTBALL TV...</p>
      </div>
    );
  }

  if (loadError || !bootstrap) {
    return (
      <div className="min-h-screen bg-[#06090C] text-[#F5F8FA] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-[#1C2940] bg-[#0B1220] p-6 space-y-4 text-center">
          <img
            src={FALLBACK_LOGO}
            alt="STARNIBO FOOTBALL TV"
            className="w-14 h-14 rounded-xl object-cover border border-[#1C2940] mx-auto"
          />
          <h1 className="text-xl font-semibold">Connection Unavailable</h1>
          <p className="text-sm text-[#8B9BB4]">
            {loadError || 'Could not reach the broadcast schedule server.'}
          </p>
          <button
            onClick={() => {
              setLoading(true);
              void loadBootstrap();
            }}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#00C853] text-[#06090C] text-sm font-semibold cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            Try Again
          </button>
        </div>
      </div>
    );
  }

  const logoSrc = safeLogoUrl(bootstrap.settings.logoUrl);
  const waHref = safeWhatsappUrl(bootstrap.settings.contactWhatsapp);

  return (
    <div className="min-h-screen bg-[#06090C] text-[#F5F8FA] flex flex-col">
      {/* Top Broadcast Navigation Header */}
      <header className="sticky top-0 z-40 border-b border-[#1C2940] bg-[#06090C]/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Brand */}
          <button
            onClick={() => navigate('home')}
            className="flex items-center gap-2.5 text-left shrink-0 cursor-pointer"
          >
            <img
              src={logoSrc}
              alt={bootstrap.settings.platformName}
              className="w-9 h-9 rounded-lg object-cover border border-[#1C2940] shrink-0"
            />
            <div className="min-w-0 leading-tight">
              <div className="text-sm font-bold tracking-tight text-[#F5F8FA] whitespace-nowrap">
                {bootstrap.settings.platformName}
              </div>
              <div className="text-[10px] font-medium tracking-wider uppercase text-[#00C853] whitespace-nowrap hidden sm:block">
                {bootstrap.settings.tagline}
              </div>
            </div>
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-0.5 xl:gap-1 min-w-0">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              const isAdminNav = item.id === 'admin';
              return (
                <button
                  key={item.id}
                  onClick={() => navigate(item.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 xl:px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isAdminNav
                      ? isActive
                        ? 'bg-[#00C853] text-[#06090C] font-semibold'
                        : 'bg-[#00C853]/15 border border-[#00C853]/40 text-[#00C853] hover:bg-[#00C853]/25 font-semibold'
                      : isActive
                      ? 'bg-[#111B30] text-[#00C853]'
                      : 'text-[#CBD5E1] hover:text-[#F5F8FA] hover:bg-[#0B1220]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => navigate('premium')}
              className={`hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                activePage === 'premium'
                  ? 'border-amber-400 bg-amber-400/20 text-amber-300'
                  : 'border-amber-400/40 bg-amber-400/10 text-amber-400 hover:bg-amber-400/20'
              }`}
            >
              <Crown className="w-3.5 h-3.5" />
              Premium
            </button>
            <PWAInstallButton />
            {isAdmin && (
              <button
                onClick={() => navigate('admin')}
                className="lg:hidden inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#00C853]/15 border border-[#00C853]/40 text-xs font-semibold text-[#00C853] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Admin
              </button>
            )}
            {user ? (
              <button
                onClick={() => navigate('account')}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#1C2940] bg-[#0B1220] text-xs font-medium text-[#F5F8FA] hover:border-[#00C853] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="max-w-[100px] truncate">{user.name}</span>
              </button>
            ) : (
              <button
                onClick={() => navigate('account')}
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#00C853] hover:bg-[#00B248] text-[#06090C] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                Sign In
              </button>
            )}
            <button
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle Menu"
              className="lg:hidden p-2 rounded-lg border border-[#1C2940] bg-[#0B1220] text-[#F5F8FA] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Slide-Down Drawer (Huawei Android & Phones) */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-[#1C2940] bg-[#0B1220] px-4 py-3 space-y-1">
            {(isAdmin
              ? [
                  { id: 'admin' as AppPage, label: 'Admin Dashboard', icon: ShieldCheck },
                  ...BASE_NAV,
                  ...SECONDARY_NAV,
                ]
              : [...BASE_NAV, ...SECONDARY_NAV]
            ).map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              const isAdminNav = item.id === 'admin';
              return (
                <button
                  key={item.id}
                  onClick={() => navigate(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
                    isAdminNav
                      ? isActive
                        ? 'bg-[#00C853] text-[#06090C] font-semibold'
                        : 'bg-[#00C853]/15 border border-[#00C853]/40 text-[#00C853] font-semibold'
                      : isActive
                      ? 'bg-[#111B30] text-[#00C853]'
                      : 'text-[#CBD5E1] hover:bg-[#111B30]/60'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </button>
              );
            })}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {activePage === 'home' && (
          <HomeView
            data={bootstrap}
            onWatch={setWatchingMatch}
            onNavigate={navigate}
            onSelectPackage={handleSelectPackage}
          />
        )}

        {activePage === 'live' && (
          <LiveTvView
            matches={bootstrap.matches}
            tvChannels={bootstrap.tvChannels || []}
            onWatch={setWatchingMatch}
            onWatchChannel={setWatchingChannel}
          />
        )}

        {activePage === 'football-centre' && <FootballCentreView onNavigate={navigate} />}

        {activePage === 'fixtures' && <FixturesView />}

        {activePage === 'standings' && <StandingsView />}

        {activePage === 'news' && <NewsView news={bootstrap.news} onNavigate={navigate} />}

        {activePage === 'leagues' && (
          <LeaguesView
            leagues={bootstrap.leagues}
            matches={bootstrap.matches}
            onWatch={setWatchingMatch}
          />
        )}

        {activePage === 'matches' && (
          <MatchesView matches={bootstrap.matches} onWatch={setWatchingMatch} />
        )}

        {activePage === 'premium' && (
          <PremiumView
            packages={bootstrap.packages}
            settings={bootstrap.settings}
            user={user}
            token={token}
            initialPackageId={selectedPackageId}
            onRequireSignIn={() => navigate('account')}
            onSubmitted={() => {
              if (token) void refreshMe(token);
            }}
          />
        )}

        {activePage === 'account' && (
          <AccountView
            user={user}
            token={token}
            payments={payments}
            notifications={notifications}
            onAuthenticated={handleAuthenticated}
            onLogout={handleLogout}
            onProfileUpdated={setUser}
            onGoPremium={() => navigate('premium')}
            onGoAdmin={() => navigate('admin')}
          />
        )}

        {activePage === 'admin' && isAdmin && token && user && (
          <AdminDashboardView
            token={token}
            currentUser={user}
            onDataChanged={handleDataChanged}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-[#1C2940] bg-[#0B1220] mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <img
                src={logoSrc}
                alt={bootstrap.settings.platformName}
                className="w-9 h-9 rounded-lg object-cover border border-[#1C2940]"
              />
              <div>
                <div className="text-sm font-bold text-[#F5F8FA]">
                  {bootstrap.settings.platformName}
                </div>
                <div className="text-[11px] font-medium uppercase tracking-wider text-[#00C853]">
                  {bootstrap.settings.tagline}
                </div>
              </div>
            </div>
            <p className="text-xs text-[#8B9BB4] leading-relaxed">
              Authorized football streaming and live match hub for Tanzania, Africa, Europe, and worldwide fans.
            </p>
            <div className="inline-flex items-center gap-1.5 text-xs font-mono text-[#CBD5E1]">
              <Globe className="w-3.5 h-3.5 text-[#00C853]" />
              {bootstrap.settings.preferredDomain}
            </div>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F5F8FA]">
              Quick Links
            </h3>
            <div className="grid grid-cols-2 gap-2 text-xs text-[#8B9BB4]">
              {[...BASE_NAV, ...SECONDARY_NAV].map((item) => (
                <button
                  key={item.id}
                  onClick={() => navigate(item.id)}
                  className="text-left hover:text-[#00C853] transition-colors cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F5F8FA]">
              Contact &amp; Support
            </h3>
            <div className="space-y-2 text-xs text-[#8B9BB4]">
              {bootstrap.settings.contactEmail && (
                <a
                  href={`mailto:${bootstrap.settings.contactEmail}`}
                  className="flex items-center gap-2 hover:text-[#F5F8FA] transition-colors"
                >
                  <Mail className="w-3.5 h-3.5 text-[#00C853] shrink-0" />
                  <span className="break-all">{bootstrap.settings.contactEmail}</span>
                </a>
              )}
              {bootstrap.settings.contactPhone && (
                <div className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-[#00C853] shrink-0" />
                  <span className="font-mono">{bootstrap.settings.contactPhone}</span>
                </div>
              )}
              {waHref && (
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 hover:text-[#00C853] transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-[#00C853] shrink-0" />
                  WhatsApp Support ({bootstrap.settings.contactWhatsapp})
                </a>
              )}
            </div>
          </div>
        </div>
        <div className="border-t border-[#1C2940] px-4 sm:px-6 py-4 text-center text-xs text-[#8B9BB4]">
          © {new Date().getFullYear()} {bootstrap.settings.platformName}. All rights reserved. Only legally authorized broadcasts are streamed on this platform.
        </div>
      </footer>

      {/* Authorized Stream Player Modal (Match or Authorized TV Channel) */}
      {(watchingMatch || watchingChannel) && (
        <StreamPlayer
          match={
            watchingMatch || {
              id: watchingChannel!.id,
              matchName: watchingChannel!.name,
              leagueId: 'tv-channel',
              leagueName: `${watchingChannel!.category} TV`,
              region: 'Worldwide',
              homeTeam: watchingChannel!.name,
              homeLogo: watchingChannel!.logoUrl,
              awayTeam: '',
              awayLogo: '',
              kickoffAt: new Date().toISOString(),
              venue: watchingChannel!.broadcasterNote || 'Authorized TV Channel',
              status: 'live',
              homeScore: 0,
              awayScore: 0,
              accessTier: watchingChannel!.accessTier,
              featured: false,
              hasStream: true,
              streamType: watchingChannel!.streamType,
              broadcasterNote: watchingChannel!.broadcasterNote || 'Authorized TV Broadcast',
            }
          }
          tvChannelId={watchingChannel ? watchingChannel.id : null}
          token={token}
          onClose={() => {
            setWatchingMatch(null);
            setWatchingChannel(null);
          }}
          onGoPremium={() => {
            setWatchingMatch(null);
            setWatchingChannel(null);
            navigate('premium');
          }}
          onGoSignIn={() => {
            setWatchingMatch(null);
            setWatchingChannel(null);
            navigate('account');
          }}
        />
      )}

      {/* Global Offline Indicator */}
      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <FootballApp />
    </AppErrorBoundary>
  );
}
