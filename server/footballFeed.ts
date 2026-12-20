// Zero-key, server-side live football data proxy backed by 365Scores public API
// (webws.365scores.com). Proxied exclusively through Express so there are zero CORS
// errors and no API keys required. Includes Tanzania Premier League (Ligi Kuu Bara)
// 2026-27 plus CAF Champions League, CAF Confederation Cup, EPL, La Liga, UCL,
// Bundesliga, and Serie A.
//
// Note on Sofascore: Direct server requests to www.sofascore.com and api.sofascore.com
// return HTTP 403 Forbidden from cloud IPs even with browser User-Agent/Referer headers,
// and corsproxy.io now requires a paid API key (HTTP 401).

export const EAT_TIMEZONE = 'Africa/Dar_es_Salaam';
export const ACTIVE_SEASON_LABEL = '2026-27';

export interface FootballCompetition {
  id: string;
  competitionId: number;
  name: string;
  shortName: string;
  country: string;
  region: 'Tanzania' | 'Africa' | 'Europe';
}

export const FOOTBALL_COMPETITIONS: FootballCompetition[] = [
  { id: 'tza.1', competitionId: 7304, name: 'Tanzania Premier League', shortName: 'Ligi Kuu Bara', country: 'Tanzania', region: 'Tanzania' },
  { id: 'caf.champions', competitionId: 624, name: 'CAF Champions League', shortName: 'Simba & Yanga', country: 'Africa', region: 'Tanzania' },
  { id: 'caf.confed', competitionId: 627, name: 'CAF Confederation Cup', shortName: 'Azam FC', country: 'Africa', region: 'Africa' },
  { id: 'eng.1', competitionId: 7, name: 'English Premier League', shortName: 'EPL', country: 'England', region: 'Europe' },
  { id: 'esp.1', competitionId: 11, name: 'La Liga', shortName: 'La Liga', country: 'Spain', region: 'Europe' },
  { id: 'uefa.champions', competitionId: 572, name: 'UEFA Champions League', shortName: 'UCL', country: 'Europe', region: 'Europe' },
  { id: 'ger.1', competitionId: 25, name: 'Bundesliga', shortName: 'Bundesliga', country: 'Germany', region: 'Europe' },
  { id: 'ita.1', competitionId: 17, name: 'Serie A', shortName: 'Serie A', country: 'Italy', region: 'Europe' },
];

export const ALLOWED_COMPETITION_IDS = new Set<string>(FOOTBALL_COMPETITIONS.map((c) => c.id));
const COMP_BY_SLUG = new Map<string, FootballCompetition>(FOOTBALL_COMPETITIONS.map((c) => [c.id, c]));
const COMP_BY_NUM = new Map<number, FootballCompetition>(FOOTBALL_COMPETITIONS.map((c) => [c.competitionId, c]));
const ALL_COMP_NUMS = FOOTBALL_COMPETITIONS.map((c) => c.competitionId).join(',');

const API_BASE = 'https://webws.365scores.com/web';
const ALLOWED_ORIGIN = 'https://webws.365scores.com';
const IMAGE_BASE = 'https://imagecache.365scores.com/image/upload/f_png,w_64,h_64,c_limit';

const cache = new Map<string, { expiresAt: number; payload: unknown }>();
const MAX_CACHE_ENTRIES = 250;

function pruneCache() {
  const now = Date.now();
  for (const [k, v] of cache.entries()) {
    if (v.expiresAt <= now) cache.delete(k);
  }
  while (cache.size > MAX_CACHE_ENTRIES) {
    const firstKey = cache.keys().next().value;
    if (firstKey === undefined) break;
    cache.delete(firstKey);
  }
}

export function getFootballFeedStatus() {
  pruneCache();
  return {
    provider: '365Scores Free Public API',
    requiresApiKey: false,
    configured: true,
    timezone: EAT_TIMEZONE,
    seasonLabel: ACTIVE_SEASON_LABEL,
    competitions: FOOTBALL_COMPETITIONS,
    cachedEntries: cache.size,
  };
}

function buildCompetitorLogo(competitor?: { id?: number; imageVersion?: number }): string {
  if (!competitor || typeof competitor.id !== 'number' || !Number.isFinite(competitor.id)) return '';
  const ver = typeof competitor.imageVersion === 'number' && competitor.imageVersion > 0 ? competitor.imageVersion : 1;
  return `${IMAGE_BASE}/v${ver}/Competitors/${competitor.id}`;
}

function safeColor(raw?: string): string {
  if (typeof raw === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(raw)) return raw;
  return '';
}

export interface NormalizedFixture {
  id: string;
  leagueId: string;
  leagueName: string;
  round: string;
  seasonLabel: string;
  date: string;
  venue: string;
  city: string;
  statusState: 'pre' | 'in' | 'post';
  statusShort: string;
  statusDetail: string;
  clock: string;
  homeTeam: { id: string; name: string; logo: string; score: number | null; winner: boolean | null };
  awayTeam: { id: string; name: string; logo: string; score: number | null; winner: boolean | null };
}

export interface NormalizedStandingRow {
  rank: number;
  teamId: string;
  teamName: string;
  teamLogo: string;
  played: number;
  win: number;
  draw: number;
  lose: number;
  goalsFor: number;
  goalsAgainst: number;
  goalsDiff: number;
  points: number;
  note: string | null;
}

export interface NormalizedStandingGroup {
  name: string;
  rows: NormalizedStandingRow[];
}

export interface NormalizedMatchSummary {
  eventId: string;
  leagueId: string;
  homeTeam: { name: string; logo: string; score: string };
  awayTeam: { name: string; logo: string; score: string };
  statusDetail: string;
  venue: string;
  statistics: Array<{ label: string; home: string; away: string }>;
  keyEvents: Array<{ clock: string; type: string; text: string; teamName: string }>;
}

export interface NormalizedLeaderRow {
  playerId: string;
  name: string;
  teamName: string;
  teamLogo: string;
  appearances: number | null;
  value: number;
}

export interface NormalizedTeamInfo {
  id: string;
  name: string;
  abbreviation: string;
  logo: string;
  color: string;
  venueName: string;
}

interface FetchResult<T> {
  ok: boolean;
  cached: boolean;
  statusCode: number;
  data: T | null;
  error?: string;
}

async function fetchJson<T>(pathAndQuery: string, ttlMs: number): Promise<FetchResult<T>> {
  const fullUrl = `${API_BASE}${pathAndQuery}`;
  let parsed: URL;
  try {
    parsed = new URL(fullUrl);
  } catch {
    return { ok: false, cached: false, statusCode: 400, data: null, error: 'Invalid feed URL.' };
  }
  if (parsed.protocol !== 'https:' || parsed.origin !== ALLOWED_ORIGIN) {
    return { ok: false, cached: false, statusCode: 400, data: null, error: 'Blocked upstream host.' };
  }

  const now = Date.now();
  const hit = cache.get(parsed.href);
  if (hit && hit.expiresAt > now) {
    return { ok: true, cached: true, statusCode: 200, data: hit.payload as T };
  }

  try {
    const res = await fetch(parsed.href, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'Mozilla/5.0 (compatible; StarniboFootballTV/1.0)',
      },
      signal: AbortSignal.timeout(10_000),
    });

    if (!res.ok) {
      return {
        ok: false,
        cached: false,
        statusCode: res.status === 404 ? 404 : 502,
        data: null,
        error: `Live football feed returned HTTP ${res.status}. Please retry shortly.`,
      };
    }

    const data = (await res.json()) as T;
    pruneCache();
    cache.set(parsed.href, { expiresAt: now + ttlMs, payload: data });
    return { ok: true, cached: false, statusCode: 200, data };
  } catch (err) {
    const isTimeout = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
    return {
      ok: false,
      cached: false,
      statusCode: isTimeout ? 504 : 502,
      data: null,
      error: isTimeout
        ? 'Live football feed request timed out. Please retry.'
        : 'Unable to reach live football feed right now. Check your connection and retry.',
    };
  }
}

type RawCompetitor = {
  id?: number;
  name?: string;
  symbolicName?: string;
  score?: number;
  isWinner?: boolean;
  imageVersion?: number;
  color?: string;
};

type RawGame = {
  id?: number;
  competitionId?: number;
  competitionDisplayName?: string;
  roundNum?: number;
  roundName?: string;
  startTime?: string;
  statusGroup?: number; // 2 = scheduled, 3 = live, 4 = ended
  statusText?: string;
  shortStatusText?: string;
  gameTimeDisplay?: string;
  homeCompetitor?: RawCompetitor;
  awayCompetitor?: RawCompetitor;
  venue?: { name?: string };
  winner?: number;
};

function parseScore(val?: number): number | null {
  if (typeof val !== 'number' || !Number.isFinite(val) || val < 0) return null;
  return val;
}

function normalizeGame(g: RawGame, fallbackComp?: FootballCompetition): NormalizedFixture {
  const comp = (g.competitionId !== undefined ? COMP_BY_NUM.get(g.competitionId) : undefined) || fallbackComp;
  const stGroup = g.statusGroup ?? 2;
  const statusState: 'pre' | 'in' | 'post' =
    stGroup === 3 ? 'in' : stGroup === 4 ? 'post' : 'pre';

  const homeScore = statusState === 'pre' ? null : parseScore(g.homeCompetitor?.score);
  const awayScore = statusState === 'pre' ? null : parseScore(g.awayCompetitor?.score);

  const round =
    g.roundName && typeof g.roundNum === 'number'
      ? `${g.roundName} ${g.roundNum}`
      : g.roundName || '';

  const rawStatus = `${g.statusText || ''} ${g.shortStatusText || ''}`.trim();
  const normalizedLiveStatus = (() => {
    if (/half[\s-]*time|\bht\b/i.test(rawStatus)) return 'Half-Time';
    if (/1st\s*half|first\s*half/i.test(rawStatus)) return '1st Half';
    if (/2nd\s*half|second\s*half/i.test(rawStatus)) return '2nd Half';
    return g.statusText || g.shortStatusText || 'Live';
  })();

  const liveClock = (() => {
    if (statusState !== 'in') return '';
    if (g.gameTimeDisplay) return g.gameTimeDisplay;
    if (normalizedLiveStatus === 'Half-Time') return 'HT';
    return '';
  })();

  return {
    id: String(g.id ?? ''),
    leagueId: comp?.id || 'tza.1',
    leagueName: comp?.name || g.competitionDisplayName || 'Football',
    round,
    seasonLabel: ACTIVE_SEASON_LABEL,
    date: g.startTime || '',
    venue: g.venue?.name || '',
    city: '',
    statusState,
    statusShort:
      statusState === 'post'
        ? 'FT'
        : statusState === 'in'
        ? normalizedLiveStatus
        : 'NS',
    statusDetail: statusState === 'in' ? normalizedLiveStatus : rawStatus,
    clock: liveClock,
    homeTeam: {
      id: String(g.homeCompetitor?.id ?? ''),
      name: g.homeCompetitor?.name || 'Home',
      logo: buildCompetitorLogo(g.homeCompetitor),
      score: homeScore,
      winner: statusState === 'post' ? Boolean(g.homeCompetitor?.isWinner) : null,
    },
    awayTeam: {
      id: String(g.awayCompetitor?.id ?? ''),
      name: g.awayCompetitor?.name || 'Away',
      logo: buildCompetitorLogo(g.awayCompetitor),
      score: awayScore,
      winner: statusState === 'post' ? Boolean(g.awayCompetitor?.isWinner) : null,
    },
  };
}

type RawStandingRow = {
  groupNum?: number;
  position?: number;
  gamePlayed?: number;
  gamesWon?: number;
  gamesEven?: number;
  gamesLost?: number;
  for?: number;
  against?: number;
  ratio?: number;
  points?: number;
  competitor?: RawCompetitor;
};

type RawStandingsPayload = {
  standings?: Array<{
    displayName?: string;
    groups?: Array<{ num?: number; name?: string }>;
    rows?: RawStandingRow[];
  }>;
};

function mapStandingRow(r: RawStandingRow, fallbackRank: number): NormalizedStandingRow {
  const gf = Number(r.for ?? 0);
  const ga = Number(r.against ?? 0);
  const gd = typeof r.ratio === 'number' ? r.ratio : gf - ga;
  return {
    rank: Number(r.position ?? fallbackRank),
    teamId: String(r.competitor?.id ?? fallbackRank),
    teamName: r.competitor?.name || 'Team',
    teamLogo: buildCompetitorLogo(r.competitor),
    played: Number(r.gamePlayed ?? 0),
    win: Number(r.gamesWon ?? 0),
    draw: Number(r.gamesEven ?? 0),
    lose: Number(r.gamesLost ?? 0),
    goalsFor: gf,
    goalsAgainst: ga,
    goalsDiff: gd,
    points: Number(r.points ?? 0),
    note: null,
  };
}

export async function fetchStandings(slug: string) {
  const comp = COMP_BY_SLUG.get(slug);
  if (!comp) {
    return {
      ok: false,
      cached: false,
      statusCode: 400,
      leagueName: '',
      seasonLabel: ACTIVE_SEASON_LABEL,
      groups: [] as NormalizedStandingGroup[],
      standings: [] as NormalizedStandingRow[],
      error: 'Unsupported league.',
    };
  }

  const res = await fetchJson<RawStandingsPayload>(
    `/standings/?appTypeId=5&langId=1&competitions=${comp.competitionId}`,
    10 * 60 * 1000
  );

  if (!res.ok || !res.data?.standings?.length) {
    return {
      ok: false,
      cached: res.cached,
      statusCode: res.statusCode,
      leagueName: comp.name,
      seasonLabel: ACTIVE_SEASON_LABEL,
      groups: [] as NormalizedStandingGroup[],
      standings: [] as NormalizedStandingRow[],
      error: res.error || 'Standings are currently unavailable for this league.',
    };
  }

  const primary = res.data.standings[0];
  const rawRows = primary.rows || [];
  const rawGroups = primary.groups || [];
  const groups: NormalizedStandingGroup[] = [];

  if (rawGroups.length > 0) {
    for (const grp of rawGroups) {
      const grpRows = rawRows
        .filter((r) => r.groupNum === grp.num)
        .sort((a, b) => (a.position ?? 999) - (b.position ?? 999))
        .map((r, i) => mapStandingRow(r, i + 1));
      if (grpRows.length > 0) {
        groups.push({ name: grp.name || comp.name, rows: grpRows });
      }
    }
  } else {
    const rows = rawRows
      .slice()
      .sort((a, b) => (a.position ?? 999) - (b.position ?? 999))
      .map((r, i) => mapStandingRow(r, i + 1));
    if (rows.length > 0) {
      groups.push({ name: primary.displayName || comp.name, rows });
    }
  }

  return {
    ok: true,
    cached: res.cached,
    statusCode: 200,
    leagueName: comp.name,
    seasonLabel: ACTIVE_SEASON_LABEL,
    groups,
    standings: groups[0]?.rows || [],
  };
}

function getEatDateKey(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: EAT_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(dt);
}

export async function fetchAllLive() {
  const res = await fetchJson<{ games?: RawGame[] }>(
    `/games/allscores/?appTypeId=5&langId=1&sports=1&onlyLiveGames=true&competitions=${ALL_COMP_NUMS}`,
    20_000
  );

  if (!res.ok) {
    return {
      ok: false,
      cached: res.cached,
      statusCode: res.statusCode,
      fixtures: [] as NormalizedFixture[],
      error: res.error || 'Unable to load live scores right now.',
    };
  }

  // Restrict to our tracked competitions and truly live (statusGroup === 3) games
  const liveGames = (res.data?.games || [])
    .filter((g) => g.statusGroup === 3 && g.competitionId !== undefined && COMP_BY_NUM.has(g.competitionId))
    .map((g) => normalizeGame(g));

  return {
    ok: true,
    cached: res.cached,
    statusCode: 200,
    fixtures: liveGames,
  };
}

export async function fetchLeagueFixtures(
  slug: string,
  mode: 'live' | 'upcoming' | 'completed' | 'all',
  dateIso?: string
) {
  const comp = COMP_BY_SLUG.get(slug);
  if (!comp) {
    return {
      ok: false,
      cached: false,
      statusCode: 400,
      seasonLabel: ACTIVE_SEASON_LABEL,
      fixtures: [] as NormalizedFixture[],
      error: 'Unsupported league.',
    };
  }

  if (mode === 'live') {
    const res = await fetchAllLive();
    return {
      ok: res.ok,
      cached: res.cached,
      statusCode: res.statusCode,
      seasonLabel: ACTIVE_SEASON_LABEL,
      fixtures: res.fixtures.filter((f) => f.leagueId === slug),
      ...(res.error ? { error: res.error } : {}),
    };
  }

  if (mode === 'completed') {
    const res = await fetchJson<{ games?: RawGame[] }>(
      `/games/results/?appTypeId=5&langId=1&competitions=${comp.competitionId}`,
      5 * 60 * 1000
    );
    if (!res.ok) {
      return {
        ok: false,
        cached: res.cached,
        statusCode: res.statusCode,
        seasonLabel: ACTIVE_SEASON_LABEL,
        fixtures: [] as NormalizedFixture[],
        error: res.error,
      };
    }
    const fixtures = (res.data?.games || [])
      .map((g) => normalizeGame(g, comp))
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 30);
    return { ok: true, cached: res.cached, statusCode: 200, seasonLabel: ACTIVE_SEASON_LABEL, fixtures };
  }

  if (mode === 'upcoming') {
    const res = await fetchJson<{ games?: RawGame[] }>(
      `/games/fixtures/?appTypeId=5&langId=1&competitions=${comp.competitionId}`,
      5 * 60 * 1000
    );
    if (!res.ok) {
      return {
        ok: false,
        cached: res.cached,
        statusCode: res.statusCode,
        seasonLabel: ACTIVE_SEASON_LABEL,
        fixtures: [] as NormalizedFixture[],
        error: res.error,
      };
    }
    const fixtures = (res.data?.games || [])
      .map((g) => normalizeGame(g, comp))
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
      .slice(0, 30);
    return { ok: true, cached: res.cached, statusCode: 200, seasonLabel: ACTIVE_SEASON_LABEL, fixtures };
  }

  // 'all' or date-filtered: fetch fixtures + results in parallel and deduplicate
  const [fixRes, resRes] = await Promise.all([
    fetchJson<{ games?: RawGame[] }>(
      `/games/fixtures/?appTypeId=5&langId=1&competitions=${comp.competitionId}`,
      5 * 60 * 1000
    ),
    fetchJson<{ games?: RawGame[] }>(
      `/games/results/?appTypeId=5&langId=1&competitions=${comp.competitionId}`,
      5 * 60 * 1000
    ),
  ]);

  if (!fixRes.ok && !resRes.ok) {
    return {
      ok: false,
      cached: false,
      statusCode: fixRes.statusCode,
      seasonLabel: ACTIVE_SEASON_LABEL,
      fixtures: [] as NormalizedFixture[],
      error: fixRes.error || resRes.error || 'Unable to load fixtures.',
    };
  }

  const byId = new Map<string, NormalizedFixture>();
  for (const g of [...(resRes.data?.games || []), ...(fixRes.data?.games || [])]) {
    const norm = normalizeGame(g, comp);
    if (norm.id) byId.set(norm.id, norm);
  }

  let list = Array.from(byId.values()).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  if (dateIso) {
    list = list.filter((f) => getEatDateKey(f.date) === dateIso);
  }

  return {
    ok: true,
    cached: fixRes.cached && resRes.cached,
    statusCode: 200,
    seasonLabel: ACTIVE_SEASON_LABEL,
    fixtures: list,
  };
}

export async function fetchMatchSummary(slug: string, eventId: string): Promise<FetchResult<NormalizedMatchSummary>> {
  if (!ALLOWED_COMPETITION_IDS.has(slug)) {
    return { ok: false, cached: false, statusCode: 400, data: null, error: 'Unsupported league.' };
  }
  if (!/^\d{4,12}$/.test(eventId)) {
    return { ok: false, cached: false, statusCode: 400, data: null, error: 'Invalid match event ID.' };
  }

  const [gameRes, statsRes] = await Promise.all([
    fetchJson<{
      game?: {
        id?: number;
        statusText?: string;
        shortStatusText?: string;
        venue?: { name?: string };
        homeCompetitor?: RawCompetitor;
        awayCompetitor?: RawCompetitor;
        members?: Array<{ id?: number; athleteId?: number; name?: string; shortName?: string }>;
        events?: Array<{
          competitorId?: number;
          gameTimeDisplay?: string;
          playerId?: number;
          extraPlayers?: number[];
          eventType?: { id?: number; name?: string; subTypeName?: string };
        }>;
      };
    }>(`/game/?appTypeId=5&langId=1&gameId=${eventId}`, 5 * 60 * 1000),
    fetchJson<{
      statistics?: Array<{
        id?: number;
        name?: string;
        competitorId?: number;
        value?: string;
        isMajor?: boolean;
        order?: number;
      }>;
    }>(`/game/stats/?appTypeId=5&langId=1&games=${eventId}`, 5 * 60 * 1000),
  ]);

  if (!gameRes.ok || !gameRes.data?.game) {
    return {
      ok: false,
      cached: gameRes.cached,
      statusCode: gameRes.statusCode,
      data: null,
      error: gameRes.error || 'Match details are not available yet.',
    };
  }

  const g = gameRes.data.game;
  const homeId = g.homeCompetitor?.id;
  const awayId = g.awayCompetitor?.id;
  const homeName = g.homeCompetitor?.name || 'Home';
  const awayName = g.awayCompetitor?.name || 'Away';

  const memberName = new Map<number, string>();
  for (const m of g.members || []) {
    const label = m.shortName || m.name || '';
    if (typeof m.id === 'number' && label) memberName.set(m.id, label);
    if (typeof m.athleteId === 'number' && label) memberName.set(m.athleteId, label);
  }

  const keyEvents = (g.events || [])
    .filter((ev) => ev.eventType?.name)
    .slice(0, 20)
    .map((ev) => {
      const teamName = ev.competitorId === homeId ? homeName : ev.competitorId === awayId ? awayName : '';
      const player = typeof ev.playerId === 'number' ? memberName.get(ev.playerId) || '' : '';
      const assist =
        Array.isArray(ev.extraPlayers) && typeof ev.extraPlayers[0] === 'number'
          ? memberName.get(ev.extraPlayers[0]) || ''
          : '';
      const typeName = ev.eventType?.subTypeName || ev.eventType?.name || 'Event';
      const parts = [typeName, player ? `- ${player}` : '', teamName ? `(${teamName})` : ''].filter(Boolean);
      if (assist && ev.eventType?.id === 1) parts.push(`· Assist: ${assist}`);
      return {
        clock: ev.gameTimeDisplay || '',
        type: typeName,
        text: parts.join(' '),
        teamName,
      };
    });

  const statPairs = new Map<string, { label: string; home: string; away: string; order: number }>();
  for (const st of statsRes.data?.statistics || []) {
    if (!st.name || !st.isMajor) continue;
    const key = st.name;
    if (!statPairs.has(key)) {
      statPairs.set(key, { label: st.name, home: '—', away: '—', order: st.order ?? 99 });
    }
    const row = statPairs.get(key)!;
    if (st.competitorId === homeId) row.home = st.value ?? '—';
    else if (st.competitorId === awayId) row.away = st.value ?? '—';
  }

  const statistics = Array.from(statPairs.values())
    .sort((a, b) => a.order - b.order)
    .slice(0, 14)
    .map(({ label, home, away }) => ({ label, home, away }));

  const hs = parseScore(g.homeCompetitor?.score);
  const as = parseScore(g.awayCompetitor?.score);

  return {
    ok: true,
    cached: gameRes.cached,
    statusCode: 200,
    data: {
      eventId,
      leagueId: slug,
      homeTeam: { name: homeName, logo: buildCompetitorLogo(g.homeCompetitor), score: hs === null ? '—' : String(hs) },
      awayTeam: { name: awayName, logo: buildCompetitorLogo(g.awayCompetitor), score: as === null ? '—' : String(as) },
      statusDetail: g.statusText || g.shortStatusText || '',
      venue: g.venue?.name || '',
      statistics,
      keyEvents,
    },
  };
}

export async function fetchLeaders(slug: string) {
  const comp = COMP_BY_SLUG.get(slug);
  if (!comp) {
    return {
      ok: false,
      cached: false,
      statusCode: 400,
      scorers: [] as NormalizedLeaderRow[],
      assists: [] as NormalizedLeaderRow[],
      error: 'Unsupported league.',
    };
  }

  const res = await fetchJson<{
    competitors?: Array<{ id?: number; name?: string; imageVersion?: number }>;
    stats?: {
      athletesStats?: {
        tables?: Array<{
          id?: number;
          name?: string;
          rows?: Array<{
            entity?: { id?: number; name?: string; competitorId?: number };
            stats?: Array<{ typeId?: number; value?: string }>;
          }>;
        }>;
      };
    };
  }>(`/stats/?appTypeId=5&langId=1&competitions=${comp.competitionId}`, 30 * 60 * 1000);

  if (!res.ok || !res.data) {
    return {
      ok: false,
      cached: res.cached,
      statusCode: res.statusCode,
      scorers: [] as NormalizedLeaderRow[],
      assists: [] as NormalizedLeaderRow[],
      error: res.error || 'Player statistics are unavailable right now.',
    };
  }

  const teamMap = new Map<number, { name: string; logo: string }>();
  for (const c of res.data.competitors || []) {
    if (typeof c.id === 'number') {
      teamMap.set(c.id, { name: c.name || '—', logo: buildCompetitorLogo(c) });
    }
  }

  const tables = res.data.stats?.athletesStats?.tables || [];
  const mapRows = (tableName: string): NormalizedLeaderRow[] => {
    const tbl = tables.find((t) => (t.name || '').toLowerCase() === tableName.toLowerCase());
    return (tbl?.rows || []).slice(0, 15).map((r, idx) => {
      const team = typeof r.entity?.competitorId === 'number' ? teamMap.get(r.entity.competitorId) : undefined;
      const numericVal = Number.parseFloat(String(r.stats?.[0]?.value ?? '0'));
      return {
        playerId: String(r.entity?.id ?? `${tableName}-${idx}`),
        name: r.entity?.name || 'Unknown',
        teamName: team?.name || '—',
        teamLogo: team?.logo || '',
        appearances: null,
        value: Number.isFinite(numericVal) ? numericVal : 0,
      };
    });
  };

  return {
    ok: true,
    cached: res.cached,
    statusCode: 200,
    scorers: mapRows('Goals'),
    assists: mapRows('Assists'),
  };
}

export async function fetchTeams(slug: string) {
  const comp = COMP_BY_SLUG.get(slug);
  if (!comp) {
    return {
      ok: false,
      cached: false,
      statusCode: 400,
      teams: [] as NormalizedTeamInfo[],
      error: 'Unsupported league.',
    };
  }

  const res = await fetchJson<RawStandingsPayload>(
    `/standings/?appTypeId=5&langId=1&competitions=${comp.competitionId}`,
    60 * 60 * 1000
  );

  if (!res.ok || !res.data?.standings?.length) {
    return {
      ok: false,
      cached: res.cached,
      statusCode: res.statusCode,
      teams: [] as NormalizedTeamInfo[],
      error: res.error || 'Team directory is unavailable right now.',
    };
  }

  const primary = res.data.standings[0];
  const validGroups = new Set((primary.groups || []).map((g) => g.num));
  const seen = new Set<number>();
  const teams: NormalizedTeamInfo[] = [];

  for (const r of primary.rows || []) {
    if (validGroups.size > 0 && !validGroups.has(r.groupNum)) continue;
    const c = r.competitor;
    if (!c || typeof c.id !== 'number' || seen.has(c.id)) continue;
    seen.add(c.id);
    teams.push({
      id: String(c.id),
      name: c.name || 'Team',
      abbreviation: c.symbolicName || '',
      logo: buildCompetitorLogo(c),
      color: safeColor(c.color),
      venueName: '',
    });
  }

  teams.sort((a, b) => a.name.localeCompare(b.name));

  return {
    ok: true,
    cached: res.cached,
    statusCode: 200,
    teams,
  };
}
