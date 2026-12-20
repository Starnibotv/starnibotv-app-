import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  BarChart3,
  Calendar,
  RefreshCw,
  Search,
  Shield,
  Trophy,
  Tv,
  Users,
  X,
} from 'lucide-react';
import {
  fetchFootballFixtures,
  fetchFootballLeaders,
  fetchFootballStandings,
  fetchFootballStatus,
  fetchFootballSummary,
  fetchFootballTeams,
} from '../lib/api';
import { formatEatDate, formatEatTime, getTodayEatIsoDate } from '../lib/eatTime';
import type {
  AppPage,
  FootballCompetition,
  FootballFixture,
  FootballLeaderRow,
  FootballMatchSummary,
  FootballStandingGroup,
  FootballTeamInfo,
} from '../types';

export const DEFAULT_COMPETITIONS: FootballCompetition[] = [
  { id: 'tza.1', competitionId: 7304, name: 'Tanzania Premier League', shortName: 'Ligi Kuu Bara', country: 'Tanzania', region: 'Tanzania' },
  { id: 'caf.champions', competitionId: 624, name: 'CAF Champions League', shortName: 'Simba & Yanga', country: 'Africa', region: 'Tanzania' },
  { id: 'caf.confed', competitionId: 627, name: 'CAF Confederation Cup', shortName: 'Azam FC', country: 'Africa', region: 'Africa' },
  { id: 'eng.1', competitionId: 7, name: 'English Premier League', shortName: 'EPL', country: 'England', region: 'Europe' },
  { id: 'esp.1', competitionId: 11, name: 'La Liga', shortName: 'La Liga', country: 'Spain', region: 'Europe' },
  { id: 'uefa.champions', competitionId: 572, name: 'UEFA Champions League', shortName: 'UCL', country: 'Europe', region: 'Europe' },
  { id: 'ger.1', competitionId: 25, name: 'Bundesliga', shortName: 'Bundesliga', country: 'Germany', region: 'Europe' },
  { id: 'ita.1', competitionId: 17, name: 'Serie A', shortName: 'Serie A', country: 'Italy', region: 'Europe' },
];

type CentreTab = 'live' | 'upcoming' | 'completed' | 'standings' | 'players' | 'teams';

function safeImg(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  return raw.startsWith('https://') ? raw : undefined;
}

const CompetitionBar: React.FC<{
  competitions: FootballCompetition[];
  selectedId: string;
  onSelect: (id: string) => void;
}> = ({ competitions, selectedId, onSelect }) => (
  <div className="flex flex-wrap items-center gap-1.5">
    {competitions.map((comp) => {
      const active = selectedId === comp.id;
      return (
        <button
          key={comp.id}
          type="button"
          onClick={() => onSelect(comp.id)}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
            active
              ? 'border-[#00C853] bg-[#00C853]/15 text-[#00C853]'
              : 'border-[#1C2940] bg-[#0B1220] text-[#CBD5E1] hover:border-[#2A3D5E]'
          }`}
        >
          {comp.name}
        </button>
      );
    })}
  </div>
);

const FeedNotice: React.FC<{
  message: string;
  onRetry: () => void;
}> = ({ message, onRetry }) => (
  <div className="rounded-xl border border-[#1C2940] bg-[#0B1220] p-6 sm:p-8 text-center space-y-3">
    <AlertCircle className="w-8 h-8 mx-auto text-amber-400" />
    <h3 className="text-base font-semibold text-[#F5F8FA]">Live Data Unavailable</h3>
    <p className="text-xs sm:text-sm text-[#8B9BB4] max-w-xl mx-auto leading-relaxed">{message}</p>
    <div className="flex flex-wrap justify-center gap-2 pt-1">
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#1C2940] bg-[#111B30] text-xs font-medium text-[#F5F8FA] hover:border-[#00C853] cursor-pointer"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        Retry
      </button>
    </div>
  </div>
);

const FixtureRowCard: React.FC<{
  item: FootballFixture;
  onOpenSummary: (item: FootballFixture) => void;
}> = ({ item, onOpenSummary }) => {
  const isLive = item.statusState === 'in';
  const isDone = item.statusState === 'post';
  const homeLogo = safeImg(item.homeTeam.logo);
  const awayLogo = safeImg(item.awayTeam.logo);
  const hasScore = item.homeTeam.score !== null && item.awayTeam.score !== null;

  return (
    <div className="rounded-xl border border-[#1C2940] bg-[#0B1220] p-4 flex flex-col gap-3 hover:border-[#2A3D5E] transition-colors">
      <div className="flex items-center justify-between gap-2 text-[11px] text-[#8B9BB4]">
        <span className="truncate font-medium text-[#CBD5E1]">
          {item.leagueName}
          {item.round ? ` · ${item.round}` : ''}
        </span>
        {isLive ? (
          <span className="inline-flex items-center gap-1 font-mono font-semibold text-red-400 shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
            {item.clock || item.statusShort || 'LIVE'}
          </span>
        ) : isDone ? (
          <span className="font-mono text-[#8B9BB4] shrink-0">{item.statusShort || 'FT'}</span>
        ) : (
          <span className="font-mono text-[#00C853] shrink-0 tabular-nums">
            {formatEatTime(item.date)}
          </span>
        )}
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <div className="flex items-center gap-2 min-w-0">
          {homeLogo ? (
            <img src={homeLogo} alt="" className="w-6 h-6 object-contain shrink-0" referrerPolicy="no-referrer" />
          ) : (
            <Shield className="w-5 h-5 text-[#8B9BB4] shrink-0" />
          )}
          <span className="text-sm font-semibold text-[#F5F8FA] truncate">{item.homeTeam.name}</span>
        </div>

        <div className="px-3 py-1 rounded-lg bg-[#06090C] border border-[#1C2940] font-mono text-sm font-bold tabular-nums text-[#F5F8FA] shrink-0 min-w-[64px] text-center">
          {hasScore ? `${item.homeTeam.score} - ${item.awayTeam.score}` : 'vs'}
        </div>

        <div className="flex items-center justify-end gap-2 min-w-0">
          <span className="text-sm font-semibold text-[#F5F8FA] truncate text-right">{item.awayTeam.name}</span>
          {awayLogo ? (
            <img src={awayLogo} alt="" className="w-6 h-6 object-contain shrink-0" referrerPolicy="no-referrer" />
          ) : (
            <Shield className="w-5 h-5 text-[#8B9BB4] shrink-0" />
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#1C2940]/70 text-[11px] text-[#8B9BB4]">
        <div className="min-w-0 truncate tabular-nums">
          {formatEatDate(item.date)}
          {item.venue ? ` · ${item.venue}` : ''}
        </div>
        {(isLive || isDone) && (
          <button
            type="button"
            onClick={() => onOpenSummary(item)}
            className="inline-flex items-center gap-1 text-[#00C853] hover:underline font-medium shrink-0 cursor-pointer"
          >
            <BarChart3 className="w-3.5 h-3.5" />
            Match Details
          </button>
        )}
      </div>
    </div>
  );
};

const MatchSummaryModal: React.FC<{
  fixture: FootballFixture;
  onClose: () => void;
}> = ({ fixture, onClose }) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<FootballMatchSummary | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    void fetchFootballSummary(fixture.leagueId, fixture.id)
      .then((res) => {
        if (!active) return;
        if (res.error) setError(res.error);
        setSummary(res.summary || null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fixture.leagueId, fixture.id]);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl border border-[#1C2940] bg-[#0B1220] overflow-hidden shadow-2xl">
        <div className="px-5 py-4 border-b border-[#1C2940] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] text-[#8B9BB4] truncate">
              {fixture.leagueName} · {formatEatDate(fixture.date)}
            </div>
            <h3 className="text-base font-semibold text-[#F5F8FA] truncate">
              {fixture.homeTeam.name}{' '}
              <span className="font-mono text-[#00C853] tabular-nums">
                {fixture.homeTeam.score ?? '-'}-{fixture.awayTeam.score ?? '-'}
              </span>{' '}
              {fixture.awayTeam.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close match details"
            className="p-2 rounded-lg text-[#8B9BB4] hover:text-white hover:bg-[#111B30] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 max-h-[65vh] overflow-y-auto space-y-5">
          {loading ? (
            <div className="py-10 text-center text-xs text-[#8B9BB4] flex flex-col items-center gap-2">
              <RefreshCw className="w-5 h-5 text-[#00C853] animate-spin" />
              Loading live match details...
            </div>
          ) : error ? (
            <p className="text-xs text-amber-400 text-center py-6">{error}</p>
          ) : !summary ? (
            <p className="text-xs text-[#8B9BB4] text-center py-6">
              Match summary details are not available for this event yet.
            </p>
          ) : (
            <>
              {summary.keyEvents.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[#F5F8FA]">Key Match Events</div>
                  <div className="divide-y divide-[#1C2940]/70 rounded-lg border border-[#1C2940] bg-[#06090C] px-3">
                    {summary.keyEvents.map((ev, i) => (
                      <div key={i} className="py-2 text-xs flex items-start gap-2.5">
                        <span className="font-mono text-[#00C853] font-semibold w-9 shrink-0 tabular-nums">
                          {ev.clock || '—'}
                        </span>
                        <span className="text-[#CBD5E1] leading-relaxed">{ev.text}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {summary.statistics.length > 0 ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-[#CBD5E1] pb-2 border-b border-[#1C2940]">
                    <span className="truncate">{summary.homeTeam.name}</span>
                    <span className="text-[#8B9BB4]">STAT</span>
                    <span className="truncate text-right">{summary.awayTeam.name}</span>
                  </div>
                  {summary.statistics.map((r) => (
                    <div key={r.label} className="grid grid-cols-[56px_1fr_56px] items-center gap-2 text-xs py-0.5">
                      <span className="font-mono font-semibold tabular-nums text-[#00C853]">{r.home}</span>
                      <span className="text-center text-[#8B9BB4]">{r.label}</span>
                      <span className="font-mono font-semibold tabular-nums text-[#F5F8FA] text-right">{r.away}</span>
                    </div>
                  ))}
                </div>
              ) : (
                summary.keyEvents.length === 0 && (
                  <p className="text-xs text-[#8B9BB4] text-center py-4">
                    Detailed team statistics are not published for this fixture yet.
                  </p>
                )
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

const StandingsGroupTables: React.FC<{ groups: FootballStandingGroup[]; fallbackTitle?: string }> = ({
  groups,
  fallbackTitle,
}) => (
  <div className="space-y-5">
    {groups.map((grp) => (
      <div key={grp.name} className="rounded-xl border border-[#1C2940] bg-[#0B1220] overflow-x-auto">
        <div className="px-4 py-3 border-b border-[#1C2940] text-sm font-semibold text-[#F5F8FA]">
          {grp.name || fallbackTitle || 'Standings'}
        </div>
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-[#1C2940] text-left text-[#8B9BB4]">
              <th className="py-2.5 px-3 w-10">#</th>
              <th className="py-2.5 px-3">Team</th>
              <th className="py-2.5 px-2 text-center">P</th>
              <th className="py-2.5 px-2 text-center">W</th>
              <th className="py-2.5 px-2 text-center">D</th>
              <th className="py-2.5 px-2 text-center">L</th>
              <th className="py-2.5 px-2 text-center hidden sm:table-cell">GF</th>
              <th className="py-2.5 px-2 text-center hidden sm:table-cell">GA</th>
              <th className="py-2.5 px-2 text-center">GD</th>
              <th className="py-2.5 px-3 text-right">Pts</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1C2940]/70 tabular-nums font-mono">
            {grp.rows.map((row) => {
              const logo = safeImg(row.teamLogo);
              return (
                <tr key={row.teamId} className="hover:bg-[#111B30]/60">
                  <td className="py-2.5 px-3 text-[#8B9BB4]">{row.rank}</td>
                  <td className="py-2.5 px-3 font-sans">
                    <div className="flex items-center gap-2 min-w-0">
                      {logo ? (
                        <img src={logo} alt="" className="w-5 h-5 object-contain shrink-0" referrerPolicy="no-referrer" />
                      ) : (
                        <Shield className="w-4 h-4 text-[#8B9BB4] shrink-0" />
                      )}
                      <span className="font-medium text-[#F5F8FA] truncate">{row.teamName}</span>
                    </div>
                  </td>
                  <td className="py-2.5 px-2 text-center text-[#CBD5E1]">{row.played}</td>
                  <td className="py-2.5 px-2 text-center text-[#CBD5E1]">{row.win}</td>
                  <td className="py-2.5 px-2 text-center text-[#CBD5E1]">{row.draw}</td>
                  <td className="py-2.5 px-2 text-center text-[#CBD5E1]">{row.lose}</td>
                  <td className="py-2.5 px-2 text-center text-[#8B9BB4] hidden sm:table-cell">{row.goalsFor}</td>
                  <td className="py-2.5 px-2 text-center text-[#8B9BB4] hidden sm:table-cell">{row.goalsAgainst}</td>
                  <td className="py-2.5 px-2 text-center text-[#CBD5E1]">
                    {row.goalsDiff > 0 ? `+${row.goalsDiff}` : row.goalsDiff}
                  </td>
                  <td className="py-2.5 px-3 text-right font-bold text-[#00C853]">{row.points}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    ))}
  </div>
);

const LeadersPanel: React.FC<{
  title: string;
  metric: 'goals' | 'assists';
  list: FootballLeaderRow[];
}> = ({ title, metric, list }) => (
  <div className="rounded-xl border border-[#1C2940] bg-[#0B1220] overflow-x-auto">
    <div className="px-4 py-3 border-b border-[#1C2940] text-sm font-semibold text-[#F5F8FA]">
      {title}
    </div>
    {list.length === 0 ? (
      <div className="p-6 text-xs text-[#8B9BB4] text-center">No player statistics published for this league yet.</div>
    ) : (
      <table className="w-full text-xs">
        <thead>
          <tr className="border-b border-[#1C2940] text-left text-[#8B9BB4]">
            <th className="py-2 px-3 w-8">#</th>
            <th className="py-2 px-3">Player</th>
            <th className="py-2 px-3 hidden sm:table-cell">Team</th>
            <th className="py-2 px-2 text-center">Apps</th>
            <th className="py-2 px-3 text-right">{metric === 'goals' ? 'Goals' : 'Assists'}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#1C2940]/70">
          {list.map((entry, idx) => {
            const logo = safeImg(entry.teamLogo);
            return (
              <tr key={entry.playerId}>
                <td className="py-2.5 px-3 font-mono text-[#8B9BB4] tabular-nums">{idx + 1}</td>
                <td className="py-2.5 px-3">
                  <div className="flex items-center gap-2 min-w-0">
                    {logo ? (
                      <img src={logo} alt="" className="w-5 h-5 object-contain shrink-0" referrerPolicy="no-referrer" />
                    ) : (
                      <Users className="w-4 h-4 text-[#8B9BB4] shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="font-medium text-[#F5F8FA] truncate">{entry.name}</div>
                      <div className="text-[11px] text-[#8B9BB4] sm:hidden truncate">{entry.teamName}</div>
                    </div>
                  </div>
                </td>
                <td className="py-2.5 px-3 text-[#CBD5E1] hidden sm:table-cell truncate">{entry.teamName}</td>
                <td className="py-2.5 px-2 text-center font-mono tabular-nums text-[#8B9BB4]">
                  {entry.appearances ?? '—'}
                </td>
                <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums text-[#00C853]">
                  {entry.value}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    )}
  </div>
);

export const FootballCentreView: React.FC<{
  initialTab?: CentreTab;
  onNavigate?: (page: AppPage) => void;
}> = ({ initialTab = 'standings', onNavigate }) => {
  const [competitions, setCompetitions] = useState<FootballCompetition[]>(DEFAULT_COMPETITIONS);
  const [leagueId, setLeagueId] = useState<string>('tza.1');
  const [tab, setTab] = useState<CentreTab>(initialTab);
  const [seasonLabel, setSeasonLabel] = useState<string>('2026-27');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState('');

  const [fixtures, setFixtures] = useState<FootballFixture[]>([]);
  const [groups, setGroups] = useState<FootballStandingGroup[]>([]);
  const [scorers, setScorers] = useState<FootballLeaderRow[]>([]);
  const [assists, setAssists] = useState<FootballLeaderRow[]>([]);
  const [teams, setTeams] = useState<FootballTeamInfo[]>([]);
  const [summaryFixture, setSummaryFixture] = useState<FootballFixture | null>(null);

  useEffect(() => {
    void fetchFootballStatus()
      .then((s) => {
        if (s.competitions?.length) setCompetitions(s.competitions);
        if (s.seasonLabel) setSeasonLabel(s.seasonLabel);
      })
      .catch(() => undefined);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (tab === 'live' || tab === 'upcoming' || tab === 'completed') {
        const res = await fetchFootballFixtures({
          status: tab,
          leagueId: tab === 'live' ? undefined : leagueId,
        });
        if (res.seasonLabel) setSeasonLabel(res.seasonLabel);
        if (res.error) setError(res.error);
        setFixtures(res.fixtures || []);
      } else if (tab === 'standings') {
        const res = await fetchFootballStandings(leagueId);
        if (res.seasonLabel) setSeasonLabel(res.seasonLabel);
        if (res.error) setError(res.error);
        setGroups(res.groups || []);
      } else if (tab === 'players') {
        const res = await fetchFootballLeaders(leagueId);
        if (res.error) setError(res.error);
        setScorers(res.scorers || []);
        setAssists(res.assists || []);
      } else if (tab === 'teams') {
        const res = await fetchFootballTeams(leagueId);
        if (res.error) setError(res.error);
        setTeams(res.teams || []);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach live football data feed.');
    } finally {
      setLoading(false);
    }
  }, [tab, leagueId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const activeComp = competitions.find((c) => c.id === leagueId) || competitions[0];

  const filteredFixtures = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return fixtures;
    return fixtures.filter((f) =>
      `${f.homeTeam.name} ${f.awayTeam.name} ${f.leagueName}`.toLowerCase().includes(q)
    );
  }, [fixtures, searchQuery]);

  const filteredTeams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return teams;
    return teams.filter((t) => `${t.name} ${t.abbreviation}`.toLowerCase().includes(q));
  }, [teams, searchQuery]);

  return (
    <div className="space-y-6 animate-view-enter">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="w-5 h-5 text-[#00C853]" />
            <h1 className="text-2xl font-semibold text-[#F5F8FA]">Football Centre</h1>
          </div>
          <p className="text-sm text-[#8B9BB4] mt-1">
            Live {seasonLabel} standings, fixtures, results &amp; match details (EAT · No API key needed).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#1C2940] bg-[#0B1220] text-[#CBD5E1] hover:border-[#00C853] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#00C853]' : ''}`} />
            Refresh
          </button>
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('live')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00C853]/15 border border-[#00C853]/40 text-[#00C853] font-semibold cursor-pointer"
            >
              <Tv className="w-3.5 h-3.5" />
              Live TV
            </button>
          )}
        </div>
      </div>

      {/* Section Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#0B1220] border border-[#1C2940] w-fit max-w-full">
        {([
          ['live', 'Live Scores'],
          ['upcoming', 'Upcoming'],
          ['completed', 'Results'],
          ['standings', 'League Table'],
          ['players', 'Goals & Assists'],
          ['teams', 'Teams'],
        ] as Array<[CentreTab, string]>).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${
              tab === id ? 'bg-[#111B30] text-[#00C853]' : 'text-[#8B9BB4] hover:text-[#F5F8FA]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Competition Filter */}
      {tab !== 'live' && (
        <CompetitionBar
          competitions={competitions}
          selectedId={leagueId}
          onSelect={setLeagueId}
        />
      )}

      {/* Search */}
      {(tab === 'live' || tab === 'upcoming' || tab === 'completed' || tab === 'teams') && (
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-[#8B9BB4] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={tab === 'teams' ? 'Search team...' : 'Search team or competition...'}
            className="w-full pl-10 pr-4 py-2 text-sm rounded-lg border border-[#1C2940] bg-[#0B1220] text-[#F5F8FA] focus:outline-none focus:border-[#00C853]"
          />
        </div>
      )}

      {/* Content */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-28 rounded-xl border border-[#1C2940] bg-[#0B1220] animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <FeedNotice message={error} onRetry={() => void loadData()} />
      ) : tab === 'live' || tab === 'upcoming' || tab === 'completed' ? (
        filteredFixtures.length === 0 ? (
          <div className="rounded-xl border border-[#1C2940] bg-[#0B1220] p-8 text-center text-sm text-[#8B9BB4]">
            {tab === 'live'
              ? 'No matches are currently live right now across tracked leagues.'
              : `No ${tab} fixtures found for ${activeComp.name}.`}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredFixtures.map((f) => (
              <FixtureRowCard key={f.id} item={f} onOpenSummary={setSummaryFixture} />
            ))}
          </div>
        )
      ) : tab === 'standings' ? (
        groups.length === 0 ? (
          <div className="rounded-xl border border-[#1C2940] bg-[#0B1220] p-8 text-center text-sm text-[#8B9BB4]">
            No standings table available for {activeComp.name} right now.
          </div>
        ) : (
          <StandingsGroupTables groups={groups} fallbackTitle={activeComp.name} />
        )
      ) : tab === 'players' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <LeadersPanel title={`${activeComp.name} — Top Scorers`} metric="goals" list={scorers} />
          <LeadersPanel title={`${activeComp.name} — Top Assists`} metric="assists" list={assists} />
        </div>
      ) : filteredTeams.length === 0 ? (
        <div className="rounded-xl border border-[#1C2940] bg-[#0B1220] p-8 text-center text-sm text-[#8B9BB4]">
          No teams returned for {activeComp.name}.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
          {filteredTeams.map((t) => {
            const logo = safeImg(t.logo);
            return (
              <div
                key={t.id}
                className="rounded-xl border border-[#1C2940] bg-[#0B1220] p-4 flex items-center gap-3.5"
              >
                {logo ? (
                  <img src={logo} alt={t.name} className="w-10 h-10 object-contain shrink-0" referrerPolicy="no-referrer" />
                ) : (
                  <Shield className="w-9 h-9 text-[#8B9BB4] shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#F5F8FA] truncate">{t.name}</div>
                  <div className="text-[11px] font-mono text-[#8B9BB4]">
                    {t.abbreviation || activeComp.shortName}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {summaryFixture && (
        <MatchSummaryModal fixture={summaryFixture} onClose={() => setSummaryFixture(null)} />
      )}
    </div>
  );
};

export const FixturesView: React.FC = () => {
  const [competitions, setCompetitions] = useState<FootballCompetition[]>(DEFAULT_COMPETITIONS);
  const [leagueId, setLeagueId] = useState<string>('tza.1');
  const [mode, setMode] = useState<'upcoming' | 'completed' | 'date'>('upcoming');
  const [date, setDate] = useState<string>(getTodayEatIsoDate());
  const [query, setQuery] = useState('');
  const [fixtures, setFixtures] = useState<FootballFixture[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [summaryFixture, setSummaryFixture] = useState<FootballFixture | null>(null);

  useEffect(() => {
    void fetchFootballStatus()
      .then((s) => {
        if (s.competitions?.length) setCompetitions(s.competitions);
      })
      .catch(() => undefined);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchFootballFixtures({
        status: mode === 'date' ? 'all' : mode,
        leagueId,
        date: mode === 'date' ? date : undefined,
      });
      if (res.error) setError(res.error);
      setFixtures(res.fixtures || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load fixtures.');
    } finally {
      setLoading(false);
    }
  }, [mode, leagueId, date]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return fixtures;
    return fixtures.filter((f) =>
      `${f.homeTeam.name} ${f.awayTeam.name} ${f.leagueName}`.toLowerCase().includes(q)
    );
  }, [fixtures, query]);

  return (
    <div className="space-y-6 animate-view-enter">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-[#00C853]" />
            <h1 className="text-2xl font-semibold text-[#F5F8FA]">Fixtures &amp; Results</h1>
          </div>
          <p className="text-sm text-[#8B9BB4] mt-1">
            Live 2026-27 schedules and results in Tanzania Time (EAT · No API key needed).
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0B1220] border border-[#1C2940] self-start">
          {([
            ['upcoming', 'Upcoming'],
            ['date', 'By Date'],
            ['completed', 'Results'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setMode(id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${
                mode === id ? 'bg-[#111B30] text-[#00C853]' : 'text-[#8B9BB4] hover:text-[#F5F8FA]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <CompetitionBar competitions={competitions} selectedId={leagueId} onSelect={setLeagueId} />

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-[#8B9BB4] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search club or league..."
            className="w-full pl-10 pr-4 py-2 text-sm rounded-lg border border-[#1C2940] bg-[#0B1220] text-[#F5F8FA] focus:outline-none focus:border-[#00C853]"
          />
        </div>
        {mode === 'date' && (
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-[#1C2940] bg-[#0B1220] text-[#F5F8FA] font-mono"
          />
        )}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-28 rounded-xl border border-[#1C2940] bg-[#0B1220] animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <FeedNotice message={error} onRetry={() => void load()} />
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-[#1C2940] bg-[#0B1220] p-8 text-center text-sm text-[#8B9BB4]">
          No fixtures matched your selected date and league filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((f) => (
            <FixtureRowCard key={f.id} item={f} onOpenSummary={setSummaryFixture} />
          ))}
        </div>
      )}

      {summaryFixture && (
        <MatchSummaryModal fixture={summaryFixture} onClose={() => setSummaryFixture(null)} />
      )}
    </div>
  );
};

export const StandingsView: React.FC = () => {
  const [competitions, setCompetitions] = useState<FootballCompetition[]>(DEFAULT_COMPETITIONS);
  const [leagueId, setLeagueId] = useState<string>('tza.1');
  const [groups, setGroups] = useState<FootballStandingGroup[]>([]);
  const [seasonLabel, setSeasonLabel] = useState<string>('2026-27');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void fetchFootballStatus()
      .then((s) => {
        if (s.competitions?.length) setCompetitions(s.competitions);
        if (s.seasonLabel) setSeasonLabel(s.seasonLabel);
      })
      .catch(() => undefined);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchFootballStandings(leagueId);
      if (res.seasonLabel) setSeasonLabel(res.seasonLabel);
      if (res.error) setError(res.error);
      setGroups(res.groups || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load standings.');
    } finally {
      setLoading(false);
    }
  }, [leagueId]);

  useEffect(() => {
    void load();
  }, [load]);

  const activeComp = competitions.find((c) => c.id === leagueId) || competitions[0];

  return (
    <div className="space-y-6 animate-view-enter">
      <div>
        <div className="flex items-center gap-2">
          <Trophy className="w-5 h-5 text-[#00C853]" />
          <h1 className="text-2xl font-semibold text-[#F5F8FA]">League Standings</h1>
        </div>
        <p className="text-sm text-[#8B9BB4] mt-1">
          Current {seasonLabel} tables fetched live (zero API key required).
        </p>
      </div>

      <CompetitionBar competitions={competitions} selectedId={leagueId} onSelect={setLeagueId} />

      {loading ? (
        <div className="h-64 rounded-xl border border-[#1C2940] bg-[#0B1220] animate-pulse" />
      ) : error ? (
        <FeedNotice message={error} onRetry={() => void load()} />
      ) : groups.length === 0 ? (
        <div className="rounded-xl border border-[#1C2940] bg-[#0B1220] p-8 text-center text-sm text-[#8B9BB4]">
          No standings rows returned for {activeComp.name}.
        </div>
      ) : (
        <StandingsGroupTables groups={groups} fallbackTitle={activeComp.name} />
      )}
    </div>
  );
};
