import React, { useCallback, useEffect, useState } from 'react';
import { Check, Plus, Trash2, X } from 'lucide-react';
import {
  approvePayment,
  broadcastNotification,
  createAd,
  createLeague,
  createMatch,
  createPackage,
  deleteAd,
  deleteLeague,
  deleteMatch,
  deletePackage,
  fetchAdminOverview,
  fetchFootballStatus,
  rejectPayment,
  updateAdminUser,
  updateLeague,
  updateMatch,
  updateOwnerUserRole,
  updatePlatformSettings,
  type AdminOverviewPayload,
} from '../lib/api';
import type {
  FootballServiceStatus,
  LeagueRegion,
  PlatformSettings,
  StreamType,
  UserProfile,
} from '../types';
import { StreamManagementPanel } from './StreamManagementPanel';
import { TvChannelsAdminPanel } from './TvChannelsAdminPanel';
import { NewsAdminPanel } from './NewsAdminPanel';

interface AdminDashboardViewProps {
  token: string;
  currentUser: UserProfile;
  onDataChanged: () => void;
}

type AdminTab =
  | 'overview'
  | 'streams'
  | 'channels'
  | 'matches'
  | 'leagues'
  | 'content'
  | 'payments'
  | 'users'
  | 'business'
  | 'settings';

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  token,
  currentUser,
  onDataChanged,
}) => {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [data, setData] = useState<AdminOverviewPayload | null>(null);
  const [footballStatus, setFootballStatus] = useState<FootballServiceStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);

  // Match form
  const [mLeague, setMLeague] = useState('');
  const [mHome, setMHome] = useState('');
  const [mAway, setMAway] = useState('');
  const [mVenue, setMVenue] = useState('');
  const [mKickoff, setMKickoff] = useState(new Date(Date.now() + 3600000 * 3).toISOString().slice(0, 16));
  const [mTier, setMTier] = useState<'free' | 'premium'>('free');
  const [mStatus, setMStatus] = useState<'upcoming' | 'live' | 'ended'>('upcoming');
  const [mStreamType, setMStreamType] = useState<StreamType>('hls');
  const [mStreamUrl, setMStreamUrl] = useState('');
  const [mNote, setMNote] = useState('');

  // League form
  const [lName, setLName] = useState('');
  const [lRegion, setLRegion] = useState<LeagueRegion>('Tanzania');
  const [lCountry, setLCountry] = useState('Tanzania');
  const [lLogo, setLLogo] = useState('');

  // Package & Ad & Announcement forms
  const [pName, setPName] = useState('');
  const [pDays, setPDays] = useState(30);
  const [pPrice, setPPrice] = useState(25000);
  const [adTitle, setAdTitle] = useState('');
  const [adUrl, setAdUrl] = useState('');
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMsg, setNotifMsg] = useState('');

  // Settings draft
  const [settingsDraft, setSettingsDraft] = useState<PlatformSettings | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [res, apiStat] = await Promise.all([
        fetchAdminOverview(token),
        fetchFootballStatus().catch(() => null),
      ]);
      setData(res);
      if (apiStat) setFootballStatus(apiStat);
      setSettingsDraft(res.settings);
      if (!mLeague && res.leagues[0]) setMLeague(res.leagues[0].id);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Unable to load admin data.');
    } finally {
      setLoading(false);
    }
  }, [token, mLeague]);

  useEffect(() => {
    void load();
  }, [load]);

  const notify = async (text: string) => {
    setMsg(text);
    await load();
    onDataChanged();
  };

  if (loading && !data) {
    return <div className="p-8 text-sm text-[#8B9BB4]">Loading Admin Command Center...</div>;
  }
  if (!data) return null;

  const isOwner = currentUser.role === 'owner';

  return (
    <div className="space-y-6 animate-view-enter">
      <div>
        <h1 className="text-2xl font-semibold text-[#F5F8FA]">Admin Dashboard</h1>
        <p className="text-sm text-[#8B9BB4] mt-0.5">
          Full control over matches, authorized streams, leagues, Tanzania mobile-money verification, users, and platform settings.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#0B1220] border border-[#1C2940] w-fit max-w-full">
        {([
          ['overview', 'Overview'],
          ['streams', 'Stream Management'],
          ['channels', `Authorized TV Channels (${data.tvChannels?.length ?? 0})`],
          ['matches', 'Match Management'],
          ['leagues', 'League Management'],
          ['content', `News & Content (${data.news?.length ?? 0})`],
          ['users', 'User Management'],
          ['business', 'Subscription Management'],
          ['payments', `Payment Management (${data.stats.pendingPayments})`],
          ['settings', 'Platform Settings'],
        ] as Array<[AdminTab, string]>).map(([id, label]) => (
          <button
            key={id}
            onClick={() => { setTab(id); setMsg(null); }}
            className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${
              tab === id ? 'bg-[#111B30] text-[#00C853]' : 'text-[#8B9BB4] hover:text-[#F5F8FA]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {msg && (
        <div className="px-4 py-2.5 rounded-lg border border-[#1C2940] bg-[#111B30] text-xs text-[#00C853]">
          {msg}
        </div>
      )}

      {/* OVERVIEW */}
      {tab === 'overview' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Registered Users', value: String(data.stats.totalUsers) },
              { label: 'Active Subscribers', value: String(data.stats.activeSubscribers) },
              { label: 'Pending Payments', value: String(data.stats.pendingPayments) },
              { label: 'Approved Revenue', value: `TZS ${data.stats.approvedRevenueTzs.toLocaleString()}` },
            ].map((kpi) => (
              <div key={kpi.label} className="rounded-xl border border-[#1C2940] bg-[#0B1220] p-5">
                <div className="text-xs text-[#8B9BB4]">{kpi.label}</div>
                <div className="text-2xl font-bold font-mono tabular-nums text-[#F5F8FA] mt-1">{kpi.value}</div>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-[#1C2940] bg-[#0B1220] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#F5F8FA]">Live Football Data Feed</h2>
              <span className="text-xs font-mono font-semibold text-[#00C853]">
                FREE LIVE FEED · NO KEY REQUIRED
              </span>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-[#06090C] border border-[#1C2940]">
                <div className="text-[#8B9BB4]">Data Source</div>
                <div className="font-mono font-semibold text-[#F5F8FA] mt-1">
                  {footballStatus?.provider ?? '365Scores Free Public API'}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#06090C] border border-[#1C2940]">
                <div className="text-[#8B9BB4]">Active Season</div>
                <div className="font-mono font-semibold text-[#00C853] mt-1 tabular-nums">
                  {footballStatus?.seasonLabel ?? '2026-27'}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#06090C] border border-[#1C2940]">
                <div className="text-[#8B9BB4]">Tracked Leagues</div>
                <div className="font-mono font-semibold text-[#F5F8FA] mt-1 tabular-nums">
                  {footballStatus?.competitions.length ?? 8}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#06090C] border border-[#1C2940]">
                <div className="text-[#8B9BB4]">Timezone</div>
                <div className="font-mono font-semibold text-[#F5F8FA] mt-1">
                  {footballStatus?.timezone ?? 'Africa/Dar_es_Salaam'}
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[#1C2940] bg-[#0B1220] p-5">
            <h2 className="text-base font-semibold text-[#F5F8FA] mb-3">Revenue by Mobile-Money Network</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {data.stats.revenueByProvider.map((row) => (
                <div key={row.provider} className="p-4 rounded-lg bg-[#06090C] border border-[#1C2940]">
                  <div className="text-xs text-[#8B9BB4]">{row.provider}</div>
                  <div className="text-lg font-mono font-bold tabular-nums text-[#00C853] mt-1">
                    TZS {row.amountTzs.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-[#8B9BB4]">{row.count} approved payment(s)</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* STREAM MANAGEMENT */}
      {tab === 'streams' && (
        <StreamManagementPanel
          token={token}
          leagues={data.leagues}
          streams={data.matches}
          onChanged={notify}
        />
      )}

      {/* AUTHORIZED TV CHANNELS */}
      {tab === 'channels' && (
        <TvChannelsAdminPanel
          token={token}
          channels={data.tvChannels || []}
          onChanged={notify}
        />
      )}

      {/* APP CONTENT & NEWS */}
      {tab === 'content' && (
        <NewsAdminPanel
          token={token}
          news={data.news || []}
          onChanged={notify}
        />
      )}

      {/* MATCHES & STREAMS */}
      {tab === 'matches' && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void createMatch(token, {
                leagueId: mLeague,
                homeTeam: mHome,
                awayTeam: mAway,
                venue: mVenue,
                kickoffAt: new Date(mKickoff).toISOString(),
                accessTier: mTier,
                status: mStatus,
                streamType: mStreamUrl.trim() ? mStreamType : null,
                streamUrl: mStreamUrl.trim(),
                authorizedSourceNote: mNote.trim(),
                broadcasterNote: mNote.trim() || (mStreamUrl.trim() ? 'Authorized stream configured' : 'Stream pending'),
              }).then(() => {
                setMHome(''); setMAway(''); setMVenue(''); setMStreamUrl(''); setMNote('');
                return notify('Match created.');
              }).catch((err: unknown) => setMsg(err instanceof Error ? err.message : 'Error creating match.'));
            }}
            className="rounded-xl border border-[#1C2940] bg-[#0B1220] p-5 space-y-3"
          >
            <h2 className="text-base font-semibold text-[#F5F8FA]">Add Match &amp; Authorized Stream Source</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select value={mLeague} onChange={(e) => setMLeague(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA]">
                {data.leagues.map((l) => <option key={l.id} value={l.id}>{l.name} ({l.region})</option>)}
              </select>
              <input required placeholder="Home team" value={mHome} onChange={(e) => setMHome(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA]" />
              <input required placeholder="Away team" value={mAway} onChange={(e) => setMAway(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA]" />
              <input placeholder="Stadium / Venue" value={mVenue} onChange={(e) => setMVenue(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA]" />
              <input type="datetime-local" value={mKickoff} onChange={(e) => setMKickoff(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA]" />
              <div className="flex gap-2">
                <select value={mTier} onChange={(e) => setMTier(e.target.value as 'free' | 'premium')} className="flex-1 px-2.5 py-2 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA]">
                  <option value="free">FREE</option>
                  <option value="premium">PREMIUM</option>
                </select>
                <select value={mStatus} onChange={(e) => setMStatus(e.target.value as typeof mStatus)} className="flex-1 px-2.5 py-2 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA]">
                  <option value="upcoming">Upcoming</option>
                  <option value="live">Live</option>
                  <option value="ended">Ended</option>
                </select>
              </div>
              <select value={mStreamType} onChange={(e) => setMStreamType(e.target.value as StreamType)} className="px-3 py-2 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA]">
                <option value="hls">Authorized HLS (.m3u8)</option>
                <option value="dash">Authorized DASH (.mpd)</option>
                <option value="embed">Official Broadcaster Embed</option>
              </select>
              <input placeholder="Authorized Stream URL (https://...)" value={mStreamUrl} onChange={(e) => setMStreamUrl(e.target.value)} className="sm:col-span-2 px-3 py-2 text-sm font-mono rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA]" />
            </div>
            <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00C853] text-[#06090C] text-sm font-semibold cursor-pointer">
              <Plus className="w-4 h-4" /> Save Match
            </button>
          </form>

          <div className="rounded-xl border border-[#1C2940] bg-[#0B1220] overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#1C2940] text-left text-[#8B9BB4]">
                  <th className="py-3 px-4">Match</th>
                  <th className="py-3 px-4">League</th>
                  <th className="py-3 px-4">Tier</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Stream</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1C2940]">
                {data.matches.map((m) => (
                  <tr key={m.id}>
                    <td className="py-3 px-4 font-medium text-[#F5F8FA]">
                      {m.homeTeam} vs {m.awayTeam} ({m.homeScore}-{m.awayScore})
                    </td>
                    <td className="py-3 px-4 text-[#8B9BB4]">{m.leagueName}</td>
                    <td className="py-3 px-4">
                      <button
                        onClick={() => void updateMatch(token, m.id, { accessTier: m.accessTier === 'free' ? 'premium' : 'free' }).then(() => notify('Match tier updated.'))}
                        className={`font-mono font-semibold cursor-pointer ${m.accessTier === 'premium' ? 'text-amber-400' : 'text-[#00C853]'}`}
                      >
                        {m.accessTier.toUpperCase()}
                      </button>
                    </td>
                    <td className="py-3 px-4 space-x-2">
                      <button
                        onClick={() => void updateMatch(token, m.id, { status: m.status === 'live' ? 'ended' : 'live' }).then(() => notify('Match status updated.'))}
                        className={`font-mono uppercase cursor-pointer ${m.status === 'live' ? 'text-red-400' : 'text-[#CBD5E1]'}`}
                      >
                        {m.status === 'live' ? 'End Live' : 'Go Live'}
                      </button>
                    </td>
                    <td className="py-3 px-4">
                      <button
                        onClick={() => setTab('streams')}
                        className="text-[#00C853] hover:underline cursor-pointer"
                      >
                        {m.hasStream ? `Manage (${m.streamType})` : 'Add in Streams'}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => void deleteMatch(token, m.id).then(() => notify('Match deleted.'))}
                        className="text-[#8B9BB4] hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4 inline" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* LEAGUES */}
      {tab === 'leagues' && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void createLeague(token, { name: lName, region: lRegion, country: lCountry, logoUrl: lLogo, active: true })
                .then(() => { setLName(''); setLLogo(''); return notify('League added.'); })
                .catch((err: unknown) => setMsg(err instanceof Error ? err.message : 'Error adding league.'));
            }}
            className="rounded-xl border border-[#1C2940] bg-[#0B1220] p-5 grid grid-cols-1 sm:grid-cols-5 gap-3"
          >
            <input required placeholder="League name" value={lName} onChange={(e) => setLName(e.target.value)} className="sm:col-span-2 px-3 py-2 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA]" />
            <select value={lRegion} onChange={(e) => setLRegion(e.target.value as LeagueRegion)} className="px-3 py-2 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA]">
              <option value="Tanzania">Tanzania</option>
              <option value="Africa">Africa</option>
              <option value="Europe">Europe</option>
              <option value="Worldwide">Worldwide</option>
            </select>
            <input placeholder="Logo URL (optional)" value={lLogo} onChange={(e) => setLLogo(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA]" />
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#00C853] text-[#06090C] text-sm font-semibold cursor-pointer">Add League</button>
          </form>

          <div className="rounded-xl border border-[#1C2940] bg-[#0B1220] overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#1C2940] text-left text-[#8B9BB4]">
                  <th className="py-3 px-4">League</th>
                  <th className="py-3 px-4">Region</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1C2940]">
                {data.leagues.map((l) => (
                  <tr key={l.id}>
                    <td className="py-3 px-4 font-medium text-[#F5F8FA]">{l.name}</td>
                    <td className="py-3 px-4 text-[#8B9BB4]">{l.region}</td>
                    <td className="py-3 px-4">
                      <button
                        onClick={() => void updateLeague(token, l.id, { active: !l.active }).then(() => notify('League status updated.'))}
                        className={`font-mono cursor-pointer ${l.active ? 'text-[#00C853]' : 'text-amber-400'}`}
                      >
                        {l.active ? 'ACTIVE' : 'HIDDEN'}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => void deleteLeague(token, l.id).then(() => notify('League removed.'))}
                        className="text-[#8B9BB4] hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4 inline" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PAYMENTS */}
      {tab === 'payments' && (
        <div className="rounded-xl border border-[#1C2940] bg-[#0B1220] overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[#1C2940] text-left text-[#8B9BB4]">
                <th className="py-3 px-4">Reference</th>
                <th className="py-3 px-4">User</th>
                <th className="py-3 px-4">Network / Phone</th>
                <th className="py-3 px-4">Package</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Verify</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1C2940]">
              {data.payments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-[#8B9BB4]">No payment submissions yet.</td>
                </tr>
              ) : (
                data.payments.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 px-4 font-mono text-[#F5F8FA]">{p.reference}</td>
                    <td className="py-3 px-4 text-[#CBD5E1]">{p.userName}<br /><span className="text-[#8B9BB4]">{p.userEmail}</span></td>
                    <td className="py-3 px-4 text-[#CBD5E1]">{p.provider}<br /><span className="text-[#8B9BB4] font-mono">{p.senderPhone}</span></td>
                    <td className="py-3 px-4 text-[#CBD5E1]">{p.packageName} ({p.durationDays}d)</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#F5F8FA]">TZS {p.amountTzs.toLocaleString()}</td>
                    <td className={`py-3 px-4 font-mono uppercase ${p.status === 'approved' ? 'text-[#00C853]' : p.status === 'rejected' ? 'text-red-400' : 'text-amber-400'}`}>{p.status}</td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      {p.status === 'pending' && (
                        <>
                          <button
                            onClick={() => void approvePayment(token, p.id).then(() => notify(`Approved ${p.reference} and activated Premium.`))}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#00C853] text-[#06090C] font-semibold cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" /> Approve
                          </button>
                          <button
                            onClick={() => void rejectPayment(token, p.id).then(() => notify(`Rejected ${p.reference}.`))}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-red-500/40 text-red-400 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" /> Reject
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* USERS */}
      {tab === 'users' && (
        <div className="rounded-xl border border-[#1C2940] bg-[#0B1220] overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[#1C2940] text-left text-[#8B9BB4]">
                <th className="py-3 px-4">User</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Subscription</th>
                <th className="py-3 px-4 text-right">Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1C2940]">
              {data.users.map((u) => (
                <tr key={u.id}>
                  <td className="py-3 px-4 text-[#F5F8FA]">{u.name}<br /><span className="text-[#8B9BB4] font-mono">{u.email}</span></td>
                  <td className="py-3 px-4">
                    {isOwner && u.role !== 'owner' ? (
                      <select
                        value={u.role}
                        onChange={(e) => void updateOwnerUserRole(token, u.id, e.target.value as 'user' | 'admin').then(() => notify('User role updated by owner.'))}
                        className="px-2 py-1 rounded border border-[#1C2940] bg-[#06090C] text-[#F5F8FA]"
                      >
                        <option value="user">user</option>
                        <option value="admin">admin</option>
                      </select>
                    ) : (
                      <span className="font-mono uppercase text-[#00C853]">{u.role}</span>
                    )}
                  </td>
                  <td className="py-3 px-4 font-mono uppercase">{u.status}</td>
                  <td className="py-3 px-4 text-[#CBD5E1]">
                    {u.subscriptionStatus}
                    {u.subscriptionExpiresAt ? ` (${new Date(u.subscriptionExpiresAt).toLocaleDateString()})` : ''}
                  </td>
                  <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                    <button
                      onClick={() => void updateAdminUser(token, u.id, { grantDays: 7 }).then(() => notify(`Granted 7 days Premium to ${u.email}.`))}
                      className="text-[#00C853] hover:underline cursor-pointer"
                    >
                      +7d Premium
                    </button>
                    {u.role !== 'owner' && (
                      <button
                        onClick={() => void updateAdminUser(token, u.id, { status: u.status === 'active' ? 'suspended' : 'active' }).then(() => notify('Account status updated.'))}
                        className="text-amber-400 hover:underline cursor-pointer"
                      >
                        {u.status === 'active' ? 'Suspend' : 'Activate'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* PACKAGES, ADS & ANNOUNCEMENTS */}
      {tab === 'business' && (
        <div className="space-y-5">
          <div className="rounded-xl border border-[#1C2940] bg-[#0B1220] p-5 space-y-4">
            <h2 className="text-base font-semibold text-[#F5F8FA]">Subscription Packages</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void createPackage(token, { name: pName, durationDays: pDays, priceTzs: pPrice, features: ['Authorized Premium live matches', 'Adaptive mobile quality'], active: true })
                  .then(() => { setPName(''); return notify('Package created.'); });
              }}
              className="grid grid-cols-1 sm:grid-cols-4 gap-3"
            >
              <input required placeholder="Package name" value={pName} onChange={(e) => setPName(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA]" />
              <input type="number" min={1} placeholder="Days" value={pDays} onChange={(e) => setPDays(Number(e.target.value))} className="px-3 py-2 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA]" />
              <input type="number" min={100} placeholder="Price TZS" value={pPrice} onChange={(e) => setPPrice(Number(e.target.value))} className="px-3 py-2 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA]" />
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#00C853] text-[#06090C] text-sm font-semibold cursor-pointer">Add Package</button>
            </form>
            <div className="divide-y divide-[#1C2940] text-xs">
              {data.packages.map((p) => (
                <div key={p.id} className="py-2.5 flex items-center justify-between">
                  <span className="text-[#F5F8FA] font-medium">{p.name} · {p.durationDays}d · TZS {p.priceTzs.toLocaleString()}</span>
                  <button onClick={() => void deletePackage(token, p.id).then(() => notify('Package removed.'))} className="text-[#8B9BB4] hover:text-red-400 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void createAd(token, { title: adTitle, subtitle: 'Sponsored campaign', targetUrl: adUrl, ctaLabel: 'Open', active: true })
                  .then(() => { setAdTitle(''); setAdUrl(''); return notify('Advertisement published.'); });
              }}
              className="rounded-xl border border-[#1C2940] bg-[#0B1220] p-5 space-y-3"
            >
              <h2 className="text-base font-semibold text-[#F5F8FA]">Manage Advertisements</h2>
              <input required placeholder="Ad headline" value={adTitle} onChange={(e) => setAdTitle(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA]" />
              <input placeholder="Target URL (https://...)" value={adUrl} onChange={(e) => setAdUrl(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA]" />
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#111B30] border border-[#1C2940] text-xs font-semibold text-[#00C853] cursor-pointer">Publish Ad</button>
              <div className="divide-y divide-[#1C2940] text-xs pt-2">
                {data.ads.map((a) => (
                  <div key={a.id} className="py-2 flex justify-between items-center">
                    <span className="truncate text-[#CBD5E1]">{a.title}</span>
                    <button type="button" onClick={() => void deleteAd(token, a.id).then(() => notify('Ad deleted.'))} className="text-[#8B9BB4] hover:text-red-400 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                ))}
              </div>
            </form>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void broadcastNotification(token, { title: notifTitle, message: notifMsg, category: 'announcement' })
                  .then(() => { setNotifTitle(''); setNotifMsg(''); return notify('Announcement sent to all users.'); });
              }}
              className="rounded-xl border border-[#1C2940] bg-[#0B1220] p-5 space-y-3"
            >
              <h2 className="text-base font-semibold text-[#F5F8FA]">Send Broadcast Notification</h2>
              <input required placeholder="Title" value={notifTitle} onChange={(e) => setNotifTitle(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA]" />
              <textarea required rows={3} placeholder="Message for fans..." value={notifMsg} onChange={(e) => setNotifMsg(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA]" />
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#00C853] text-[#06090C] text-xs font-semibold cursor-pointer">Send Notification</button>
            </form>
          </div>
        </div>
      )}

      {/* SETTINGS & CLOUDFLARE DEPLOY */}
      {tab === 'settings' && settingsDraft && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void updatePlatformSettings(token, settingsDraft).then(() => notify('Platform settings & payment numbers saved.'));
            }}
            className="rounded-xl border border-[#1C2940] bg-[#0B1220] p-5 space-y-4"
          >
            <h2 className="text-base font-semibold text-[#F5F8FA]">Platform Branding &amp; Payment Numbers</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <input placeholder="Platform Name" value={settingsDraft.platformName} onChange={(e) => setSettingsDraft({ ...settingsDraft, platformName: e.target.value })} className="px-3 py-2 rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA]" />
              <input placeholder="Logo URL" value={settingsDraft.logoUrl} onChange={(e) => setSettingsDraft({ ...settingsDraft, logoUrl: e.target.value })} className="px-3 py-2 rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA]" />
              <input placeholder="Support Email" value={settingsDraft.contactEmail} onChange={(e) => setSettingsDraft({ ...settingsDraft, contactEmail: e.target.value })} className="px-3 py-2 rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA]" />
              <input placeholder="Contact Phone" value={settingsDraft.contactPhone} onChange={(e) => setSettingsDraft({ ...settingsDraft, contactPhone: e.target.value })} className="px-3 py-2 rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA]" />
            </div>
            <input placeholder="Homepage Announcement" value={settingsDraft.announcement} onChange={(e) => setSettingsDraft({ ...settingsDraft, announcement: e.target.value })} className="w-full px-3 py-2 text-xs rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA]" />

            <div className="space-y-2.5 pt-2">
              <div className="text-xs font-semibold text-[#00C853]">Tanzania Mobile-Money Numbers</div>
              {settingsDraft.paymentNumbers.map((pn, idx) => (
                <div key={pn.provider} className="grid grid-cols-3 gap-2 items-center text-xs">
                  <span className="text-[#CBD5E1]">{pn.provider}</span>
                  <input
                    value={pn.number}
                    onChange={(e) => {
                      const next = [...settingsDraft.paymentNumbers];
                      next[idx] = { ...next[idx], number: e.target.value };
                      setSettingsDraft({ ...settingsDraft, paymentNumbers: next });
                    }}
                    placeholder="07xx / Lipa No."
                    className="col-span-2 px-2.5 py-1.5 font-mono rounded border border-[#1C2940] bg-[#06090C] text-[#F5F8FA]"
                  />
                </div>
              ))}
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#00C853] text-[#06090C] text-sm font-semibold cursor-pointer">
              Save All Settings
            </button>
          </form>

          <div className="rounded-xl border border-[#1C2940] bg-[#0B1220] p-5 space-y-3 text-xs text-[#CBD5E1] leading-relaxed">
            <h2 className="text-base font-semibold text-[#F5F8FA]">Cloudflare Pages Deployment</h2>
            <p>
              Target free public domain: <code className="text-[#00C853]">https://starnibofootballtv.pages.dev</code>
            </p>
            <p>
              Config files included in project root: <code className="text-[#F5F8FA]">wrangler.toml</code>, <code className="text-[#F5F8FA]">public/_redirects</code>, <code className="text-[#F5F8FA]">public/_headers</code>, <code className="text-[#F5F8FA]">public/manifest.json</code>, <code className="text-[#F5F8FA]">public/sw.js</code>, and full Huawei Android guide in <code className="text-[#F5F8FA]">CLOUDFLARE_DEPLOY.md</code>.
            </p>
            <pre className="p-3 rounded-lg bg-[#06090C] border border-[#1C2940] text-[#00C853] overflow-x-auto">{`Build command:    npm run build
Output directory: dist
Alternatives:     starnibo-football.pages.dev
                  starnibotv.pages.dev`}</pre>
          </div>
        </div>
      )}
    </div>
  );
};
