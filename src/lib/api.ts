import type {
  AdminStats,
  Advertisement,
  FootballFixture,
  FootballLeaderRow,
  FootballMatchSummary,
  FootballServiceStatus,
  FootballStandingGroup,
  FootballStandingRow,
  FootballTeamInfo,
  League,
  LeagueRegion,
  MatchAdmin,
  NewsItem,
  NotificationItem,
  PaymentProvider,
  PaymentRecord,
  PlatformSettings,
  PublicBootstrap,
  StreamAccessResponse,
  SubscriptionPackage,
  TvChannelAdmin,
  TvChannelStreamAccessResponse,
  UserProfile,
} from '../types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

async function request<T>(path: string, opts?: RequestInit, token?: string | null): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((opts?.headers as Record<string, string>) || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, { ...opts, headers });
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const fetchBootstrap = () => request<PublicBootstrap>('/api/bootstrap');

export const fetchSetupStatus = () =>
  request<{ hasOwner: boolean; usingEnvPasscode: boolean }>('/api/auth/setup-status');

export const registerUser = (payload: {
  name: string;
  email: string;
  phone: string;
  password: string;
}) =>
  request<{ token: string; user: UserProfile }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

export const claimOwner = (payload: { name: string; email: string; password: string }) =>
  request<{ token: string; user: UserProfile }>('/api/admin/claim-owner', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

export const loginUser = (payload: { email: string; password: string }) =>
  request<{ token: string; user: UserProfile }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

export const requestPasswordReset = (email: string) =>
  request<{ message: string }>('/api/auth/reset-request', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });

export const fetchMe = (token: string) =>
  request<{ user: UserProfile; payments: PaymentRecord[]; notifications: NotificationItem[] }>(
    '/api/auth/me',
    undefined,
    token
  );

export const updateProfile = (token: string, payload: { name?: string; phone?: string }) =>
  request<{ user: UserProfile }>(
    '/api/auth/profile',
    { method: 'PATCH', body: JSON.stringify(payload) },
    token
  );

export const fetchMatchStream = (matchId: string, token: string | null) =>
  request<StreamAccessResponse>(`/api/streams/${encodeURIComponent(matchId)}`, undefined, token);

export const submitPayment = (
  token: string,
  payload: {
    packageId: string;
    provider: PaymentProvider;
    senderPhone: string;
    reference: string;
  }
) =>
  request<PaymentRecord>(
    '/api/payments/submit',
    { method: 'POST', body: JSON.stringify(payload) },
    token
  );

export const fetchTvChannelStream = (channelId: string, token: string | null) =>
  request<TvChannelStreamAccessResponse>(
    `/api/tv-channels/${encodeURIComponent(channelId)}`,
    undefined,
    token
  );

// Free Public Football API Proxy Helpers (no API key needed, zero CORS errors)
export const fetchFootballStatus = () => request<FootballServiceStatus>('/api/football/status');

export interface FootballFixturesResult {
  provider?: string;
  leagueId?: string;
  cached?: boolean;
  timezone?: string;
  seasonLabel?: string;
  fixtures: FootballFixture[];
  error?: string;
}

async function requestFootball<T extends { error?: string }>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`);
  const data = (await res.json().catch(() => ({}))) as T;
  if (!res.ok) {
    return {
      ...data,
      error: data.error || `Football data unavailable (HTTP ${res.status}).`,
    };
  }
  return data;
}

export const fetchFootballFixtures = (params: {
  status?: 'live' | 'upcoming' | 'completed' | 'all';
  leagueId?: string | null;
  date?: string;
}) => {
  const q = new URLSearchParams();
  if (params.status) q.set('status', params.status);
  if (params.leagueId) q.set('leagueId', params.leagueId);
  if (params.date) q.set('date', params.date);
  return requestFootball<FootballFixturesResult>(`/api/football/fixtures?${q.toString()}`);
};

export const fetchFootballSummary = (leagueId: string, eventId: string) =>
  requestFootball<{
    provider?: string;
    cached?: boolean;
    summary: FootballMatchSummary | null;
    error?: string;
  }>(
    `/api/football/summary?leagueId=${encodeURIComponent(leagueId)}&event=${encodeURIComponent(eventId)}`
  );

export const fetchFootballStandings = (leagueId: string) =>
  requestFootball<{
    provider?: string;
    leagueId?: string;
    leagueName?: string;
    seasonLabel?: string;
    cached?: boolean;
    groups: FootballStandingGroup[];
    standings: FootballStandingRow[];
    error?: string;
  }>(`/api/football/standings?leagueId=${encodeURIComponent(leagueId)}`);

export const fetchFootballLeaders = (leagueId: string) =>
  requestFootball<{
    provider?: string;
    leagueId?: string;
    cached?: boolean;
    scorers: FootballLeaderRow[];
    assists: FootballLeaderRow[];
    error?: string;
  }>(`/api/football/leaders?leagueId=${encodeURIComponent(leagueId)}`);

export const fetchFootballTeams = (leagueId: string) =>
  requestFootball<{
    provider?: string;
    leagueId?: string;
    cached?: boolean;
    teams: FootballTeamInfo[];
    error?: string;
  }>(`/api/football/teams?leagueId=${encodeURIComponent(leagueId)}`);

// Admin APIs
export interface AdminOverviewPayload {
  stats: AdminStats;
  leagues: League[];
  matches: MatchAdmin[];
  tvChannels: TvChannelAdmin[];
  news: NewsItem[];
  users: UserProfile[];
  packages: SubscriptionPackage[];
  payments: PaymentRecord[];
  ads: Advertisement[];
  notifications: NotificationItem[];
  settings: PlatformSettings;
}

export const fetchAdminOverview = (token: string) =>
  request<AdminOverviewPayload>('/api/admin/overview', undefined, token);

export const createLeague = (token: string, payload: Omit<League, 'id'>) =>
  request<League>('/api/admin/leagues', { method: 'POST', body: JSON.stringify(payload) }, token);

export const updateLeague = (token: string, id: string, payload: Partial<Omit<League, 'id'>>) =>
  request<League>(`/api/admin/leagues/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(payload) }, token);

export const deleteLeague = (token: string, id: string) =>
  request<{ deleted: boolean }>(`/api/admin/leagues/${encodeURIComponent(id)}`, { method: 'DELETE' }, token);

export const createMatch = (token: string, payload: Record<string, unknown>) =>
  request<MatchAdmin>('/api/admin/matches', { method: 'POST', body: JSON.stringify(payload) }, token);

export const updateMatch = (token: string, id: string, payload: Record<string, unknown>) =>
  request<MatchAdmin>(`/api/admin/matches/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(payload) }, token);

export const deleteMatch = (token: string, id: string) =>
  request<{ deleted: boolean }>(`/api/admin/matches/${encodeURIComponent(id)}`, { method: 'DELETE' }, token);

// Dedicated Stream Management APIs
export const fetchAdminStreams = (token: string) =>
  request<{ streams: MatchAdmin[] }>('/api/admin/streams', undefined, token);

export const createStreamSource = (token: string, payload: Record<string, unknown>) =>
  request<MatchAdmin>('/api/admin/streams', { method: 'POST', body: JSON.stringify(payload) }, token);

export const updateStreamSource = (token: string, id: string, payload: Record<string, unknown>) =>
  request<MatchAdmin>(`/api/admin/streams/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(payload) }, token);

export const activateStreamSource = (token: string, id: string) =>
  request<MatchAdmin>(`/api/admin/streams/${encodeURIComponent(id)}/activate`, { method: 'POST' }, token);

export const deleteStreamSource = (token: string, id: string, mode: 'delete' | 'clear' = 'delete') =>
  request<{ deleted: boolean; cleared?: boolean; match?: MatchAdmin }>(
    `/api/admin/streams/${encodeURIComponent(id)}${mode === 'clear' ? '?mode=clear' : ''}`,
    { method: 'DELETE' },
    token
  );

export const approvePayment = (token: string, id: string, note?: string) =>
  request<{ payment: PaymentRecord; user: UserProfile }>(
    `/api/admin/payments/${encodeURIComponent(id)}/approve`,
    { method: 'POST', body: JSON.stringify({ note }) },
    token
  );

export const rejectPayment = (token: string, id: string, note?: string) =>
  request<{ payment: PaymentRecord }>(
    `/api/admin/payments/${encodeURIComponent(id)}/reject`,
    { method: 'POST', body: JSON.stringify({ note }) },
    token
  );

export const updateAdminUser = (
  token: string,
  id: string,
  payload: { status?: 'active' | 'suspended'; grantDays?: number; revokePremium?: boolean }
) =>
  request<UserProfile>(`/api/admin/users/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(payload) }, token);

export const updateOwnerUserRole = (token: string, id: string, role: 'user' | 'admin') =>
  request<UserProfile>(`/api/owner/users/${encodeURIComponent(id)}/role`, { method: 'PATCH', body: JSON.stringify({ role }) }, token);

export const createPackage = (token: string, payload: Omit<SubscriptionPackage, 'id'>) =>
  request<SubscriptionPackage>('/api/admin/packages', { method: 'POST', body: JSON.stringify(payload) }, token);

export const updatePackage = (token: string, id: string, payload: Partial<Omit<SubscriptionPackage, 'id'>>) =>
  request<SubscriptionPackage>(`/api/admin/packages/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(payload) }, token);

export const deletePackage = (token: string, id: string) =>
  request<{ deleted: boolean }>(`/api/admin/packages/${encodeURIComponent(id)}`, { method: 'DELETE' }, token);

export const createAd = (token: string, payload: Omit<Advertisement, 'id'>) =>
  request<Advertisement>('/api/admin/ads', { method: 'POST', body: JSON.stringify(payload) }, token);

export const deleteAd = (token: string, id: string) =>
  request<{ deleted: boolean }>(`/api/admin/ads/${encodeURIComponent(id)}`, { method: 'DELETE' }, token);

export const broadcastNotification = (
  token: string,
  payload: { title: string; message: string; category: NotificationItem['category'] }
) =>
  request<NotificationItem>('/api/admin/notifications', { method: 'POST', body: JSON.stringify(payload) }, token);

export const updatePlatformSettings = (token: string, payload: Partial<PlatformSettings>) =>
  request<PlatformSettings>('/api/admin/settings', { method: 'PATCH', body: JSON.stringify(payload) }, token);

// Admin: Authorized TV Channels CRUD
export const fetchAdminTvChannels = (token: string) =>
  request<{ tvChannels: TvChannelAdmin[] }>('/api/admin/tv-channels', undefined, token);

export const createTvChannel = (
  token: string,
  payload: Omit<TvChannelAdmin, 'id' | 'createdAt' | 'updatedAt'>
) =>
  request<TvChannelAdmin>('/api/admin/tv-channels', { method: 'POST', body: JSON.stringify(payload) }, token);

export const updateTvChannel = (
  token: string,
  id: string,
  payload: Partial<Omit<TvChannelAdmin, 'id' | 'createdAt' | 'updatedAt'>>
) =>
  request<TvChannelAdmin>(
    `/api/admin/tv-channels/${encodeURIComponent(id)}`,
    { method: 'PATCH', body: JSON.stringify(payload) },
    token
  );

export const deleteTvChannel = (token: string, id: string) =>
  request<{ deleted: boolean }>(`/api/admin/tv-channels/${encodeURIComponent(id)}`, { method: 'DELETE' }, token);

// Admin: Football News & App Content CRUD
export const createNews = (
  token: string,
  payload: { title: string; summary: string; region: LeagueRegion }
) =>
  request<NewsItem>('/api/admin/news', { method: 'POST', body: JSON.stringify(payload) }, token);

export const updateNews = (
  token: string,
  id: string,
  payload: Partial<{ title: string; summary: string; region: LeagueRegion }>
) =>
  request<NewsItem>(`/api/admin/news/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(payload) }, token);

export const deleteNews = (token: string, id: string) =>
  request<{ deleted: boolean }>(`/api/admin/news/${encodeURIComponent(id)}`, { method: 'DELETE' }, token);
