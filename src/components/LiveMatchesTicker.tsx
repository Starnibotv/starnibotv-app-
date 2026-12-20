import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, RefreshCw, Shield } from 'lucide-react';
import { fetchFootballFixtures } from '../lib/api';
import type { AppPage, FootballFixture } from '../types';

const REFRESH_INTERVAL_MS = 30_000;

function safeLogo(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  return raw.startsWith('https://') ? raw : undefined;
}

function formatLiveStatus(match: FootballFixture): string {
  const raw = `${match.statusDetail || ''} ${match.statusShort || ''}`.trim();
  if (/half[\s-]*time|\bht\b/i.test(raw)) return 'Half-Time';
  if (/1st\s*half|first\s*half/i.test(raw)) return '1st Half';
  if (/2nd\s*half|second\s*half/i.test(raw)) return '2nd Half';
  if (/extra\s*time|\bet\b/i.test(raw)) return 'Extra Time';
  if (/penalt/i.test(raw)) return 'Penalties';
  return match.statusDetail || 'Live';
}

function formatMinute(match: FootballFixture): string {
  const clock = (match.clock || '').trim();
  if (clock) return clock;
  const status = formatLiveStatus(match);
  if (status === 'Half-Time') return 'HT';
  return 'LIVE';
}

interface LiveNowScoresProps {
  onNavigate: (page: AppPage) => void;
}

/**
 * Live scores-only Tanzania Premier League (tza.1) section.
 * Auto-refreshes every 30 seconds via the server-side free live football proxy.
 * Does not include any video streaming controls.
 */
export const LiveNowScores: React.FC<LiveNowScoresProps> = ({ onNavigate }) => {
  const [matches, setMatches] = useState<FootballFixture[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const inFlightRef = useRef<boolean>(false);

  const loadLive = useCallback(async (isInitial = false) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    if (isInitial) setLoading(true);
    else setRefreshing(true);

    try {
      const res = await fetchFootballFixtures({ status: 'live', leagueId: 'tza.1' });
      const liveOnly = (res.fixtures || []).filter(
        (f) => f.leagueId === 'tza.1' && f.statusState === 'in'
      );
      setMatches(liveOnly);
      setError(res.error || null);
      setLastUpdated(
        new Date().toLocaleTimeString('en-GB', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          timeZone: 'Africa/Dar_es_Salaam',
        })
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to refresh live scores.');
    } finally {
      inFlightRef.current = false;
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadLive(true);

    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadLive(false);
      }
    }, REFRESH_INTERVAL_MS);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void loadLive(false);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [loadLive]);

  return (
    <section
      aria-label="Live Tanzania Premier League Scores"
      className="rounded-2xl border border-[#1C2940] bg-[#0B1220] p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="relative flex h-3 w-3 shrink-0" aria-hidden="true">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-500 opacity-75" />
            <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500" />
          </span>
          <h2 className="text-base sm:text-lg font-bold tracking-wide text-[#F5F8FA]">
            LIVE NOW
          </h2>
          <span className="text-[11px] font-mono text-[#8B9BB4] truncate">
            Tanzania Premier League · Live Scores
          </span>
        </div>

        <div className="flex items-center gap-3 text-[11px] font-mono text-[#8B9BB4]">
          {lastUpdated && (
            <span className="hidden sm:inline tabular-nums">
              {lastUpdated} EAT · Auto 30s
            </span>
          )}
          <button
            type="button"
            onClick={() => void loadLive(false)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#1C2940] bg-[#06090C] text-[#CBD5E1] hover:border-[#00C853] hover:text-[#00C853] transition-colors cursor-pointer disabled:opacity-60"
            aria-label="Refresh live scores"
          >
            <RefreshCw className={`w-3 h-3 ${refreshing ? 'animate-spin text-[#00C853]' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="h-24 rounded-xl border border-[#1C2940] bg-[#06090C] animate-pulse"
            />
          ))}
        </div>
      ) : matches.length === 0 ? (
        <div className="rounded-xl border border-[#1C2940]/80 bg-[#06090C] px-4 py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-sm font-medium text-[#F5F8FA]">
              Hakuna mechi inayoendelea sasa - Angalia mechi zijazo
            </p>
            {error && (
              <p className="text-xs text-amber-400">{error}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onNavigate('fixtures')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#00C853]/40 bg-[#00C853]/10 text-[#00C853] text-xs font-semibold hover:bg-[#00C853]/20 transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <span>Mechi Zijazo</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {matches.map((match) => {
            const homeLogo = safeLogo(match.homeTeam.logo);
            const awayLogo = safeLogo(match.awayTeam.logo);
            const minuteLabel = formatMinute(match);
            const phaseLabel = formatLiveStatus(match);
            const homeScore = match.homeTeam.score ?? 0;
            const awayScore = match.awayTeam.score ?? 0;

            return (
              <div
                key={match.id}
                className="rounded-xl border border-red-500/40 bg-[#06090C] p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 font-mono font-bold text-red-400 animate-pulse">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-500" aria-hidden="true" />
                    <span>LIVE</span>
                  </span>
                  <div className="flex items-center gap-2 font-mono">
                    <span className="text-[#CBD5E1]">{phaseLabel}</span>
                    <span className="text-[#00C853] font-bold tabular-nums">{minuteLabel}</span>
                  </div>
                </div>

                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2.5">
                  <div className="flex items-center gap-2 min-w-0">
                    {homeLogo ? (
                      <img
                        src={homeLogo}
                        alt=""
                        className="w-6 h-6 object-contain shrink-0"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <Shield className="w-5 h-5 text-[#8B9BB4] shrink-0" />
                    )}
                    <span className="text-sm font-semibold text-[#F5F8FA] truncate">
                      {match.homeTeam.name}
                    </span>
                  </div>

                  <div className="px-2.5 py-1 rounded-lg bg-[#0B1220] border border-[#1C2940] font-mono text-sm font-bold tabular-nums text-[#F5F8FA] min-w-[58px] text-center shrink-0">
                    {homeScore} - {awayScore}
                  </div>

                  <div className="flex items-center justify-end gap-2 min-w-0">
                    <span className="text-sm font-semibold text-[#F5F8FA] truncate text-right">
                      {match.awayTeam.name}
                    </span>
                    {awayLogo ? (
                      <img
                        src={awayLogo}
                        alt=""
                        className="w-6 h-6 object-contain shrink-0"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <Shield className="w-5 h-5 text-[#8B9BB4] shrink-0" />
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
