import React from 'react';
import { ArrowRight, Check, Crown, Newspaper, Play, Tv } from 'lucide-react';
import type { AppPage, MatchPublic, PublicBootstrap } from '../types';
import { MatchCard } from './MatchCard';
import { LiveNowScores } from './LiveMatchesTicker';

interface HomeViewProps {
  data: PublicBootstrap;
  onWatch: (match: MatchPublic) => void;
  onNavigate: (page: AppPage) => void;
  onSelectPackage: (pkgId: string) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  data,
  onWatch,
  onNavigate,
  onSelectPackage,
}) => {
  const liveMatches = data.matches.filter((m) => m.status === 'live');
  const featuredMatches = data.matches.filter((m) => m.featured);
  const todayMatches = data.matches.slice(0, 6);
  const tzMatches = data.matches.filter((m) => m.region === 'Tanzania');
  const euMatches = data.matches.filter((m) => m.region === 'Europe');
  const afMatches = data.matches.filter((m) => m.region === 'Africa');
  const premiumMatches = data.matches.filter((m) => m.accessTier === 'premium');

  const leadLive = liveMatches[0] || featuredMatches[0] || data.matches[0];

  return (
    <div className="space-y-10 animate-view-enter">
      {/* Announcement Strip */}
      {data.settings.announcement && (
        <div className="px-4 py-2.5 rounded-lg border border-[#1C2940] bg-[#0B1220] text-xs text-[#CBD5E1] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <span>{data.settings.announcement}</span>
          <span className="font-mono text-[#00C853] shrink-0">{data.settings.preferredDomain}</span>
        </div>
      )}

      {/* Live Scores Now — Tanzania Premier League (auto-refresh every 30s, scores only) */}
      <LiveNowScores onNavigate={onNavigate} />

      {/* Hero Broadcast Showcase */}
      <section className="relative overflow-hidden rounded-2xl border border-[#1C2940] bg-[#0B1220] min-h-[360px] flex items-end">
        <img
          src="/src/assets/images/football_hero_stadium_1797698983833.jpg"
          alt="Night football stadium under floodlights"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#06090C] via-[#06090C]/70 to-[#06090C]/25" />
        <div className="relative z-10 p-6 sm:p-10 w-full flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-mono tracking-[0.16em] text-[#00C853]">
              {data.settings.tagline}
            </p>
            <h1 className="text-3xl sm:text-5xl font-bold text-[#F5F8FA] leading-tight">
              {data.settings.platformName}
            </h1>
            <p className="text-sm sm:text-base text-[#CBD5E1] max-w-xl leading-relaxed">
              Authorized live football across Tanzania&apos;s NBC Premier League, CAF Champions League, UEFA Champions League, Premier League, La Liga, Serie A, and worldwide competitions.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {leadLive && (
              <button
                onClick={() => onWatch(leadLive)}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#00C853] text-[#06090C] font-semibold text-sm hover:bg-[#00a844] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                Watch Live TV
              </button>
            )}
            <button
              onClick={() => onNavigate('football-centre')}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-[#00C853]/50 bg-[#0B1220]/80 text-[#00C853] font-semibold text-sm hover:bg-[#111B30] transition-colors cursor-pointer whitespace-nowrap"
            >
              Football Centre
            </button>
            <button
              onClick={() => onNavigate('premium')}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-white/25 bg-[#0B1220]/80 text-[#F5F8FA] font-semibold text-sm hover:bg-[#111B30] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Crown className="w-4 h-4 text-amber-400" />
              Go Premium
            </button>
          </div>
        </div>
      </section>

      {/* Live Broadcasts */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Tv className="w-5 h-5 text-red-400" />
            <h2 className="text-xl font-semibold text-[#F5F8FA]">Live Broadcasts</h2>
          </div>
          <button
            onClick={() => onNavigate('live')}
            className="text-xs font-medium text-[#00C853] hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            Open Live TV
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
        {liveMatches.length === 0 ? (
          <div className="rounded-xl border border-[#1C2940] bg-[#0B1220] p-6 text-sm text-[#8B9BB4]">
            No live broadcasts right now. Check upcoming fixtures below.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {liveMatches.map((m) => (
              <MatchCard key={m.id} match={m} onWatch={onWatch} />
            ))}
          </div>
        )}
      </section>

      {/* Featured Matches */}
      {featuredMatches.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-[#F5F8FA]">Featured Matches</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {featuredMatches.slice(0, 3).map((m) => (
              <MatchCard key={m.id} match={m} onWatch={onWatch} />
            ))}
          </div>
        </section>
      )}

      {/* Active Sponsored Banner / Ad */}
      {data.ads.length > 0 && (
        <section className="rounded-xl border border-[#1C2940] bg-[#0B1220] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="text-[11px] font-mono text-[#00C853]">FEATURED UPDATE</div>
            <h3 className="text-base font-semibold text-[#F5F8FA] mt-1">{data.ads[0].title}</h3>
            <p className="text-xs text-[#8B9BB4] mt-0.5">{data.ads[0].subtitle}</p>
          </div>
          {data.ads[0].targetUrl && (
            <a
              href={data.ads[0].targetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 rounded-lg bg-[#111B30] border border-[#1C2940] text-sm font-medium text-[#F5F8FA] hover:bg-[#172542] whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              {data.ads[0].ctaLabel}
            </a>
          )}
        </section>
      )}

      {/* Regional Showcases: Tanzania & Europe */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl border border-[#1C2940] bg-[#0B1220] overflow-hidden">
          <div className="relative h-44">
            <img
              src="/src/assets/images/football_tz_banner_1797698984399.jpg"
              alt="East Africa evening football atmosphere"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B1220] via-[#0B1220]/45 to-transparent" />
            <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-2">
              <div>
                <h2 className="text-xl font-semibold text-[#F5F8FA]">Tanzania Football</h2>
                <p className="text-xs text-[#CBD5E1]">NBC Premier League · Championship · First League</p>
              </div>
              <button
                onClick={() => onNavigate('leagues')}
                className="text-xs font-medium text-[#00C853] hover:underline cursor-pointer whitespace-nowrap"
              >
                All Leagues
              </button>
            </div>
          </div>
          <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {tzMatches.slice(0, 2).map((m) => (
              <MatchCard key={m.id} match={m} onWatch={onWatch} />
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[#1C2940] bg-[#0B1220] overflow-hidden">
          <div className="relative h-44">
            <img
              src="/src/assets/images/football_europe_banner_1797698984526.jpg"
              alt="European championship night football stadium"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B1220] via-[#0B1220]/45 to-transparent" />
            <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-2">
              <div>
                <h2 className="text-xl font-semibold text-[#F5F8FA]">European Football</h2>
                <p className="text-xs text-[#CBD5E1]">UCL · Premier League · La Liga · Serie A · Bundesliga</p>
              </div>
              <button
                onClick={() => onNavigate('matches')}
                className="text-xs font-medium text-[#00C853] hover:underline cursor-pointer whitespace-nowrap"
              >
                Full Schedule
              </button>
            </div>
          </div>
          <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {euMatches.slice(0, 2).map((m) => (
              <MatchCard key={m.id} match={m} onWatch={onWatch} />
            ))}
          </div>
        </div>
      </section>

      {/* African Football */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-xl font-semibold text-[#F5F8FA]">African Football</h2>
          <button
            onClick={() => onNavigate('leagues')}
            className="text-xs font-medium text-[#00C853] hover:underline cursor-pointer"
          >
            Browse CAF Competitions
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {afMatches.map((m) => (
            <MatchCard key={m.id} match={m} onWatch={onWatch} />
          ))}
        </div>
      </section>

      {/* Today's & Upcoming Matches */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-xl font-semibold text-[#F5F8FA]">Today&apos;s Matches</h2>
          <button
            onClick={() => onNavigate('matches')}
            className="text-xs font-medium text-[#00C853] hover:underline cursor-pointer"
          >
            View All Matches
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {todayMatches.map((m) => (
            <MatchCard key={m.id} match={m} onWatch={onWatch} />
          ))}
        </div>
      </section>

      {/* Premium Matches */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Crown className="w-5 h-5 text-amber-400" />
            <h2 className="text-xl font-semibold text-[#F5F8FA]">Premium Matches</h2>
          </div>
          <button
            onClick={() => onNavigate('premium')}
            className="text-xs font-medium text-amber-400 hover:underline cursor-pointer"
          >
            Unlock Premium
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {premiumMatches.slice(0, 3).map((m) => (
            <MatchCard key={m.id} match={m} onWatch={onWatch} />
          ))}
        </div>
      </section>

      {/* Latest Football News */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Newspaper className="w-5 h-5 text-[#00C853]" />
            <h2 className="text-xl font-semibold text-[#F5F8FA]">Latest Football News</h2>
          </div>
          <button
            onClick={() => onNavigate('news')}
            className="text-xs font-medium text-[#00C853] hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            All News
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {data.news.map((item) => (
            <article key={item.id} className="rounded-xl border border-[#1C2940] bg-[#0B1220] p-5 space-y-2">
              <div className="text-xs text-[#8B9BB4]">
                <span className="text-[#00C853]">{item.region}</span>
                <span aria-hidden="true"> · </span>
                <span>{new Date(item.publishedAt).toLocaleDateString()}</span>
              </div>
              <h3 className="text-base font-semibold text-[#F5F8FA] leading-snug">{item.title}</h3>
              <p className="text-xs text-[#CBD5E1] leading-relaxed">{item.summary}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Subscription Packages */}
      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-semibold text-[#F5F8FA]">Subscription Packages</h2>
          <p className="text-sm text-[#8B9BB4] mt-1">
            Pay easily in Tanzania using Mixx by Yas, M-Pesa, Airtel Money, or HaloPesa.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {data.packages.map((pkg) => (
            <div
              key={pkg.id}
              className="rounded-2xl border border-[#1C2940] bg-[#0B1220] p-6 flex flex-col justify-between gap-5"
            >
              <div className="space-y-3">
                <div className="text-sm font-semibold text-[#F5F8FA]">{pkg.name}</div>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-3xl font-bold font-mono tabular-nums text-[#00C853]">
                    {pkg.priceTzs.toLocaleString()}
                  </span>
                  <span className="text-xs text-[#8B9BB4]">TZS / {pkg.durationDays} day{pkg.durationDays > 1 ? 's' : ''}</span>
                </div>
                <ul className="space-y-2 pt-2">
                  {pkg.features.map((feat, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs text-[#CBD5E1]">
                      <Check className="w-4 h-4 text-[#00C853] shrink-0" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                onClick={() => onSelectPackage(pkg.id)}
                className="w-full py-2.5 rounded-lg bg-[#00C853] text-[#06090C] text-sm font-semibold hover:bg-[#00a844] transition-colors cursor-pointer"
              >
                Choose {pkg.name}
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
