import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { z } from 'zod';
import {
  ALLOWED_COMPETITION_IDS,
  EAT_TIMEZONE,
  fetchAllLive,
  fetchLeaders,
  fetchLeagueFixtures,
  fetchMatchSummary,
  fetchStandings,
  fetchTeams,
  FOOTBALL_COMPETITIONS,
  getFootballFeedStatus,
} from './server/footballFeed.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = __dirname.endsWith('dist-server') ? path.resolve(__dirname, '..') : __dirname;
const DATA_DIR = path.join(ROOT_DIR, 'data');
const STORE_PATH = path.join(DATA_DIR, 'football-store.json');

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days
const AUTHORIZED_OWNER_EMAIL = (process.env.OWNER_EMAIL || 'michaelbonface249@gmail.com').trim().toLowerCase();

type LeagueRegion = 'Tanzania' | 'Africa' | 'Europe' | 'Worldwide';
type MatchStatus = 'upcoming' | 'live' | 'ended';
type AccessTier = 'free' | 'premium';
type StreamType = 'hls' | 'dash' | 'embed';
type PaymentProvider = 'Mixx by Yas' | 'M-Pesa' | 'Airtel Money' | 'HaloPesa';
type PaymentStatus = 'pending' | 'approved' | 'rejected';
type UserRole = 'user' | 'admin' | 'owner';

interface StoredUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  salt: string;
  passwordHash: string;
  role: UserRole;
  status: 'active' | 'suspended';
  subscriptionExpiresAt: string | null;
  activePackageName: string | null;
  createdAt: string;
}

interface StoredLeague {
  id: string;
  name: string;
  region: LeagueRegion;
  country: string;
  logoUrl: string;
  active: boolean;
}

interface StoredMatch {
  id: string;
  matchName?: string;
  leagueId: string;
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
  streamType: StreamType | null;
  streamUrl: string;
  broadcasterNote: string;
  authorizedSourceNote: string;
  updatedAt?: string;
}

interface StoredPackage {
  id: string;
  name: string;
  durationDays: number;
  priceTzs: number;
  features: string[];
  active: boolean;
}

interface StoredPayment {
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

interface StoredAd {
  id: string;
  title: string;
  subtitle: string;
  targetUrl: string;
  ctaLabel: string;
  active: boolean;
}

interface StoredNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  category: 'match' | 'stream' | 'payment' | 'subscription' | 'announcement';
  createdAt: string;
}

interface StoredNews {
  id: string;
  title: string;
  summary: string;
  region: LeagueRegion;
  publishedAt: string;
}

interface StoredSettings {
  platformName: string;
  tagline: string;
  logoUrl: string;
  contactEmail: string;
  contactPhone: string;
  contactWhatsapp: string;
  announcement: string;
  preferredDomain: string;
  paymentNumbers: Array<{
    provider: PaymentProvider;
    accountName: string;
    number: string;
    instructions: string;
    enabled: boolean;
  }>;
}

interface StoredTvChannel {
  id: string;
  name: string;
  logoUrl: string;
  category: 'Tanzania' | 'Africa' | 'Europe' | 'Sports';
  streamType: StreamType;
  streamUrl: string;
  accessTier: AccessTier;
  broadcasterNote: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

interface FootballStore {
  users: StoredUser[];
  leagues: StoredLeague[];
  matches: StoredMatch[];
  tvChannels: StoredTvChannel[];
  packages: StoredPackage[];
  payments: StoredPayment[];
  ads: StoredAd[];
  notifications: StoredNotification[];
  news: StoredNews[];
  settings: StoredSettings;
}

function isoOffsetHours(hoursFromNow: number): string {
  return new Date(Date.now() + hoursFromNow * 60 * 60 * 1000).toISOString();
}

function createInitialStore(): FootballStore {
  const leagues: StoredLeague[] = [
    // Tanzania
    { id: 'tz-nbc', name: 'NBC Premier League', region: 'Tanzania', country: 'Tanzania', logoUrl: '', active: true },
    { id: 'tz-champ', name: 'Championship League', region: 'Tanzania', country: 'Tanzania', logoUrl: '', active: true },
    { id: 'tz-first', name: 'First League', region: 'Tanzania', country: 'Tanzania', logoUrl: '', active: true },
    { id: 'tz-regional', name: 'Regional Football Competitions', region: 'Tanzania', country: 'Tanzania', logoUrl: '', active: true },
    // Europe
    { id: 'eu-epl', name: 'English Premier League', region: 'Europe', country: 'England', logoUrl: '', active: true },
    { id: 'eu-laliga', name: 'Spanish La Liga', region: 'Europe', country: 'Spain', logoUrl: '', active: true },
    { id: 'eu-seriea', name: 'Italian Serie A', region: 'Europe', country: 'Italy', logoUrl: '', active: true },
    { id: 'eu-bundes', name: 'German Bundesliga', region: 'Europe', country: 'Germany', logoUrl: '', active: true },
    { id: 'eu-ligue1', name: 'French Ligue 1', region: 'Europe', country: 'France', logoUrl: '', active: true },
    { id: 'eu-ucl', name: 'UEFA Champions League', region: 'Europe', country: 'Europe', logoUrl: '', active: true },
    { id: 'eu-uel', name: 'UEFA Europa League', region: 'Europe', country: 'Europe', logoUrl: '', active: true },
    { id: 'eu-uecl', name: 'UEFA Conference League', region: 'Europe', country: 'Europe', logoUrl: '', active: true },
    // Africa
    { id: 'af-caf-cl', name: 'CAF Champions League', region: 'Africa', country: 'Africa', logoUrl: '', active: true },
    { id: 'af-caf-cc', name: 'CAF Confederation Cup', region: 'Africa', country: 'Africa', logoUrl: '', active: true },
    { id: 'af-national', name: 'African National Competitions', region: 'Africa', country: 'Africa', logoUrl: '', active: true },
    { id: 'af-domestic', name: 'African Domestic Leagues', region: 'Africa', country: 'Africa', logoUrl: '', active: true },
  ];

  const matches: StoredMatch[] = [
    {
      id: 'm-tz-derby',
      matchName: 'Young Africans vs Simba SC',
      leagueId: 'tz-nbc',
      homeTeam: 'Young Africans',
      homeLogo: '',
      awayTeam: 'Simba SC',
      awayLogo: '',
      kickoffAt: isoOffsetHours(2),
      venue: 'Benjamin Mkapa Stadium, Dar es Salaam',
      status: 'upcoming',
      homeScore: 0,
      awayScore: 0,
      accessTier: 'free',
      featured: true,
      streamType: null,
      streamUrl: '',
      broadcasterNote: 'Authorized stream URL pending admin setup',
      authorizedSourceNote: '',
    },
    {
      id: 'm-tz-azam',
      matchName: 'Azam FC vs Singida Black Stars',
      leagueId: 'tz-nbc',
      homeTeam: 'Azam FC',
      homeLogo: '',
      awayTeam: 'Singida Black Stars',
      awayLogo: '',
      kickoffAt: isoOffsetHours(3),
      venue: 'Azam Complex, Chamazi',
      status: 'upcoming',
      homeScore: 0,
      awayScore: 0,
      accessTier: 'free',
      featured: false,
      streamType: null,
      streamUrl: '',
      broadcasterNote: 'Authorized stream URL pending admin setup',
      authorizedSourceNote: '',
    },
    {
      id: 'm-eu-ucl',
      matchName: 'Real Madrid vs Arsenal',
      leagueId: 'eu-ucl',
      homeTeam: 'Real Madrid',
      homeLogo: '',
      awayTeam: 'Arsenal',
      awayLogo: '',
      kickoffAt: isoOffsetHours(4),
      venue: 'Estadio Santiago Bernabéu',
      status: 'upcoming',
      homeScore: 0,
      awayScore: 0,
      accessTier: 'premium',
      featured: true,
      streamType: null,
      streamUrl: '',
      broadcasterNote: 'Premium stream — attach authorized broadcaster link in Admin',
      authorizedSourceNote: '',
    },
    {
      id: 'm-eu-epl',
      leagueId: 'eu-epl',
      homeTeam: 'Liverpool',
      homeLogo: '',
      awayTeam: 'Manchester City',
      awayLogo: '',
      kickoffAt: isoOffsetHours(5),
      venue: 'Anfield, Liverpool',
      status: 'upcoming',
      homeScore: 0,
      awayScore: 0,
      accessTier: 'premium',
      featured: true,
      streamType: null,
      streamUrl: '',
      broadcasterNote: 'Authorized stream URL pending admin setup',
      authorizedSourceNote: '',
    },
    {
      id: 'm-eu-laliga',
      leagueId: 'eu-laliga',
      homeTeam: 'FC Barcelona',
      homeLogo: '',
      awayTeam: 'Atlético Madrid',
      awayLogo: '',
      kickoffAt: isoOffsetHours(7),
      venue: 'Estadi Olímpic Lluís Companys',
      status: 'upcoming',
      homeScore: 0,
      awayScore: 0,
      accessTier: 'premium',
      featured: false,
      streamType: null,
      streamUrl: '',
      broadcasterNote: 'Authorized stream URL pending admin setup',
      authorizedSourceNote: '',
    },
    {
      id: 'm-eu-seriea',
      leagueId: 'eu-seriea',
      homeTeam: 'Inter Milan',
      homeLogo: '',
      awayTeam: 'AC Milan',
      awayLogo: '',
      kickoffAt: isoOffsetHours(22),
      venue: 'San Siro, Milan',
      status: 'upcoming',
      homeScore: 0,
      awayScore: 0,
      accessTier: 'free',
      featured: false,
      streamType: null,
      streamUrl: '',
      broadcasterNote: 'Authorized stream URL pending admin setup',
      authorizedSourceNote: '',
    },
    {
      id: 'm-eu-bundes',
      leagueId: 'eu-bundes',
      homeTeam: 'Bayern Munich',
      homeLogo: '',
      awayTeam: 'Borussia Dortmund',
      awayLogo: '',
      kickoffAt: isoOffsetHours(26),
      venue: 'Allianz Arena, Munich',
      status: 'upcoming',
      homeScore: 0,
      awayScore: 0,
      accessTier: 'premium',
      featured: false,
      streamType: null,
      streamUrl: '',
      broadcasterNote: 'Authorized stream URL pending admin setup',
      authorizedSourceNote: '',
    },
    {
      id: 'm-af-caf',
      leagueId: 'af-caf-cl',
      homeTeam: 'Al Ahly',
      homeLogo: '',
      awayTeam: 'Mamelodi Sundowns',
      awayLogo: '',
      kickoffAt: isoOffsetHours(4),
      venue: 'Cairo International Stadium',
      status: 'upcoming',
      homeScore: 0,
      awayScore: 0,
      accessTier: 'premium',
      featured: true,
      streamType: null,
      streamUrl: '',
      broadcasterNote: 'Authorized stream URL pending admin setup',
      authorizedSourceNote: '',
    },
    {
      id: 'm-af-confed',
      leagueId: 'af-caf-cc',
      homeTeam: 'TP Mazembe',
      homeLogo: '',
      awayTeam: 'RS Berkane',
      awayLogo: '',
      kickoffAt: isoOffsetHours(28),
      venue: 'Stade TP Mazembe, Lubumbashi',
      status: 'upcoming',
      homeScore: 0,
      awayScore: 0,
      accessTier: 'free',
      featured: false,
      streamType: null,
      streamUrl: '',
      broadcasterNote: 'Authorized stream URL pending admin setup',
      authorizedSourceNote: '',
    },
  ];

  const packages: StoredPackage[] = [
    {
      id: 'pkg-daily',
      name: 'Daily Pass',
      durationDays: 1,
      priceTzs: 2000,
      features: [
        '24-hour access to all authorized Premium streams',
        'Adaptive HD & Data-Saver mobile streaming',
        'NBC Premier League, UEFA & CAF match alerts',
      ],
      active: true,
    },
    {
      id: 'pkg-weekly',
      name: 'Weekly Pass',
      durationDays: 7,
      priceTzs: 8000,
      features: [
        '7-day access to all Premium live matches',
        'Priority HD/Adaptive streaming for mobile & TV',
        'Full access to Europe, Africa & Tanzania fixtures',
      ],
      active: true,
    },
    {
      id: 'pkg-monthly',
      name: 'Monthly Pro',
      durationDays: 30,
      priceTzs: 25000,
      features: [
        '30-day unlimited access to Premium live TV',
        'Low-bandwidth optimization for Tanzanian mobile networks',
        'Match kickoff notifications & early featured coverage',
      ],
      active: true,
    },
  ];

  const news: StoredNews[] = [
    {
      id: 'n-1',
      title: 'Dar es Salaam Derby Headlines NBC Premier League Weekend',
      summary: 'Supporters prepare for a packed evening at Benjamin Mkapa Stadium as domestic rivals battle for crucial table points.',
      region: 'Tanzania',
      publishedAt: isoOffsetHours(-2),
    },
    {
      id: 'n-2',
      title: 'CAF Champions League Knockout Fixtures Set for High-Stakes Legs',
      summary: 'Top African clubs finalize travel squads ahead of decisive home-and-away ties across Cairo, Dar es Salaam, and Pretoria.',
      region: 'Africa',
      publishedAt: isoOffsetHours(-5),
    },
    {
      id: 'n-3',
      title: 'European Title Races Tighten Ahead of Champions League Matchweek',
      summary: 'Premier League, La Liga, and Serie A contenders rotate lineups carefully with midweek continental broadcasts approaching.',
      region: 'Europe',
      publishedAt: isoOffsetHours(-9),
    },
  ];

  return {
    users: [],
    leagues,
    matches,
    tvChannels: [],
    packages,
    payments: [],
    ads: [
      {
        id: 'ad-1',
        title: 'Install STARNIBO FOOTBALL TV on Android & Huawei',
        subtitle: 'Add to your home screen for fast match access and lower data usage.',
        targetUrl: 'https://starnibofootballtv.pages.dev',
        ctaLabel: 'Learn More',
        active: true,
      },
    ],
    notifications: [
      {
        id: 'notif-welcome',
        userId: 'all',
        title: 'Welcome to STARNIBO FOOTBALL TV',
        message: 'Authorized live football broadcasts for Tanzania, Africa, Europe, and worldwide. Admin can configure mobile-money numbers and official streams anytime.',
        category: 'announcement',
        createdAt: new Date().toISOString(),
      },
    ],
    news,
    settings: {
      platformName: 'STARNIBO FOOTBALL TV',
      tagline: 'YOUR HOME OF FOOTBALL.',
      logoUrl: '/src/assets/images/starnibo_tv_emblem_1797698983337.jpg',
      contactEmail: 'support@starnibofootballtv.pages.dev',
      contactPhone: 'Configure in Admin',
      contactWhatsapp: 'Configure in Admin',
      announcement: 'Authorized broadcasts only. Configure your real mobile-money numbers & official HLS/DASH stream links inside Admin Dashboard.',
      preferredDomain: 'starnibofootballtv.pages.dev',
      paymentNumbers: [
        {
          provider: 'Mixx by Yas',
          accountName: 'STARNIBO FOOTBALL TV',
          number: 'Set number in Admin',
          instructions: 'Dial *150*01# → Send Money / Lipa → Enter configured number → Submit transaction reference here.',
          enabled: true,
        },
        {
          provider: 'M-Pesa',
          accountName: 'STARNIBO FOOTBALL TV',
          number: 'Set number in Admin',
          instructions: 'Dial *150*00# → Send Money / Lipa na M-Pesa → Enter configured number → Submit transaction reference here.',
          enabled: true,
        },
        {
          provider: 'Airtel Money',
          accountName: 'STARNIBO FOOTBALL TV',
          number: 'Set number in Admin',
          instructions: 'Dial *150*60# → Send Money → Enter configured number → Submit transaction reference here.',
          enabled: true,
        },
        {
          provider: 'HaloPesa',
          accountName: 'STARNIBO FOOTBALL TV',
          number: 'Set number in Admin',
          instructions: 'Dial *150*88# → Send Money → Enter configured number → Submit transaction reference here.',
          enabled: true,
        },
      ],
    },
  };
}

function loadStore(): FootballStore {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    if (!fs.existsSync(STORE_PATH)) {
      const init = createInitialStore();
      saveStore(init);
      return init;
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<FootballStore>;
    const fallback = createInitialStore();
    return {
      users: Array.isArray(parsed.users) ? parsed.users : fallback.users,
      leagues: Array.isArray(parsed.leagues) ? parsed.leagues : fallback.leagues,
      matches: Array.isArray(parsed.matches) ? parsed.matches : fallback.matches,
      tvChannels: Array.isArray(parsed.tvChannels) ? parsed.tvChannels : [],
      packages: Array.isArray(parsed.packages) ? parsed.packages : fallback.packages,
      payments: Array.isArray(parsed.payments) ? parsed.payments : fallback.payments,
      ads: Array.isArray(parsed.ads) ? parsed.ads : fallback.ads,
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : fallback.notifications,
      news: Array.isArray(parsed.news) ? parsed.news : fallback.news,
      settings: parsed.settings ? { ...fallback.settings, ...parsed.settings } : fallback.settings,
    };
  } catch (err) {
    console.error('Error loading football store, resetting:', err);
    return createInitialStore();
  }
}

function saveStore(s: FootballStore): void {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(s, null, 2), 'utf-8');
  fs.renameSync(tmp, STORE_PATH);
}

let store = loadStore();

// Security helpers
function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const realSalt = salt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, realSalt, 64).toString('hex');
  return { salt: realSalt, hash };
}

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a, 'utf-8');
  const bb = Buffer.from(b, 'utf-8');
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

function isSafeHttpUrl(val: string): boolean {
  if (!val) return true;
  try {
    const u = new URL(val);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return val.startsWith('/');
  }
}

function validateStreamUrlServer(
  rawUrl: string,
  streamType: StreamType | null
): { ok: true; url: string } | { ok: false; error: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) return { ok: true, url: '' };
  if (trimmed.length > 600) {
    return { ok: false, error: 'Streaming URL must be 600 characters or fewer.' };
  }
  let u: URL;
  try {
    u = new URL(trimmed);
  } catch {
    return { ok: false, error: 'Invalid streaming URL. Enter a full URL starting with https:// or http://.' };
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') {
    return { ok: false, error: 'Streaming URL must use https:// or http://.' };
  }
  if (streamType === 'embed' && u.protocol !== 'https:') {
    return { ok: false, error: 'Official broadcaster embed URLs must use https://.' };
  }
  return { ok: true, url: u.toString() };
}

interface SessionToken {
  userId: string;
  exp: number;
}

function signToken(userId: string): string {
  const payload: SessionToken = { userId, exp: Date.now() + SESSION_TTL_MS };
  const body = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function parseToken(authHeader: string | undefined): SessionToken | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  if (!safeEqual(sig, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf-8')) as SessionToken;
    if (!payload.userId || typeof payload.exp !== 'number' || Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

function computeSubscriptionStatus(user: StoredUser): 'free' | 'active' | 'expired' {
  if (!user.subscriptionExpiresAt) return 'free';
  const exp = Date.parse(user.subscriptionExpiresAt);
  if (Number.isNaN(exp)) return 'free';
  return exp > Date.now() ? 'active' : 'expired';
}

function toPublicUser(user: StoredUser) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    status: user.status,
    subscriptionStatus: computeSubscriptionStatus(user),
    subscriptionExpiresAt: user.subscriptionExpiresAt,
    activePackageName: user.activePackageName,
    createdAt: user.createdAt,
  };
}

function toPublicMatch(m: StoredMatch) {
  const league = store.leagues.find((l) => l.id === m.leagueId);
  return {
    id: m.id,
    matchName: m.matchName || `${m.homeTeam} vs ${m.awayTeam}`,
    leagueId: m.leagueId,
    leagueName: league?.name || 'Football Competition',
    region: league?.region || 'Worldwide',
    homeTeam: m.homeTeam,
    homeLogo: m.homeLogo,
    awayTeam: m.awayTeam,
    awayLogo: m.awayLogo,
    kickoffAt: m.kickoffAt,
    venue: m.venue,
    status: m.status,
    homeScore: m.homeScore,
    awayScore: m.awayScore,
    accessTier: m.accessTier,
    featured: m.featured,
    hasStream: Boolean(m.streamUrl),
    streamType: m.streamType,
    broadcasterNote: m.broadcasterNote,
    updatedAt: m.updatedAt,
    // STRICT: streamUrl is intentionally omitted from public match listings!
  };
}

function toAdminMatch(m: StoredMatch) {
  const league = store.leagues.find((l) => l.id === m.leagueId);
  return {
    ...m,
    matchName: m.matchName || `${m.homeTeam} vs ${m.awayTeam}`,
    leagueName: league?.name || 'Unknown',
    region: league?.region || 'Worldwide',
    hasStream: Boolean(m.streamUrl),
  };
}

interface AuthReq extends Request {
  authUser?: StoredUser;
}

function attachOptionalUser(req: AuthReq, _res: Response, next: NextFunction): void {
  const payload = parseToken(req.headers.authorization);
  if (payload) {
    const found = store.users.find((u) => u.id === payload.userId);
    if (found) req.authUser = found;
  }
  next();
}

function requireUser(req: AuthReq, res: Response, next: NextFunction): void {
  const payload = parseToken(req.headers.authorization);
  if (!payload) {
    res.status(401).json({ error: 'Please sign in to continue.' });
    return;
  }
  const found = store.users.find((u) => u.id === payload.userId);
  if (!found) {
    res.status(401).json({ error: 'Account session invalid. Please sign in again.' });
    return;
  }
  if (found.status === 'suspended') {
    res.status(403).json({ error: 'Your account has been suspended. Contact support.' });
    return;
  }
  req.authUser = found;
  next();
}

function requireAdmin(req: AuthReq, res: Response, next: NextFunction): void {
  requireUser(req, res, () => {
    if (!req.authUser || (req.authUser.role !== 'admin' && req.authUser.role !== 'owner')) {
      res.status(403).json({ error: 'Administrator access required.' });
      return;
    }
    next();
  });
}

function requireOwner(req: AuthReq, res: Response, next: NextFunction): void {
  requireUser(req, res, () => {
    if (!req.authUser || req.authUser.role !== 'owner') {
      res.status(403).json({ error: 'Only the verified platform owner can perform this action.' });
      return;
    }
    next();
  });
}

function pushNotification(
  userId: string,
  title: string,
  message: string,
  category: StoredNotification['category']
) {
  store.notifications.unshift({
    id: crypto.randomUUID(),
    userId,
    title: title.slice(0, 120),
    message: message.slice(0, 320),
    category,
    createdAt: new Date().toISOString(),
  });
  if (store.notifications.length > 200) store.notifications = store.notifications.slice(0, 200);
}

const app = express();
app.set('trust proxy', true);
app.use(express.json({ limit: '512kb' }));

// Keep backend JSON API endpoints out of search indexes without restricting public pages
app.use('/api', (_req, res, next) => {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  next();
});

// CORS for independent Cloudflare Pages frontend -> remote Express backend deployment
app.use((req, res, next) => {
  const origin = req.headers.origin;
  const allowedOrigins = [
    'https://starnibofootballtv.pages.dev',
    process.env.APP_URL || '',
  ].filter(Boolean);
  if (origin && (allowedOrigins.includes(origin) || origin.endsWith('.pages.dev') || origin.startsWith('http://localhost'))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

function toPublicTvChannel(ch: StoredTvChannel) {
  return {
    id: ch.id,
    name: ch.name,
    logoUrl: ch.logoUrl,
    category: ch.category,
    streamType: ch.streamType,
    accessTier: ch.accessTier,
    broadcasterNote: ch.broadcasterNote,
    active: ch.active,
    hasStream: Boolean(ch.streamUrl),
    updatedAt: ch.updatedAt,
    // STRICT: streamUrl intentionally omitted from public listings!
  };
}

// Public Bootstrap Data
app.get('/api/bootstrap', (_req, res) => {
  res.json({
    settings: store.settings,
    leagues: store.leagues.filter((l) => l.active),
    matches: store.matches.map(toPublicMatch).sort((a, b) => {
      if (a.status === 'live' && b.status !== 'live') return -1;
      if (a.status !== 'live' && b.status === 'live') return 1;
      return Date.parse(a.kickoffAt) - Date.parse(b.kickoffAt);
    }),
    tvChannels: store.tvChannels.filter((c) => c.active).map(toPublicTvChannel),
    packages: store.packages.filter((p) => p.active),
    ads: store.ads.filter((a) => a.active),
    news: store.news,
    announcements: store.notifications.filter((n) => n.userId === 'all').slice(0, 8),
    serverTime: new Date().toISOString(),
  });
});

// ============================================================================
// FREE PUBLIC FOOTBALL API SERVER-SIDE PROXY (NO API KEY NEEDED, ZERO CORS ERRORS)
// ============================================================================
function resolveLeagueId(raw: unknown): string {
  const s = typeof raw === 'string' ? raw.trim() : '';
  return s || FOOTBALL_COMPETITIONS[0].id;
}

app.get('/api/football/status', (_req, res) => {
  res.json(getFootballFeedStatus());
});

app.get('/api/football/live', async (req, res) => {
  const rawSlug = typeof req.query.leagueId === 'string' ? req.query.leagueId.trim() : '';
  if (rawSlug) {
    if (!ALLOWED_COMPETITION_IDS.has(rawSlug)) {
      res.status(400).json({ error: 'Unsupported league.', fixtures: [] });
      return;
    }
    const result = await fetchLeagueFixtures(rawSlug, 'live');
    res.status(result.ok ? 200 : result.statusCode).json({
      provider: '365scores',
      timezone: EAT_TIMEZONE,
      cached: result.cached,
      fixtures: result.fixtures,
      ...(result.error ? { error: result.error } : {}),
    });
    return;
  }
  const result = await fetchAllLive();
  res.status(result.ok ? 200 : result.statusCode).json({
    provider: '365scores',
    timezone: EAT_TIMEZONE,
    cached: result.cached,
    fixtures: result.fixtures,
    ...(result.error ? { error: result.error } : {}),
  });
});

app.get('/api/football/results', async (req, res) => {
  const slug = resolveLeagueId(req.query.leagueId);
  if (!ALLOWED_COMPETITION_IDS.has(slug)) {
    res.status(400).json({ error: 'Unsupported league.', fixtures: [] });
    return;
  }
  const result = await fetchLeagueFixtures(slug, 'completed');
  res.status(result.ok ? 200 : result.statusCode).json({
    provider: '365scores',
    leagueId: slug,
    timezone: EAT_TIMEZONE,
    cached: result.cached,
    seasonLabel: result.seasonLabel || '2026-27',
    fixtures: result.fixtures,
    ...(result.error ? { error: result.error } : {}),
  });
});

app.get('/api/football/fixtures', async (req, res) => {
  const statusParam = String(req.query.status || 'upcoming');
  const rawSlug = typeof req.query.leagueId === 'string' ? req.query.leagueId.trim() : '';
  const dateParam =
    typeof req.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)
      ? req.query.date
      : undefined;

  if (statusParam === 'live' && !rawSlug) {
    const result = await fetchAllLive();
    res.status(result.ok ? 200 : result.statusCode).json({
      provider: '365scores',
      timezone: EAT_TIMEZONE,
      cached: result.cached,
      seasonLabel: '2026-27',
      fixtures: result.fixtures,
      ...(result.error ? { error: result.error } : {}),
    });
    return;
  }

  const slug = resolveLeagueId(rawSlug);
  if (!ALLOWED_COMPETITION_IDS.has(slug)) {
    res.status(400).json({ error: 'Unsupported league.', fixtures: [] });
    return;
  }

  const mode: 'live' | 'upcoming' | 'completed' | 'all' =
    statusParam === 'live'
      ? 'live'
      : statusParam === 'completed'
      ? 'completed'
      : statusParam === 'all'
      ? 'all'
      : 'upcoming';

  const result = await fetchLeagueFixtures(slug, mode, dateParam);
  res.status(result.ok ? 200 : result.statusCode).json({
    provider: '365scores',
    leagueId: slug,
    timezone: EAT_TIMEZONE,
    cached: result.cached,
    seasonLabel: result.seasonLabel || '2026-27',
    fixtures: result.fixtures,
    ...(result.error ? { error: result.error } : {}),
  });
});

app.get('/api/football/standings', async (req, res) => {
  const slug = resolveLeagueId(req.query.leagueId);
  if (!ALLOWED_COMPETITION_IDS.has(slug)) {
    res.status(400).json({ error: 'Unsupported league.', standings: [], groups: [] });
    return;
  }
  const result = await fetchStandings(slug);
  res.status(result.ok ? 200 : result.statusCode).json({
    provider: '365scores',
    leagueId: slug,
    leagueName: result.leagueName,
    seasonLabel: result.seasonLabel,
    cached: result.cached,
    groups: result.groups,
    standings: result.standings,
    ...(result.error ? { error: result.error } : {}),
  });
});

app.get('/api/football/summary', async (req, res) => {
  const slug = resolveLeagueId(req.query.leagueId);
  const eventId = typeof req.query.event === 'string' ? req.query.event.trim() : '';
  const result = await fetchMatchSummary(slug, eventId);
  res.status(result.ok ? 200 : result.statusCode).json({
    provider: '365scores',
    cached: result.cached,
    summary: result.data,
    ...(result.error ? { error: result.error } : {}),
  });
});

app.get('/api/football/leaders', async (req, res) => {
  const slug = resolveLeagueId(req.query.leagueId);
  if (!ALLOWED_COMPETITION_IDS.has(slug)) {
    res.status(400).json({ error: 'Unsupported league.', scorers: [], assists: [] });
    return;
  }
  const result = await fetchLeaders(slug);
  res.status(result.ok ? 200 : result.statusCode).json({
    provider: '365scores',
    leagueId: slug,
    cached: result.cached,
    scorers: result.scorers,
    assists: result.assists,
    ...(result.error ? { error: result.error } : {}),
  });
});

app.get('/api/football/teams', async (req, res) => {
  const slug = resolveLeagueId(req.query.leagueId);
  if (!ALLOWED_COMPETITION_IDS.has(slug)) {
    res.status(400).json({ error: 'Unsupported league.', teams: [] });
    return;
  }
  const result = await fetchTeams(slug);
  res.status(result.ok ? 200 : result.statusCode).json({
    provider: '365scores',
    leagueId: slug,
    cached: result.cached,
    teams: result.teams,
    ...(result.error ? { error: result.error } : {}),
  });
});

// Protected Authorized TV Channel Access
app.get('/api/tv-channels/:channelId', attachOptionalUser, (req: AuthReq, res) => {
  const ch = store.tvChannels.find((c) => c.id === req.params.channelId && c.active);
  if (!ch) {
    res.status(404).json({ error: 'Authorized TV channel not found or currently inactive.' });
    return;
  }
  if (ch.accessTier === 'premium') {
    const u = req.authUser;
    if (!u) {
      res.status(401).json({ error: 'Sign in with an active Premium subscription to watch this authorized channel.' });
      return;
    }
    if (u.status === 'suspended') {
      res.status(403).json({ error: 'Account suspended.' });
      return;
    }
    const isPrivileged = u.role === 'admin' || u.role === 'owner';
    if (!isPrivileged && computeSubscriptionStatus(u) !== 'active') {
      res.status(403).json({ error: 'Active Premium subscription required to access this channel.' });
      return;
    }
  }
  if (!ch.streamUrl) {
    res.status(404).json({ error: 'No authorized broadcast URL has been attached to this channel yet.' });
    return;
  }
  res.json({
    channelId: ch.id,
    name: ch.name,
    streamType: ch.streamType,
    streamUrl: ch.streamUrl,
    authorizedSourceNote: ch.broadcasterNote || 'Authorized Broadcast Channel',
    accessTier: ch.accessTier,
  });
});

// Owner Setup Status
app.get('/api/auth/setup-status', (_req, res) => {
  const hasOwner = store.users.some((u) => u.role === 'owner');
  res.json({
    hasOwner,
    usingEnvPasscode: Boolean(process.env.ADMIN_PASSCODE?.trim()),
  });
});

// User Registration
const registerSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email().max(160),
  phone: z.string().max(30).optional().default(''),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
});

app.post('/api/auth/register', (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration details.' });
    return;
  }
  const email = parsed.data.email.trim().toLowerCase();
  if (store.users.some((u) => u.email.toLowerCase() === email)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }
  const { salt, hash } = hashPassword(parsed.data.password);
  const user: StoredUser = {
    id: crypto.randomUUID(),
    name: parsed.data.name.trim(),
    email,
    phone: parsed.data.phone.trim(),
    salt,
    passwordHash: hash,
    role: 'user',
    status: 'active',
    subscriptionExpiresAt: null,
    activePackageName: null,
    createdAt: new Date().toISOString(),
  };
  store.users.unshift(user);
  pushNotification(user.id, 'Account Created', 'Welcome to STARNIBO FOOTBALL TV. Browse free live matches or upgrade for premium coverage.', 'announcement');
  saveStore(store);
  res.status(201).json({ token: signToken(user.id), user: toPublicUser(user) });
});

// First-Run Platform Owner Claim (restricted to the authorized owner email; no hardcoded password)
app.post('/api/admin/claim-owner', (req, res) => {
  if (store.users.some((u) => u.role === 'owner')) {
    res.status(409).json({ error: 'Platform owner account is already configured. Please sign in.' });
    return;
  }
  const schema = z.object({
    name: z.string().min(2).max(80),
    email: z.string().email().max(160),
    password: z.string().min(10, 'Owner password must be at least 10 characters.').max(128),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid owner details.' });
    return;
  }
  const email = parsed.data.email.trim().toLowerCase();
  if (email !== AUTHORIZED_OWNER_EMAIL) {
    res.status(403).json({
      error: 'Only the authorized platform owner account can complete initial administrator setup.',
    });
    return;
  }

  const existing = store.users.find((u) => u.email.toLowerCase() === email);
  if (existing) {
    // Allow promoting the authorized owner's existing account ONLY if they verify their current password
    const candidate = hashPassword(parsed.data.password, existing.salt);
    if (!safeEqual(candidate.hash, existing.passwordHash)) {
      res.status(401).json({
        error: 'An account with this email already exists. Enter its current password to verify ownership.',
      });
      return;
    }
    existing.role = 'owner';
    existing.name = parsed.data.name.trim() || existing.name;
    existing.status = 'active';
    saveStore(store);
    res.status(200).json({ token: signToken(existing.id), user: toPublicUser(existing) });
    return;
  }

  const { salt, hash } = hashPassword(parsed.data.password);
  const owner: StoredUser = {
    id: crypto.randomUUID(),
    name: parsed.data.name.trim(),
    email,
    phone: '',
    salt,
    passwordHash: hash,
    role: 'owner',
    status: 'active',
    subscriptionExpiresAt: null,
    activePackageName: null,
    createdAt: new Date().toISOString(),
  };
  store.users.unshift(owner);
  saveStore(store);
  res.status(201).json({ token: signToken(owner.id), user: toPublicUser(owner) });
});

// Login
const loginSchema = z.object({
  email: z.string().email().max(160),
  password: z.string().min(1).max(128),
});

app.post('/api/auth/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Enter a valid email and password.' });
    return;
  }
  const email = parsed.data.email.trim().toLowerCase();
  const envPass = process.env.ADMIN_PASSCODE?.trim();

  let user = store.users.find((u) => u.email.toLowerCase() === email);

  // Optional ADMIN_PASSCODE override for owner bootstrap
  if (envPass && safeEqual(parsed.data.password, envPass)) {
    if (!user) {
      const { salt, hash } = hashPassword(crypto.randomBytes(24).toString('hex'));
      user = {
        id: crypto.randomUUID(),
        name: 'Platform Owner',
        email,
        phone: '',
        salt,
        passwordHash: hash,
        role: 'owner',
        status: 'active',
        subscriptionExpiresAt: null,
        activePackageName: null,
        createdAt: new Date().toISOString(),
      };
      store.users.unshift(user);
      saveStore(store);
    }
    res.json({ token: signToken(user.id), user: toPublicUser(user) });
    return;
  }

  if (!user) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  if (user.status === 'suspended') {
    res.status(403).json({ error: 'This account is suspended. Please contact support.' });
    return;
  }
  const candidate = hashPassword(parsed.data.password, user.salt);
  if (!safeEqual(candidate.hash, user.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  res.json({ token: signToken(user.id), user: toPublicUser(user) });
});

app.post('/api/auth/reset-request', (req, res) => {
  const schema = z.object({ email: z.string().email().max(160) });
  if (!schema.safeParse(req.body).success) {
    res.status(400).json({ error: 'Enter a valid email address.' });
    return;
  }
  res.json({
    message:
      'Password reset emails are dispatched automatically when Firebase Authentication is connected in your deployment.',
  });
});

app.get('/api/auth/me', requireUser, (req: AuthReq, res) => {
  const u = req.authUser!;
  const myPayments = store.payments.filter((p) => p.userId === u.id).slice(0, 25);
  const myNotifications = store.notifications
    .filter((n) => n.userId === 'all' || n.userId === u.id)
    .slice(0, 25);
  res.json({ user: toPublicUser(u), payments: myPayments, notifications: myNotifications });
});

app.patch('/api/auth/profile', requireUser, (req: AuthReq, res) => {
  const schema = z.object({
    name: z.string().min(2).max(80).optional(),
    phone: z.string().max(30).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid profile details.' });
    return;
  }
  const u = req.authUser!;
  if (parsed.data.name) u.name = parsed.data.name.trim();
  if (parsed.data.phone !== undefined) u.phone = parsed.data.phone.trim();
  saveStore(store);
  res.json({ user: toPublicUser(u) });
});

// PROTECTED AUTHORIZED STREAM ACCESS
app.get('/api/streams/:matchId', attachOptionalUser, (req: AuthReq, res) => {
  const match = store.matches.find((m) => m.id === req.params.matchId);
  if (!match) {
    res.status(404).json({ error: 'Match not found.' });
    return;
  }

  if (match.accessTier === 'premium') {
    const u = req.authUser;
    if (!u) {
      res.status(401).json({ error: 'Sign in with an active Premium subscription to watch this match.' });
      return;
    }
    if (u.status === 'suspended') {
      res.status(403).json({ error: 'Account suspended.' });
      return;
    }
    const isPrivileged = u.role === 'admin' || u.role === 'owner';
    const subActive = computeSubscriptionStatus(u) === 'active';
    if (!isPrivileged && !subActive) {
      res.status(403).json({
        error: 'Active Premium subscription required. Subscribe via Mixx by Yas, M-Pesa, Airtel Money, or HaloPesa.',
      });
      return;
    }
  }

  if (!match.streamUrl || !match.streamType) {
    res.status(404).json({
      error: 'No authorized broadcast source has been attached to this match yet. Administrators can add one in the Admin Dashboard.',
    });
    return;
  }

  res.json({
    matchId: match.id,
    streamType: match.streamType,
    streamUrl: match.streamUrl,
    authorizedSourceNote: match.authorizedSourceNote || match.broadcasterNote,
    accessTier: match.accessTier,
  });
});

// Submit Mobile-Money Payment Reference (Never auto-confirms)
const paymentSchema = z.object({
  packageId: z.string().min(1).max(128),
  provider: z.enum(['Mixx by Yas', 'M-Pesa', 'Airtel Money', 'HaloPesa']),
  senderPhone: z.string().min(6).max(30),
  reference: z.string().min(4, 'Enter a valid transaction reference ID.').max(80),
});

app.post('/api/payments/submit', requireUser, (req: AuthReq, res) => {
  const parsed = paymentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid payment submission.' });
    return;
  }
  const pkg = store.packages.find((p) => p.id === parsed.data.packageId && p.active);
  if (!pkg) {
    res.status(404).json({ error: 'Selected subscription package is unavailable.' });
    return;
  }
  const refNorm = parsed.data.reference.trim().toUpperCase();
  if (store.payments.some((p) => p.reference.toUpperCase() === refNorm)) {
    res.status(409).json({ error: 'This transaction reference has already been submitted.' });
    return;
  }

  const u = req.authUser!;
  const payment: StoredPayment = {
    id: crypto.randomUUID(),
    userId: u.id,
    userName: u.name,
    userEmail: u.email,
    packageId: pkg.id,
    packageName: pkg.name,
    durationDays: pkg.durationDays,
    amountTzs: pkg.priceTzs,
    provider: parsed.data.provider,
    senderPhone: parsed.data.senderPhone.trim(),
    reference: refNorm,
    status: 'pending',
    adminNote: '',
    createdAt: new Date().toISOString(),
    verifiedAt: null,
    verifiedBy: null,
  };
  store.payments.unshift(payment);
  pushNotification(
    u.id,
    'Payment Submitted for Verification',
    `Reference ${payment.reference} (${payment.provider}, TZS ${payment.amountTzs.toLocaleString()}) is awaiting administrator verification.`,
    'payment'
  );
  saveStore(store);
  res.status(201).json(payment);
});

// ADMIN ROUTES
app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  const activeSubscribers = store.users.filter((u) => computeSubscriptionStatus(u) === 'active').length;
  const approved = store.payments.filter((p) => p.status === 'approved');
  const approvedRevenueTzs = approved.reduce((sum, p) => sum + p.amountTzs, 0);
  const providers: PaymentProvider[] = ['Mixx by Yas', 'M-Pesa', 'Airtel Money', 'HaloPesa'];
  const revenueByProvider = providers.map((provider) => {
    const list = approved.filter((p) => p.provider === provider);
    return {
      provider,
      amountTzs: list.reduce((sum, p) => sum + p.amountTzs, 0),
      count: list.length,
    };
  });

  res.json({
    stats: {
      totalUsers: store.users.length,
      activeSubscribers,
      pendingPayments: store.payments.filter((p) => p.status === 'pending').length,
      approvedRevenueTzs,
      liveMatches: store.matches.filter((m) => m.status === 'live').length,
      revenueByProvider,
    },
    leagues: store.leagues,
    matches: store.matches.map(toAdminMatch),
    tvChannels: store.tvChannels,
    news: store.news,
    users: store.users.map(toPublicUser),
    packages: store.packages,
    payments: store.payments,
    ads: store.ads,
    notifications: store.notifications.slice(0, 60),
    settings: store.settings,
  });
});

// Admin: Leagues
const leagueSchema = z.object({
  name: z.string().min(2).max(100),
  region: z.enum(['Tanzania', 'Africa', 'Europe', 'Worldwide']),
  country: z.string().max(60).optional().default(''),
  logoUrl: z.string().max(400).optional().default(''),
  active: z.boolean().optional().default(true),
});

app.post('/api/admin/leagues', requireAdmin, (req, res) => {
  const parsed = leagueSchema.safeParse(req.body);
  if (!parsed.success || !isSafeHttpUrl(parsed.data.logoUrl)) {
    res.status(400).json({ error: 'Invalid league details or logo URL.' });
    return;
  }
  const league: StoredLeague = {
    id: `lg-${crypto.randomUUID().slice(0, 8)}`,
    ...parsed.data,
  };
  store.leagues.push(league);
  saveStore(store);
  res.status(201).json(league);
});

app.patch('/api/admin/leagues/:id', requireAdmin, (req, res) => {
  const league = store.leagues.find((l) => l.id === req.params.id);
  if (!league) {
    res.status(404).json({ error: 'League not found.' });
    return;
  }
  const parsed = leagueSchema.partial().safeParse(req.body);
  if (!parsed.success || (parsed.data.logoUrl !== undefined && !isSafeHttpUrl(parsed.data.logoUrl))) {
    res.status(400).json({ error: 'Invalid league update.' });
    return;
  }
  Object.assign(league, parsed.data);
  saveStore(store);
  res.json(league);
});

app.delete('/api/admin/leagues/:id', requireAdmin, (req, res) => {
  store.leagues = store.leagues.filter((l) => l.id !== req.params.id);
  saveStore(store);
  res.json({ deleted: true });
});

// Admin: Matches & Authorized Streams
const matchSchema = z.object({
  matchName: z.string().min(2).max(140).optional(),
  leagueId: z.string().min(1).max(128),
  homeTeam: z.string().min(2).max(80),
  homeLogo: z.string().max(400).optional().default(''),
  awayTeam: z.string().min(2).max(80),
  awayLogo: z.string().max(400).optional().default(''),
  kickoffAt: z.string().min(4).max(60),
  venue: z.string().max(120).optional().default(''),
  status: z.enum(['upcoming', 'live', 'ended']).default('upcoming'),
  homeScore: z.number().int().min(0).max(99).optional().default(0),
  awayScore: z.number().int().min(0).max(99).optional().default(0),
  accessTier: z.enum(['free', 'premium']).default('free'),
  featured: z.boolean().optional().default(false),
  streamType: z.enum(['hls', 'dash', 'embed']).nullable().optional().default(null),
  streamUrl: z.string().max(600).optional().default(''),
  broadcasterNote: z.string().max(200).optional().default(''),
  authorizedSourceNote: z.string().max(200).optional().default(''),
});

app.post('/api/admin/matches', requireAdmin, (req, res) => {
  const parsed = matchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid match details.' });
    return;
  }
  const urlCheck = validateStreamUrlServer(parsed.data.streamUrl, parsed.data.streamType);
  if (!urlCheck.ok) {
    res.status(400).json({ error: urlCheck.error });
    return;
  }
  if (!isSafeHttpUrl(parsed.data.homeLogo) || !isSafeHttpUrl(parsed.data.awayLogo)) {
    res.status(400).json({ error: 'Logo URLs must use https:// or http://.' });
    return;
  }
  const resolvedStreamType = urlCheck.url ? parsed.data.streamType || 'hls' : null;
  const match: StoredMatch = {
    id: `m-${crypto.randomUUID().slice(0, 8)}`,
    ...parsed.data,
    matchName: parsed.data.matchName?.trim() || `${parsed.data.homeTeam.trim()} vs ${parsed.data.awayTeam.trim()}`,
    streamUrl: urlCheck.url,
    streamType: resolvedStreamType,
    broadcasterNote:
      parsed.data.broadcasterNote?.trim() ||
      parsed.data.authorizedSourceNote?.trim() ||
      (urlCheck.url ? `Authorized ${(resolvedStreamType || 'hls').toUpperCase()} stream configured` : 'Authorized stream URL pending admin setup'),
    updatedAt: new Date().toISOString(),
  };
  store.matches.unshift(match);
  if (match.status === 'live') {
    pushNotification(
      'all',
      `LIVE NOW: ${match.matchName || `${match.homeTeam} vs ${match.awayTeam}`}`,
      `Watch ${match.accessTier === 'premium' ? 'Premium' : 'Free'} authorized coverage now.`,
      'stream'
    );
  }
  saveStore(store);
  res.status(201).json(toAdminMatch(match));
});

app.patch('/api/admin/matches/:id', requireAdmin, (req, res) => {
  const match = store.matches.find((m) => m.id === req.params.id);
  if (!match) {
    res.status(404).json({ error: 'Match not found.' });
    return;
  }
  const parsed = matchSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid match update.' });
    return;
  }
  const nextType = parsed.data.streamType !== undefined ? parsed.data.streamType : match.streamType;
  if (parsed.data.streamUrl !== undefined) {
    const urlCheck = validateStreamUrlServer(parsed.data.streamUrl, nextType);
    if (!urlCheck.ok) {
      res.status(400).json({ error: urlCheck.error });
      return;
    }
    parsed.data.streamUrl = urlCheck.url;
  }
  if (parsed.data.homeLogo !== undefined && !isSafeHttpUrl(parsed.data.homeLogo)) {
    res.status(400).json({ error: 'Home logo URL must use https:// or http://.' });
    return;
  }
  if (parsed.data.awayLogo !== undefined && !isSafeHttpUrl(parsed.data.awayLogo)) {
    res.status(400).json({ error: 'Away logo URL must use https:// or http://.' });
    return;
  }
  const wasLive = match.status === 'live';
  Object.assign(match, parsed.data);
  if (!match.matchName) match.matchName = `${match.homeTeam} vs ${match.awayTeam}`;
  if (!match.streamUrl) {
    match.streamType = null;
  } else if (!match.streamType) {
    match.streamType = 'hls';
  }
  match.updatedAt = new Date().toISOString();
  if (!wasLive && match.status === 'live') {
    pushNotification(
      'all',
      `LIVE NOW: ${match.matchName}`,
      `${match.accessTier === 'premium' ? 'Premium' : 'Free'} broadcast is now live.`,
      'stream'
    );
  }
  saveStore(store);
  res.json(toAdminMatch(match));
});

app.delete('/api/admin/matches/:id', requireAdmin, (req, res) => {
  store.matches = store.matches.filter((m) => m.id !== req.params.id);
  saveStore(store);
  res.json({ deleted: true });
});

// Dedicated Stream Management CRUD APIs
const streamSourceSchema = z.object({
  matchName: z.string().min(2, 'Match name is required.').max(140),
  homeTeam: z.string().min(2, 'Home team is required.').max(80),
  awayTeam: z.string().min(2, 'Away team is required.').max(80),
  leagueId: z.string().min(1, 'Select a league.').max(128),
  streamUrl: z.string().max(600).default(''),
  streamType: z.enum(['hls', 'dash', 'embed']).nullable().default('hls'),
  accessTier: z.enum(['free', 'premium']).default('free'),
  status: z.enum(['upcoming', 'live', 'ended']).default('upcoming'),
  venue: z.string().max(120).optional().default(''),
  kickoffAt: z.string().max(60).optional(),
  authorizedSourceNote: z.string().max(200).optional().default(''),
  featured: z.boolean().optional().default(false),
});

app.get('/api/admin/streams', requireAdmin, (_req, res) => {
  res.json({ streams: store.matches.map(toAdminMatch) });
});

app.post('/api/admin/streams', requireAdmin, (req, res) => {
  const parsed = streamSourceSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid stream source details.' });
    return;
  }
  const leagueExists = store.leagues.some((l) => l.id === parsed.data.leagueId);
  if (!leagueExists) {
    res.status(400).json({ error: 'Selected league does not exist.' });
    return;
  }
  const urlCheck = validateStreamUrlServer(parsed.data.streamUrl, parsed.data.streamType);
  if (!urlCheck.ok) {
    res.status(400).json({ error: urlCheck.error });
    return;
  }
  if (parsed.data.status === 'live' && !urlCheck.url) {
    res.status(400).json({ error: 'Add a valid authorized streaming URL before setting stream status to LIVE.' });
    return;
  }

  const resolvedType = urlCheck.url ? parsed.data.streamType || 'hls' : null;
  const match: StoredMatch = {
    id: `m-${crypto.randomUUID().slice(0, 8)}`,
    matchName: parsed.data.matchName.trim(),
    leagueId: parsed.data.leagueId,
    homeTeam: parsed.data.homeTeam.trim(),
    homeLogo: '',
    awayTeam: parsed.data.awayTeam.trim(),
    awayLogo: '',
    kickoffAt: parsed.data.kickoffAt ? new Date(parsed.data.kickoffAt).toISOString() : new Date().toISOString(),
    venue: parsed.data.venue?.trim() || '',
    status: parsed.data.status,
    homeScore: 0,
    awayScore: 0,
    accessTier: parsed.data.accessTier,
    featured: Boolean(parsed.data.featured),
    streamType: resolvedType,
    streamUrl: urlCheck.url,
    broadcasterNote:
      parsed.data.authorizedSourceNote?.trim() ||
      (urlCheck.url ? `Authorized ${(resolvedType || 'hls').toUpperCase()} stream configured` : 'Authorized stream URL pending admin setup'),
    authorizedSourceNote: parsed.data.authorizedSourceNote?.trim() || '',
    updatedAt: new Date().toISOString(),
  };

  store.matches.unshift(match);
  if (match.status === 'live') {
    pushNotification(
      'all',
      `LIVE NOW: ${match.matchName}`,
      `${match.accessTier === 'premium' ? 'Premium' : 'Free'} authorized broadcast is now live.`,
      'stream'
    );
  }
  saveStore(store);
  res.status(201).json(toAdminMatch(match));
});

app.patch('/api/admin/streams/:id', requireAdmin, (req, res) => {
  const match = store.matches.find((m) => m.id === req.params.id);
  if (!match) {
    res.status(404).json({ error: 'Stream entry not found.' });
    return;
  }
  const parsed = streamSourceSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid stream update.' });
    return;
  }
  if (parsed.data.leagueId && !store.leagues.some((l) => l.id === parsed.data.leagueId)) {
    res.status(400).json({ error: 'Selected league does not exist.' });
    return;
  }
  const nextType = parsed.data.streamType !== undefined ? parsed.data.streamType : match.streamType;
  let nextUrl = match.streamUrl;
  if (parsed.data.streamUrl !== undefined) {
    const urlCheck = validateStreamUrlServer(parsed.data.streamUrl, nextType);
    if (!urlCheck.ok) {
      res.status(400).json({ error: urlCheck.error });
      return;
    }
    nextUrl = urlCheck.url;
  }
  const nextStatus = parsed.data.status ?? match.status;
  if (nextStatus === 'live' && !nextUrl) {
    res.status(400).json({ error: 'Add a valid authorized streaming URL before setting stream status to LIVE.' });
    return;
  }

  const wasLive = match.status === 'live';
  if (parsed.data.matchName !== undefined) match.matchName = parsed.data.matchName.trim();
  if (parsed.data.homeTeam !== undefined) match.homeTeam = parsed.data.homeTeam.trim();
  if (parsed.data.awayTeam !== undefined) match.awayTeam = parsed.data.awayTeam.trim();
  if (parsed.data.leagueId !== undefined) match.leagueId = parsed.data.leagueId;
  if (parsed.data.venue !== undefined) match.venue = parsed.data.venue.trim();
  if (parsed.data.kickoffAt) {
    const d = new Date(parsed.data.kickoffAt);
    if (!Number.isNaN(d.getTime())) match.kickoffAt = d.toISOString();
  }
  if (parsed.data.accessTier !== undefined) match.accessTier = parsed.data.accessTier;
  if (parsed.data.status !== undefined) match.status = parsed.data.status;
  if (parsed.data.featured !== undefined) match.featured = parsed.data.featured;
  if (parsed.data.authorizedSourceNote !== undefined) {
    match.authorizedSourceNote = parsed.data.authorizedSourceNote.trim();
  }
  match.streamUrl = nextUrl;
  match.streamType = nextUrl ? (nextType || 'hls') : null;
  match.broadcasterNote =
    match.authorizedSourceNote ||
    (nextUrl ? `Authorized ${(match.streamType || 'hls').toUpperCase()} stream configured` : 'Authorized stream URL pending admin setup');
  match.updatedAt = new Date().toISOString();

  if (!wasLive && match.status === 'live') {
    pushNotification(
      'all',
      `LIVE NOW: ${match.matchName || `${match.homeTeam} vs ${match.awayTeam}`}`,
      `${match.accessTier === 'premium' ? 'Premium' : 'Free'} broadcast is now live.`,
      'stream'
    );
  }
  saveStore(store);
  res.json(toAdminMatch(match));
});

app.post('/api/admin/streams/:id/activate', requireAdmin, (req, res) => {
  const match = store.matches.find((m) => m.id === req.params.id);
  if (!match) {
    res.status(404).json({ error: 'Stream entry not found.' });
    return;
  }
  if (!match.streamUrl || !match.streamType) {
    res.status(400).json({ error: 'Cannot activate: attach a valid authorized streaming URL first.' });
    return;
  }
  const urlCheck = validateStreamUrlServer(match.streamUrl, match.streamType);
  if (!urlCheck.ok) {
    res.status(400).json({ error: urlCheck.error });
    return;
  }
  match.status = 'live';
  match.updatedAt = new Date().toISOString();
  pushNotification(
    'all',
    `LIVE NOW: ${match.matchName || `${match.homeTeam} vs ${match.awayTeam}`}`,
    `${match.accessTier === 'premium' ? 'Premium' : 'Free'} authorized broadcast is now live.`,
    'stream'
  );
  saveStore(store);
  res.json(toAdminMatch(match));
});

app.delete('/api/admin/streams/:id', requireAdmin, (req, res) => {
  const match = store.matches.find((m) => m.id === req.params.id);
  if (!match) {
    res.status(404).json({ error: 'Stream entry not found.' });
    return;
  }
  if (req.query.mode === 'clear') {
    match.streamUrl = '';
    match.streamType = null;
    match.authorizedSourceNote = '';
    match.broadcasterNote = 'Authorized stream URL removed by administrator';
    if (match.status === 'live') match.status = 'upcoming';
    match.updatedAt = new Date().toISOString();
    saveStore(store);
    res.json({ deleted: false, cleared: true, match: toAdminMatch(match) });
    return;
  }
  store.matches = store.matches.filter((m) => m.id !== req.params.id);
  saveStore(store);
  res.json({ deleted: true });
});

// Admin: Verify / Reject Payments
app.post('/api/admin/payments/:id/approve', requireAdmin, (req: AuthReq, res) => {
  const payment = store.payments.find((p) => p.id === req.params.id);
  if (!payment) {
    res.status(404).json({ error: 'Payment record not found.' });
    return;
  }
  if (payment.status === 'approved') {
    res.status(400).json({ error: 'Payment is already approved.' });
    return;
  }
  const user = store.users.find((u) => u.id === payment.userId);
  if (!user) {
    res.status(404).json({ error: 'Associated user account not found.' });
    return;
  }

  const now = Date.now();
  const currentExp = user.subscriptionExpiresAt ? Date.parse(user.subscriptionExpiresAt) : 0;
  const base = currentExp > now ? currentExp : now;
  const newExp = new Date(base + payment.durationDays * 24 * 60 * 60 * 1000).toISOString();

  user.subscriptionExpiresAt = newExp;
  user.activePackageName = payment.packageName;
  payment.status = 'approved';
  payment.verifiedAt = new Date().toISOString();
  payment.verifiedBy = req.authUser?.email || 'admin';
  payment.adminNote = typeof req.body?.note === 'string' ? req.body.note.slice(0, 200) : 'Verified by administrator';

  pushNotification(
    user.id,
    'Payment Approved — Premium Active',
    `${payment.packageName} activated via ${payment.provider} (${payment.reference}). Expires ${new Date(newExp).toLocaleDateString()}.`,
    'subscription'
  );
  saveStore(store);
  res.json({ payment, user: toPublicUser(user) });
});

app.post('/api/admin/payments/:id/reject', requireAdmin, (req: AuthReq, res) => {
  const payment = store.payments.find((p) => p.id === req.params.id);
  if (!payment) {
    res.status(404).json({ error: 'Payment record not found.' });
    return;
  }
  payment.status = 'rejected';
  payment.verifiedAt = new Date().toISOString();
  payment.verifiedBy = req.authUser?.email || 'admin';
  payment.adminNote =
    typeof req.body?.note === 'string' && req.body.note.trim()
      ? req.body.note.trim().slice(0, 200)
      : 'Transaction reference could not be verified.';

  pushNotification(
    payment.userId,
    'Payment Verification Failed',
    `Reference ${payment.reference} was rejected: ${payment.adminNote}`,
    'payment'
  );
  saveStore(store);
  res.json({ payment });
});

// Admin: Users & Access Management
app.patch('/api/admin/users/:id', requireAdmin, (req: AuthReq, res) => {
  const target = store.users.find((u) => u.id === req.params.id);
  if (!target) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  const schema = z.object({
    status: z.enum(['active', 'suspended']).optional(),
    grantDays: z.number().int().min(1).max(365).optional(),
    revokePremium: z.boolean().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid user update.' });
    return;
  }
  if (target.role === 'owner' && parsed.data.status === 'suspended') {
    res.status(400).json({ error: 'The platform owner account cannot be suspended.' });
    return;
  }
  if (parsed.data.status) target.status = parsed.data.status;
  if (parsed.data.grantDays) {
    const base =
      target.subscriptionExpiresAt && Date.parse(target.subscriptionExpiresAt) > Date.now()
        ? Date.parse(target.subscriptionExpiresAt)
        : Date.now();
    target.subscriptionExpiresAt = new Date(base + parsed.data.grantDays * 86400000).toISOString();
    target.activePackageName = `Admin Grant (${parsed.data.grantDays}d)`;
    pushNotification(
      target.id,
      'Premium Access Granted',
      `An administrator activated ${parsed.data.grantDays} days of Premium access on your account.`,
      'subscription'
    );
  }
  if (parsed.data.revokePremium) {
    target.subscriptionExpiresAt = null;
    target.activePackageName = null;
  }
  saveStore(store);
  res.json(toPublicUser(target));
});

// Owner-Only: Assign or remove administrator role
app.patch('/api/owner/users/:id/role', requireOwner, (req: AuthReq, res) => {
  const target = store.users.find((u) => u.id === req.params.id);
  if (!target) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  if (target.role === 'owner') {
    res.status(400).json({ error: 'Cannot alter the platform owner role.' });
    return;
  }
  const roleSchema = z.object({ role: z.enum(['user', 'admin']) });
  const parsed = roleSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid role.' });
    return;
  }
  target.role = parsed.data.role;
  saveStore(store);
  res.json(toPublicUser(target));
});

// Admin: Subscription Packages
const pkgSchema = z.object({
  name: z.string().min(2).max(80),
  durationDays: z.number().int().min(1).max(365),
  priceTzs: z.number().int().min(100).max(50000000),
  features: z.array(z.string().max(160)).max(8).default([]),
  active: z.boolean().default(true),
});

app.post('/api/admin/packages', requireAdmin, (req, res) => {
  const parsed = pkgSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid package data.' });
    return;
  }
  const pkg: StoredPackage = { id: `pkg-${crypto.randomUUID().slice(0, 8)}`, ...parsed.data };
  store.packages.push(pkg);
  saveStore(store);
  res.status(201).json(pkg);
});

app.patch('/api/admin/packages/:id', requireAdmin, (req, res) => {
  const pkg = store.packages.find((p) => p.id === req.params.id);
  if (!pkg) {
    res.status(404).json({ error: 'Package not found.' });
    return;
  }
  const parsed = pkgSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid package update.' });
    return;
  }
  Object.assign(pkg, parsed.data);
  saveStore(store);
  res.json(pkg);
});

app.delete('/api/admin/packages/:id', requireAdmin, (req, res) => {
  store.packages = store.packages.filter((p) => p.id !== req.params.id);
  saveStore(store);
  res.json({ deleted: true });
});

// Admin: Advertisements & Announcements
app.post('/api/admin/ads', requireAdmin, (req, res) => {
  const schema = z.object({
    title: z.string().min(2).max(100),
    subtitle: z.string().max(200).default(''),
    targetUrl: z.string().max(400).default(''),
    ctaLabel: z.string().max(40).default('Open'),
    active: z.boolean().default(true),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success || !isSafeHttpUrl(parsed.data.targetUrl)) {
    res.status(400).json({ error: 'Invalid advertisement data.' });
    return;
  }
  const ad: StoredAd = { id: `ad-${crypto.randomUUID().slice(0, 8)}`, ...parsed.data };
  store.ads.unshift(ad);
  saveStore(store);
  res.status(201).json(ad);
});

app.delete('/api/admin/ads/:id', requireAdmin, (req, res) => {
  store.ads = store.ads.filter((a) => a.id !== req.params.id);
  saveStore(store);
  res.json({ deleted: true });
});

app.post('/api/admin/notifications', requireAdmin, (req, res) => {
  const schema = z.object({
    title: z.string().min(2).max(120),
    message: z.string().min(2).max(320),
    category: z.enum(['match', 'stream', 'payment', 'subscription', 'announcement']).default('announcement'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid announcement.' });
    return;
  }
  pushNotification('all', parsed.data.title, parsed.data.message, parsed.data.category);
  saveStore(store);
  res.status(201).json(store.notifications[0]);
});

// Admin: Authorized TV Channels CRUD
const tvChannelSchema = z.object({
  name: z.string().min(2, 'Channel name is required.').max(80),
  logoUrl: z.string().max(400).optional().default(''),
  category: z.enum(['Tanzania', 'Africa', 'Europe', 'Sports']).default('Sports'),
  streamType: z.enum(['hls', 'dash', 'embed']).default('hls'),
  streamUrl: z.string().max(600).default(''),
  accessTier: z.enum(['free', 'premium']).default('free'),
  broadcasterNote: z.string().max(200).optional().default(''),
  active: z.boolean().default(true),
});

app.get('/api/admin/tv-channels', requireAdmin, (_req, res) => {
  res.json({ tvChannels: store.tvChannels });
});

app.post('/api/admin/tv-channels', requireAdmin, (req, res) => {
  const parsed = tvChannelSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid channel details.' });
    return;
  }
  if (!isSafeHttpUrl(parsed.data.logoUrl)) {
    res.status(400).json({ error: 'Logo URL must use https:// or http://.' });
    return;
  }
  const urlCheck = validateStreamUrlServer(parsed.data.streamUrl, parsed.data.streamType);
  if (!urlCheck.ok) {
    res.status(400).json({ error: urlCheck.error });
    return;
  }
  const now = new Date().toISOString();
  const channel: StoredTvChannel = {
    id: `ch-${crypto.randomUUID().slice(0, 8)}`,
    name: parsed.data.name.trim(),
    logoUrl: parsed.data.logoUrl.trim(),
    category: parsed.data.category,
    streamType: parsed.data.streamType,
    streamUrl: urlCheck.url,
    accessTier: parsed.data.accessTier,
    broadcasterNote: parsed.data.broadcasterNote.trim() || 'Authorized TV Broadcast',
    active: parsed.data.active,
    createdAt: now,
    updatedAt: now,
  };
  store.tvChannels.unshift(channel);
  saveStore(store);
  res.status(201).json(channel);
});

app.patch('/api/admin/tv-channels/:id', requireAdmin, (req, res) => {
  const ch = store.tvChannels.find((c) => c.id === req.params.id);
  if (!ch) {
    res.status(404).json({ error: 'TV channel not found.' });
    return;
  }
  const parsed = tvChannelSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid channel update.' });
    return;
  }
  if (parsed.data.logoUrl !== undefined && !isSafeHttpUrl(parsed.data.logoUrl)) {
    res.status(400).json({ error: 'Logo URL must use https:// or http://.' });
    return;
  }
  const nextType = parsed.data.streamType ?? ch.streamType;
  if (parsed.data.streamUrl !== undefined) {
    const urlCheck = validateStreamUrlServer(parsed.data.streamUrl, nextType);
    if (!urlCheck.ok) {
      res.status(400).json({ error: urlCheck.error });
      return;
    }
    ch.streamUrl = urlCheck.url;
  }
  if (parsed.data.name !== undefined) ch.name = parsed.data.name.trim();
  if (parsed.data.logoUrl !== undefined) ch.logoUrl = parsed.data.logoUrl.trim();
  if (parsed.data.category !== undefined) ch.category = parsed.data.category;
  if (parsed.data.streamType !== undefined) ch.streamType = parsed.data.streamType;
  if (parsed.data.accessTier !== undefined) ch.accessTier = parsed.data.accessTier;
  if (parsed.data.broadcasterNote !== undefined) ch.broadcasterNote = parsed.data.broadcasterNote.trim();
  if (parsed.data.active !== undefined) ch.active = parsed.data.active;
  ch.updatedAt = new Date().toISOString();
  saveStore(store);
  res.json(ch);
});

app.delete('/api/admin/tv-channels/:id', requireAdmin, (req, res) => {
  store.tvChannels = store.tvChannels.filter((c) => c.id !== req.params.id);
  saveStore(store);
  res.json({ deleted: true });
});

// Admin: Football News & App Content CRUD
const newsSchema = z.object({
  title: z.string().min(3, 'Headline is required.').max(140),
  summary: z.string().min(5, 'Summary is required.').max(600),
  region: z.enum(['Tanzania', 'Africa', 'Europe', 'Worldwide']).default('Tanzania'),
});

app.post('/api/admin/news', requireAdmin, (req, res) => {
  const parsed = newsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid news article.' });
    return;
  }
  const article: StoredNews = {
    id: `n-${crypto.randomUUID().slice(0, 8)}`,
    title: parsed.data.title.trim(),
    summary: parsed.data.summary.trim(),
    region: parsed.data.region,
    publishedAt: new Date().toISOString(),
  };
  store.news.unshift(article);
  saveStore(store);
  res.status(201).json(article);
});

app.patch('/api/admin/news/:id', requireAdmin, (req, res) => {
  const item = store.news.find((n) => n.id === req.params.id);
  if (!item) {
    res.status(404).json({ error: 'News article not found.' });
    return;
  }
  const parsed = newsSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid news update.' });
    return;
  }
  Object.assign(item, parsed.data);
  saveStore(store);
  res.json(item);
});

app.delete('/api/admin/news/:id', requireAdmin, (req, res) => {
  store.news = store.news.filter((n) => n.id !== req.params.id);
  saveStore(store);
  res.json({ deleted: true });
});

// Admin: Platform Settings & Tanzania Payment Numbers
app.patch('/api/admin/settings', requireAdmin, (req, res) => {
  const schema = z.object({
    platformName: z.string().min(2).max(80).optional(),
    tagline: z.string().max(100).optional(),
    logoUrl: z.string().max(400).optional(),
    contactEmail: z.string().max(160).optional(),
    contactPhone: z.string().max(40).optional(),
    contactWhatsapp: z.string().max(40).optional(),
    announcement: z.string().max(240).optional(),
    paymentNumbers: z
      .array(
        z.object({
          provider: z.enum(['Mixx by Yas', 'M-Pesa', 'Airtel Money', 'HaloPesa']),
          accountName: z.string().max(80),
          number: z.string().max(40),
          instructions: z.string().max(260),
          enabled: z.boolean(),
        })
      )
      .optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success || (parsed.data.logoUrl !== undefined && !isSafeHttpUrl(parsed.data.logoUrl))) {
    res.status(400).json({ error: 'Invalid settings update.' });
    return;
  }
  store.settings = { ...store.settings, ...parsed.data };
  saveStore(store);
  res.json(store.settings);
});

// Explicitly serve robots.txt and sitemap.xml with exact MIME types so SPA fallback never intercepts them
app.get('/robots.txt', (_req, res) => {
  const filePath = path.join(ROOT_DIR, IS_PROD ? 'dist' : 'public', 'robots.txt');
  res.type('text/plain; charset=utf-8').setHeader('Cache-Control', 'public, max-age=300');
  if (fs.existsSync(filePath)) {
    res.sendFile(filePath);
    return;
  }
  res.send(
    'User-agent: *\nAllow: /\nAllow: /api/bootstrap\nAllow: /api/football/\nDisallow: /api/\n\nSitemap: https://starnibotv.onrender.com/sitemap.xml\n'
  );
});

app.get('/sitemap.xml', (_req, res) => {
  const filePath = path.join(ROOT_DIR, IS_PROD ? 'dist' : 'public', 'sitemap.xml');
  res.type('application/xml; charset=utf-8').setHeader('Cache-Control', 'public, max-age=3600');
  if (fs.existsSync(filePath)) {
    res.sendFile(filePath);
    return;
  }
  res.send(
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>https://starnibotv.onrender.com/</loc>\n    <lastmod>2026-12-21</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>1.0</priority>\n  </url>\n</urlset>\n'
  );
});

async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`STARNIBO FOOTBALL TV server listening on http://localhost:${PORT}`);
  });
}

void startServer();
