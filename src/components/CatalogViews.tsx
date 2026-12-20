import React, { useMemo, useState } from 'react';
import { Lock, Play, Radio, Search, ShieldCheck, Trophy, Tv } from 'lucide-react';
import type { League, LeagueRegion, MatchPublic, TvChannelPublic } from '../types';
import { MatchCard } from './MatchCard';

function safeChannelLogo(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  return trimmed.startsWith('https://') || trimmed.startsWith('http://') ? trimmed : undefined;
}

export const LiveTvView: React.FC<{
  matches: MatchPublic[];
  tvChannels?: TvChannelPublic[];
  onWatch: (m: MatchPublic) => void;
  onWatchChannel?: (ch: TvChannelPublic) => void;
}> = ({ matches, tvChannels = [], onWatch, onWatchChannel }) => {
  const [tier, setTier] = useState<'all' | 'free' | 'premium'>('all');
  const liveMatches = matches.filter(
    (m) => m.status === 'live' && (tier === 'all' ? true : m.accessTier === tier)
  );
  const upcoming = matches.filter(
    (m) => m.status === 'upcoming' && (tier === 'all' ? true : m.accessTier === tier)
  );
  const visibleChannels = tvChannels.filter(
    (c) => c.active && (tier === 'all' ? true : c.accessTier === tier)
  );

  return (
    <div className="space-y-8 animate-view-enter">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Tv className="w-5 h-5 text-red-400" />
            <h1 className="text-2xl font-semibold text-[#F5F8FA]">Live TV</h1>
          </div>
          <p className="text-sm text-[#8B9BB4] mt-1">
            Legally authorized broadcasts and official broadcaster channels only. Adaptive quality &amp; Data-Saver supported.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0B1220] border border-[#1C2940] self-start">
          {(['all', 'free', 'premium'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTier(t)}
              className={`px-3.5 py-1.5 rounded-md text-xs font-medium capitalize cursor-pointer whitespace-nowrap ${
                tier === t ? 'bg-[#111B30] text-[#00C853]' : 'text-[#8B9BB4] hover:text-[#F5F8FA]'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Authorized TV Channels */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Radio className="w-4 h-4 text-[#00C853]" />
            <h2 className="text-lg font-semibold text-[#F5F8FA]">
              Authorized TV Channels ({visibleChannels.length})
            </h2>
          </div>
          <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium text-[#8B9BB4]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#00C853]" />
            Licensed Sources Only
          </span>
        </div>

        {visibleChannels.length === 0 ? (
          <div className="rounded-xl border border-[#1C2940] bg-[#0B1220] p-6 sm:p-8 text-center space-y-1.5">
            <p className="text-sm font-medium text-[#F5F8FA]">
              No authorized live TV channels are currently broadcasting.
            </p>
            <p className="text-xs text-[#8B9BB4] max-w-xl mx-auto">
              This space is reserved for licensed football broadcasters added by the platform administrator (HLS, DASH, or official embeds). Unofficial or pirated feeds are never listed.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {visibleChannels.map((ch) => {
              const logo = safeChannelLogo(ch.logoUrl);
              return (
                <div
                  key={ch.id}
                  className="rounded-xl border border-[#1C2940] bg-[#0B1220] p-4 flex flex-col justify-between gap-4 hover:border-[#2A3D5E] transition-colors"
                >
                  <div className="flex items-start gap-3">
                    {logo ? (
                      <img
                        src={logo}
                        alt={ch.name}
                        referrerPolicy="no-referrer"
                        className="w-11 h-11 rounded-lg object-cover border border-[#1C2940] shrink-0 bg-[#06090C]"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-lg bg-[#111B30] border border-[#1C2940] flex items-center justify-center shrink-0">
                        <Tv className="w-5 h-5 text-[#00C853]" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-[11px] font-mono">
                        <span className="text-[#8B9BB4] uppercase">{ch.category}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            ch.accessTier === 'premium'
                              ? 'text-amber-400 font-semibold'
                              : 'text-[#00C853] font-semibold'
                          }
                        >
                          {ch.accessTier.toUpperCase()}
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold text-[#F5F8FA] truncate mt-0.5">{ch.name}</h3>
                      <p className="text-xs text-[#8B9BB4] truncate mt-0.5">
                        {ch.broadcasterNote || 'Authorized TV Broadcast'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onWatchChannel?.(ch)}
                    className={`w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                      ch.accessTier === 'premium'
                        ? 'bg-amber-400 text-[#06090C] hover:bg-amber-300'
                        : 'bg-[#00C853] text-[#06090C] hover:bg-[#00a844]'
                    }`}
                  >
                    {ch.accessTier === 'premium' ? (
                      <Lock className="w-3.5 h-3.5" />
                    ) : (
                      <Play className="w-3.5 h-3.5 fill-current" />
                    )}
                    Watch Channel ({ch.streamType.toUpperCase()})
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-[#F5F8FA]">Broadcasting Now ({liveMatches.length})</h2>
        {liveMatches.length === 0 ? (
          <div className="rounded-xl border border-[#1C2940] bg-[#0B1220] p-8 text-center text-sm text-[#8B9BB4]">
            No authorized live match broadcasts are active right now. Browse upcoming matches below or check Football Centre for real-time scores.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {liveMatches.map((m) => (
              <MatchCard key={m.id} match={m} onWatch={onWatch} />
            ))}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-[#F5F8FA]">Coming Up Next</h2>
        {upcoming.length === 0 ? (
          <div className="rounded-xl border border-[#1C2940] bg-[#0B1220] p-6 text-sm text-[#8B9BB4]">
            No upcoming broadcast slots match this filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {upcoming.slice(0, 6).map((m) => (
              <MatchCard key={m.id} match={m} onWatch={onWatch} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export const LeaguesView: React.FC<{
  leagues: League[];
  matches: MatchPublic[];
  onWatch: (m: MatchPublic) => void;
}> = ({ leagues, matches, onWatch }) => {
  const [regionFilter, setRegionFilter] = useState<'All' | LeagueRegion>('All');
  const [selectedLeagueId, setSelectedLeagueId] = useState<string | null>(null);

  const regions: Array<'All' | LeagueRegion> = ['All', 'Tanzania', 'Europe', 'Africa', 'Worldwide'];

  const visibleLeagues = useMemo(
    () => leagues.filter((l) => (regionFilter === 'All' ? true : l.region === regionFilter)),
    [leagues, regionFilter]
  );

  const leagueMatches = useMemo(() => {
    if (!selectedLeagueId) return [];
    return matches.filter((m) => m.leagueId === selectedLeagueId);
  }, [matches, selectedLeagueId]);

  const selectedLeague = leagues.find((l) => l.id === selectedLeagueId);

  return (
    <div className="space-y-8 animate-view-enter">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#F5F8FA]">All Leagues &amp; Competitions</h1>
          <p className="text-sm text-[#8B9BB4] mt-1">
            Tanzania, Africa, Europe, and worldwide competitions managed from the Admin Dashboard.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#0B1220] border border-[#1C2940] self-start">
          {regions.map((r) => (
            <button
              key={r}
              onClick={() => {
                setRegionFilter(r);
                setSelectedLeagueId(null);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${
                regionFilter === r ? 'bg-[#111B30] text-[#00C853]' : 'text-[#8B9BB4] hover:text-[#F5F8FA]'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
        {visibleLeagues.map((league) => {
          const count = matches.filter((m) => m.leagueId === league.id).length;
          const active = selectedLeagueId === league.id;
          return (
            <button
              key={league.id}
              onClick={() => setSelectedLeagueId(active ? null : league.id)}
              className={`text-left p-4 rounded-xl border transition-colors cursor-pointer flex items-center gap-3.5 ${
                active
                  ? 'border-[#00C853] bg-[#00C853]/10'
                  : 'border-[#1C2940] bg-[#0B1220] hover:border-[#2A3D5E]'
              }`}
            >
              {league.logoUrl ? (
                <img
                  src={league.logoUrl}
                  alt={league.name}
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-lg object-cover border border-[#1C2940] shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-lg bg-[#111B30] border border-[#1C2940] flex items-center justify-center shrink-0">
                  <Trophy className="w-5 h-5 text-[#00C853]" />
                </div>
              )}
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#F5F8FA] truncate">{league.name}</div>
                <div className="text-xs text-[#8B9BB4] tabular-nums">
                  {league.region} · {count} match{count === 1 ? '' : 'es'}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {selectedLeague && (
        <section className="space-y-4 pt-2">
          <h2 className="text-lg font-semibold text-[#F5F8FA]">{selectedLeague.name} Fixtures</h2>
          {leagueMatches.length === 0 ? (
            <div className="rounded-xl border border-[#1C2940] bg-[#0B1220] p-6 text-sm text-[#8B9BB4]">
              No matches scheduled for this competition yet. Administrators can add fixtures in the Admin Dashboard.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {leagueMatches.map((m) => (
                <MatchCard key={m.id} match={m} onWatch={onWatch} />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};

export const MatchesView: React.FC<{
  matches: MatchPublic[];
  onWatch: (m: MatchPublic) => void;
}> = ({ matches, onWatch }) => {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<'all' | 'live' | 'upcoming' | 'ended'>('all');
  const [tier, setTier] = useState<'all' | 'free' | 'premium'>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return matches.filter((m) => {
      if (status !== 'all' && m.status !== status) return false;
      if (tier !== 'all' && m.accessTier !== tier) return false;
      if (q && !`${m.homeTeam} ${m.awayTeam} ${m.leagueName} ${m.region}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [matches, query, status, tier]);

  return (
    <div className="space-y-6 animate-view-enter">
      <div>
        <h1 className="text-2xl font-semibold text-[#F5F8FA]">Matches &amp; Schedule</h1>
        <p className="text-sm text-[#8B9BB4] mt-1">
          Search fixtures, filter by FREE or PREMIUM access, and launch authorized broadcasts.
        </p>
      </div>

      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-[#8B9BB4] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search team, league, or region..."
            className="w-full pl-10 pr-4 py-2.5 text-sm rounded-lg border border-[#1C2940] bg-[#0B1220] text-[#F5F8FA] focus:outline-none focus:border-[#00C853]"
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as typeof status)}
          className="px-3.5 py-2.5 text-sm rounded-lg border border-[#1C2940] bg-[#0B1220] text-[#F5F8FA]"
        >
          <option value="all">All Statuses</option>
          <option value="live">Live Now</option>
          <option value="upcoming">Upcoming</option>
          <option value="ended">Ended</option>
        </select>
        <select
          value={tier}
          onChange={(e) => setTier(e.target.value as typeof tier)}
          className="px-3.5 py-2.5 text-sm rounded-lg border border-[#1C2940] bg-[#0B1220] text-[#F5F8FA]"
        >
          <option value="all">Free &amp; Premium</option>
          <option value="free">Free Only</option>
          <option value="premium">Premium Only</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-[#1C2940] bg-[#0B1220] p-8 text-center text-sm text-[#8B9BB4]">
          No matches found for your current search and filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((m) => (
            <MatchCard key={m.id} match={m} onWatch={onWatch} />
          ))}
        </div>
      )}
    </div>
  );
};
