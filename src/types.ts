export type AppPage =
  | 'home'
  | 'live'
  | 'football-centre'
  | 'fixtures'
  | 'standings'
  | 'news'
  | 'leagues'
  | 'matches'
  | 'premium'
  | 'account'
  | 'admin';

export type LeagueRegion = 'Tanzania' | 'Africa' | 'Europe' | 'Worldwide';
export type MatchStatus = 'upcoming' | 'live' | 'ended';
export type AccessTier = 'free' | 'premium';
export type StreamType = 'hls' | 'dash' | 'embed';
export type PaymentProvider = 'Mixx by Yas' | 'M-Pesa' | 'Airtel Money' | 'HaloPesa';
export type PaymentStatus = 'pending' | 'approved' | 'rejected';
export type UserRole = 'user' | 'admin' | 'owner';

export interface League {
  id: string;
  name: string;
  region: LeagueRegion;
  country: string;
  logoUrl: string;
  active: boolean;
}

export interface MatchPublic {
  id: string;
  matchName?: string;
  leagueId: string;
  leagueName: string;
  region: LeagueRegion;
  homeTeam: string;
  homeLogo: string;
  awayTeam: string;
  awayLogo: string;
  kickoffAt: string;
  venue: string;
  status: MatchStatus;
  homeScore: number;
  awayScore: number;
  accessTier: AccessTier;
  featured: boolean;
  hasStream: boolean;
  streamType: StreamType | null;
  broadcasterNote: string;
  updatedAt?: string;
}

export interface MatchAdmin extends MatchPublic {
  streamUrl: string;
  authorizedSourceNote: string;
}

export interface StreamFormPayload {
  matchName: string;
  homeTeam: string;
  awayTeam: string;
  leagueId: string;
  streamUrl: string;
  streamType: StreamType | null;
  accessTier: AccessTier;
  status: MatchStatus;
  venue?: string;
  kickoffAt?: string;
  authorizedSourceNote?: string;
  featured?: boolean;
}

export interface StreamAccessResponse {
  matchId: string;
  streamType: StreamType;
  streamUrl: string;
  authorizedSourceNote: string;
  accessTier: AccessTier;
}

export interface SubscriptionPackage {
  id: string;
  name: string;
  durationDays: number;
  priceTzs: number;
  features: string[];
  active: boolean;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  status: 'active' | 'suspended';
  subscriptionStatus: 'free' | 'active' | 'expired';
  subscriptionExpiresAt: string | null;
  activePackageName: string | null;
  createdAt: string;
}

export interface PaymentRecord {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  packageId: string;
  packageName: string;
  durationDays: number;
  amountTzs: number;
  provider: PaymentProvider;
  senderPhone: string;
  reference: string;
  status: PaymentStatus;
  adminNote: string;
  createdAt: string;
  verifiedAt: string | null;
  verifiedBy: string | null;
}

export interface Advertisement {
  id: string;
  title: string;
  subtitle: string;
  targetUrl: string;
  ctaLabel: string;
  active: boolean;
}

export interface NotificationItem {
  id: string;
  userId: string; // 'all' or specific user id
  title: string;
  message: string;
  category: 'match' | 'stream' | 'payment' | 'subscription' | 'announcement';
  createdAt: string;
}

export interface NewsItem {
  id: string;
  title: string;
  summary: string;
  region: LeagueRegion;
  publishedAt: string;
}

export interface PaymentNumberConfig {
  provider: PaymentProvider;
  accountName: string;
  number: string;
  instructions: string;
  enabled: boolean;
}

export interface PlatformSettings {
  platformName: string;
  tagline: string;
  logoUrl: string;
  contactEmail: string;
  contactPhone: string;
  contactWhatsapp: string;
  announcement: string;
  preferredDomain: string;
  paymentNumbers: PaymentNumberConfig[];
}

export type TvChannelCategory = 'Tanzania' | 'Africa' | 'Europe' | 'Sports';

export interface TvChannelPublic {
  id: string;
  name: string;
  logoUrl: string;
  category: TvChannelCategory;
  streamType: StreamType;
  accessTier: AccessTier;
  broadcasterNote: string;
  active: boolean;
}

export interface TvChannelAdmin extends TvChannelPublic {
  streamUrl: string;
  createdAt: string;
  updatedAt: string;
}

export interface TvChannelStreamAccessResponse {
  channelId: string;
  name: string;
  streamType: StreamType;
  streamUrl: string;
  authorizedSourceNote: string;
  accessTier: AccessTier;
}

export interface FootballCompetition {
  id: string;
  competitionId: number;
  name: string;
  shortName: string;
  country: string;
  region: 'Tanzania' | 'Africa' | 'Europe';
}

export interface FootballServiceStatus {
  provider: string;
  requiresApiKey: boolean;
  configured: boolean;
  timezone: string;
  seasonLabel: string;
  competitions: FootballCompetition[];
  cachedEntries: number;
}

export interface FootballFixture {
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

export interface FootballStandingRow {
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

export interface FootballStandingGroup {
  name: string;
  rows: FootballStandingRow[];
}

export interface FootballMatchSummary {
  eventId: string;
  leagueId: string;
  homeTeam: { name: string; logo: string; score: string };
  awayTeam: { name: string; logo: string; score: string };
  statusDetail: string;
  venue: string;
  statistics: Array<{ label: string; home: string; away: string }>;
  keyEvents: Array<{ clock: string; type: string; text: string; teamName: string }>;
}

export interface FootballLeaderRow {
  playerId: string;
  name: string;
  teamName: string;
  teamLogo: string;
  appearances: number | null;
  value: number;
}

export interface FootballTeamInfo {
  id: string;
  name: string;
  abbreviation: string;
  logo: string;
  color: string;
  venueName: string;
}

export interface PublicBootstrap {
  settings: PlatformSettings;
  leagues: League[];
  matches: MatchPublic[];
  tvChannels?: TvChannelPublic[];
  packages: SubscriptionPackage[];
  ads: Advertisement[];
  news: NewsItem[];
  announcements: NotificationItem[];
  serverTime: string;
}

export interface AdminStats {
  totalUsers: number;
  activeSubscribers: number;
  pendingPayments: number;
  approvedRevenueTzs: number;
  liveMatches: number;
  revenueByProvider: Array<{ provider: PaymentProvider; amountTzs: number; count: number }>;
}
