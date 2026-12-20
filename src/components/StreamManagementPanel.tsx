import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Edit3,
  Eye,
  Lock,
  Play,
  Plus,
  Radio,
  RotateCcw,
  Save,
  Search,
  Square,
  Trash2,
  Unlink,
  X,
} from 'lucide-react';
import {
  activateStreamSource,
  createStreamSource,
  deleteStreamSource,
  updateStreamSource,
} from '../lib/api';
import {
  getFirestoreSyncStatus,
  removeStreamFromFirestore,
  syncStreamToFirestore,
} from '../lib/firestoreStreams';
import { detectStreamType, validateStreamUrl } from '../lib/streamValidation';
import type {
  AccessTier,
  League,
  MatchAdmin,
  MatchStatus,
  StreamType,
} from '../types';
import { StreamPlayer, type StreamPreviewOverride } from './StreamPlayer';

interface StreamManagementPanelProps {
  token: string;
  leagues: League[];
  streams: MatchAdmin[];
  onChanged: (message: string) => Promise<void>;
}

const DEFAULT_KICKOFF = () => new Date(Date.now() + 2 * 3600000).toISOString().slice(0, 16);

export const StreamManagementPanel: React.FC<StreamManagementPanelProps> = ({
  token,
  leagues,
  streams,
  onChanged,
}) => {
  const firestoreStatus = getFirestoreSyncStatus();

  // Form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [matchName, setMatchName] = useState('');
  const [homeTeam, setHomeTeam] = useState('');
  const [awayTeam, setAwayTeam] = useState('');
  const [leagueId, setLeagueId] = useState(leagues[0]?.id || '');
  const [streamUrl, setStreamUrl] = useState('');
  const [streamType, setStreamType] = useState<StreamType>('hls');
  const [accessTier, setAccessTier] = useState<AccessTier>('free');
  const [status, setStatus] = useState<MatchStatus>('upcoming');
  const [venue, setVenue] = useState('');
  const [kickoffAt, setKickoffAt] = useState(DEFAULT_KICKOFF);
  const [authorizedSourceNote, setAuthorizedSourceNote] = useState('');
  const [featured, setFeatured] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | MatchStatus>('all');
  const [tierFilter, setTierFilter] = useState<'all' | AccessTier>('all');

  // Preview modal
  const [previewState, setPreviewState] = useState<{
    match: MatchAdmin;
    override: StreamPreviewOverride;
  } | null>(null);

  const effectiveLeagueId = leagueId || leagues[0]?.id || '';
  const urlValidation = useMemo(
    () => validateStreamUrl(streamUrl, streamType),
    [streamUrl, streamType]
  );

  const filteredStreams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return streams.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (tierFilter !== 'all' && s.accessTier !== tierFilter) return false;
      if (
        q &&
        !`${s.matchName || ''} ${s.homeTeam} ${s.awayTeam} ${s.leagueName} ${s.streamUrl || ''}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [streams, searchQuery, statusFilter, tierFilter]);

  const resetForm = () => {
    setEditingId(null);
    setMatchName('');
    setHomeTeam('');
    setAwayTeam('');
    setLeagueId(leagues[0]?.id || '');
    setStreamUrl('');
    setStreamType('hls');
    setAccessTier('free');
    setStatus('upcoming');
    setVenue('');
    setKickoffAt(DEFAULT_KICKOFF());
    setAuthorizedSourceNote('');
    setFeatured(false);
    setFormError(null);
  };

  const handleLoadEdit = (item: MatchAdmin) => {
    setEditingId(item.id);
    setMatchName(item.matchName || `${item.homeTeam} vs ${item.awayTeam}`);
    setHomeTeam(item.homeTeam);
    setAwayTeam(item.awayTeam);
    setLeagueId(item.leagueId);
    setStreamUrl(item.streamUrl || '');
    setStreamType(item.streamType || 'hls');
    setAccessTier(item.accessTier);
    setStatus(item.status);
    setVenue(item.venue || '');
    setKickoffAt(
      item.kickoffAt && !Number.isNaN(Date.parse(item.kickoffAt))
        ? new Date(item.kickoffAt).toISOString().slice(0, 16)
        : DEFAULT_KICKOFF()
    );
    setAuthorizedSourceNote(item.authorizedSourceNote || '');
    setFeatured(Boolean(item.featured));
    setFormError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUrlChange = (value: string) => {
    setStreamUrl(value);
    const trimmed = value.trim().toLowerCase();
    if (trimmed.includes('.mpd')) setStreamType('dash');
    else if (trimmed.includes('.m3u8')) setStreamType('hls');
  };

  const handlePreviewDraft = () => {
    setFormError(null);
    const trimmed = streamUrl.trim();
    if (!trimmed) {
      setFormError('Enter a streaming URL first before previewing.');
      return;
    }
    const check = validateStreamUrl(trimmed, streamType);
    if (!check.valid) {
      setFormError(check.error || 'Invalid streaming URL.');
      return;
    }
    const selectedLeague = leagues.find((l) => l.id === effectiveLeagueId);
    const previewMatch: MatchAdmin = {
      id: editingId || 'draft-preview',
      matchName: matchName.trim() || `${homeTeam || 'Home'} vs ${awayTeam || 'Away'}`,
      leagueId: effectiveLeagueId,
      leagueName: selectedLeague?.name || 'Stream Test',
      region: selectedLeague?.region || 'Worldwide',
      homeTeam: homeTeam.trim() || 'Home Team',
      homeLogo: '',
      awayTeam: awayTeam.trim() || 'Away Team',
      awayLogo: '',
      kickoffAt: new Date().toISOString(),
      venue: venue.trim() || 'Preview Mode',
      status,
      homeScore: 0,
      awayScore: 0,
      accessTier,
      featured,
      hasStream: true,
      streamType,
      streamUrl: check.normalizedUrl,
      broadcasterNote: authorizedSourceNote.trim() || 'Admin Stream Preview',
      authorizedSourceNote: authorizedSourceNote.trim() || 'Admin Stream Preview',
    };
    setPreviewState({
      match: previewMatch,
      override: {
        streamType,
        streamUrl: check.normalizedUrl,
        accessTier,
        matchName: previewMatch.matchName,
        authorizedSourceNote: previewMatch.authorizedSourceNote,
      },
    });
  };

  const handlePreviewSaved = (item: MatchAdmin) => {
    const type = item.streamType || (item.streamUrl ? detectStreamType(item.streamUrl) : 'hls');
    setPreviewState({
      match: item,
      override: {
        streamType: type,
        streamUrl: item.streamUrl || '',
        accessTier: item.accessTier,
        matchName: item.matchName || `${item.homeTeam} vs ${item.awayTeam}`,
        authorizedSourceNote: item.authorizedSourceNote || item.broadcasterNote,
      },
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const resolvedName = matchName.trim() || `${homeTeam.trim()} vs ${awayTeam.trim()}`;
    if (!homeTeam.trim() || !awayTeam.trim()) {
      setFormError('Home team and away team are required.');
      return;
    }
    if (!effectiveLeagueId) {
      setFormError('Select a football league.');
      return;
    }
    const check = validateStreamUrl(streamUrl, streamType);
    if (!check.valid) {
      setFormError(check.error || 'Invalid streaming URL.');
      return;
    }
    if (status === 'live' && !check.normalizedUrl) {
      setFormError('Attach a valid authorized streaming URL before setting stream status to LIVE.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        matchName: resolvedName,
        homeTeam: homeTeam.trim(),
        awayTeam: awayTeam.trim(),
        leagueId: effectiveLeagueId,
        streamUrl: check.normalizedUrl,
        streamType: check.normalizedUrl ? streamType : null,
        accessTier,
        status,
        venue: venue.trim(),
        kickoffAt: kickoffAt ? new Date(kickoffAt).toISOString() : new Date().toISOString(),
        authorizedSourceNote: authorizedSourceNote.trim(),
        featured,
      };

      const saved = editingId
        ? await updateStreamSource(token, editingId, payload)
        : await createStreamSource(token, payload);

      let syncedFirestore = false;
      try {
        syncedFirestore = await syncStreamToFirestore(saved);
      } catch {
        syncedFirestore = false;
      }

      const suffix = syncedFirestore ? ' Synced to Firebase Firestore.' : '';
      resetForm();
      await onChanged(
        editingId
          ? `Stream updated for "${saved.matchName}".${suffix}`
          : `New stream source saved for "${saved.matchName}".${suffix}`
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save streaming source.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleActivate = async (item: MatchAdmin) => {
    setFormError(null);
    try {
      const updated = await activateStreamSource(token, item.id);
      try {
        await syncStreamToFirestore(updated);
      } catch {
        // Non-blocking Firestore mirror
      }
      await onChanged(`"${updated.matchName || `${updated.homeTeam} vs ${updated.awayTeam}`}" is now LIVE.`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not activate stream.');
    }
  };

  const handleSetStatus = async (item: MatchAdmin, nextStatus: MatchStatus) => {
    setFormError(null);
    try {
      const updated = await updateStreamSource(token, item.id, { status: nextStatus });
      try {
        await syncStreamToFirestore(updated);
      } catch {
        // Non-blocking Firestore mirror
      }
      await onChanged(
        `"${updated.matchName || `${updated.homeTeam} vs ${updated.awayTeam}`}" marked ${nextStatus.toUpperCase()}.`
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not update stream status.');
    }
  };

  const handleClearUrl = async (item: MatchAdmin) => {
    setFormError(null);
    try {
      await deleteStreamSource(token, item.id, 'clear');
      try {
        await removeStreamFromFirestore(item.id, 'clear');
      } catch {
        // Non-blocking Firestore mirror
      }
      if (editingId === item.id) resetForm();
      await onChanged(`Stream URL removed from "${item.matchName || `${item.homeTeam} vs ${item.awayTeam}`}".`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not remove stream URL.');
    }
  };

  const handleDelete = async (item: MatchAdmin) => {
    setFormError(null);
    try {
      await deleteStreamSource(token, item.id, 'delete');
      try {
        await removeStreamFromFirestore(item.id, 'delete');
      } catch {
        // Non-blocking Firestore mirror
      }
      setPendingDeleteId(null);
      if (editingId === item.id) resetForm();
      await onChanged(`Deleted stream entry "${item.matchName || `${item.homeTeam} vs ${item.awayTeam}`}".`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not delete stream entry.');
    }
  };

  const liveCount = streams.filter((s) => s.status === 'live').length;
  const readyCount = streams.filter((s) => s.hasStream).length;

  return (
    <div className="space-y-6">
      {/* Sync & Summary Bar */}
      <div className="rounded-xl border border-[#1C2940] bg-[#0B1220] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-start sm:items-center gap-2.5 text-xs">
          <Database
            className={`w-4 h-4 shrink-0 mt-0.5 sm:mt-0 ${
              firestoreStatus.authenticated ? 'text-[#00C853]' : 'text-amber-400'
            }`}
          />
          <div>
            <div className="font-semibold text-[#F5F8FA]">Stream Management System</div>
            <div className="text-[#8B9BB4]">{firestoreStatus.label}</div>
          </div>
        </div>
        <div className="flex items-center gap-4 text-xs font-mono tabular-nums shrink-0">
          <span className="text-[#CBD5E1]">{streams.length} Total</span>
          <span className="text-[#00C853]">{readyCount} With URL</span>
          <span className="text-red-400">{liveCount} LIVE</span>
        </div>
      </div>

      {/* Add / Edit Streaming Source Form */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="rounded-xl border border-[#1C2940] bg-[#0B1220] p-4 sm:p-6 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[#F5F8FA]">
              {editingId ? 'Edit Streaming Source' : 'Add New Streaming Source'}
            </h2>
            <p className="text-xs text-[#8B9BB4] mt-0.5">
              Attach only legally authorized HLS (.m3u8), DASH (.mpd), or official broadcaster embed URLs.
            </p>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#1C2940] text-xs text-[#CBD5E1] hover:text-white cursor-pointer self-start"
            >
              <X className="w-3.5 h-3.5" /> Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <label className="space-y-1 text-xs">
            <span className="text-[#8B9BB4]">Match Name</span>
            <input
              type="text"
              required
              maxLength={140}
              placeholder="e.g. Young Africans vs Simba SC"
              value={matchName}
              onChange={(e) => setMatchName(e.target.value)}
              className="w-full px-3 py-2.5 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA] focus:outline-none focus:border-[#00C853]"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="text-[#8B9BB4]">Home Team</span>
            <input
              type="text"
              required
              maxLength={80}
              placeholder="Home team"
              value={homeTeam}
              onChange={(e) => {
                setHomeTeam(e.target.value);
                if (!editingId && !matchName && awayTeam) {
                  setMatchName(`${e.target.value} vs ${awayTeam}`);
                }
              }}
              className="w-full px-3 py-2.5 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA] focus:outline-none focus:border-[#00C853]"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="text-[#8B9BB4]">Away Team</span>
            <input
              type="text"
              required
              maxLength={80}
              placeholder="Away team"
              value={awayTeam}
              onChange={(e) => {
                setAwayTeam(e.target.value);
                if (!editingId && !matchName && homeTeam) {
                  setMatchName(`${homeTeam} vs ${e.target.value}`);
                }
              }}
              className="w-full px-3 py-2.5 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA] focus:outline-none focus:border-[#00C853]"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="text-[#8B9BB4]">League</span>
            <select
              value={effectiveLeagueId}
              onChange={(e) => setLeagueId(e.target.value)}
              className="w-full px-3 py-2.5 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA] focus:outline-none focus:border-[#00C853]"
            >
              {leagues.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name} ({l.region})
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="text-[#8B9BB4]">Stream Type</span>
            <select
              value={streamType}
              onChange={(e) => setStreamType(e.target.value as StreamType)}
              className="w-full px-3 py-2.5 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA] focus:outline-none focus:border-[#00C853]"
            >
              <option value="hls">HLS (.m3u8)</option>
              <option value="dash">DASH (.mpd)</option>
              <option value="embed">Official Broadcaster Embed</option>
            </select>
          </label>

          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1 text-xs">
              <span className="text-[#8B9BB4]">Access Type</span>
              <select
                value={accessTier}
                onChange={(e) => setAccessTier(e.target.value as AccessTier)}
                className="w-full px-2.5 py-2.5 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA] focus:outline-none focus:border-[#00C853]"
              >
                <option value="free">FREE</option>
                <option value="premium">PREMIUM</option>
              </select>
            </label>

            <label className="space-y-1 text-xs">
              <span className="text-[#8B9BB4]">Stream Status</span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as MatchStatus)}
                className="w-full px-2.5 py-2.5 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA] focus:outline-none focus:border-[#00C853]"
              >
                <option value="upcoming">UPCOMING</option>
                <option value="live">LIVE</option>
                <option value="ended">ENDED</option>
              </select>
            </label>
          </div>

          <label className="space-y-1 text-xs sm:col-span-2 lg:col-span-3">
            <span className="text-[#8B9BB4]">Authorized Streaming URL (https://...)</span>
            <input
              type="text"
              maxLength={600}
              placeholder={
                streamType === 'hls'
                  ? 'https://your-authorized-cdn.example/match/playlist.m3u8'
                  : streamType === 'dash'
                  ? 'https://your-authorized-cdn.example/match/manifest.mpd'
                  : 'https://official-broadcaster.example/embed/match-id'
              }
              value={streamUrl}
              onChange={(e) => handleUrlChange(e.target.value)}
              className="w-full px-3 py-2.5 text-sm font-mono rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA] focus:outline-none focus:border-[#00C853]"
            />
            {streamUrl.trim() && !urlValidation.valid && (
              <span className="flex items-center gap-1.5 text-[11px] text-red-400 pt-1">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                {urlValidation.error}
              </span>
            )}
            {streamUrl.trim() && urlValidation.valid && urlValidation.warning && (
              <span className="flex items-center gap-1.5 text-[11px] text-amber-400 pt-1">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                {urlValidation.warning}
              </span>
            )}
          </label>

          <label className="space-y-1 text-xs">
            <span className="text-[#8B9BB4]">Venue (Optional)</span>
            <input
              type="text"
              maxLength={120}
              placeholder="Stadium name"
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA] focus:outline-none focus:border-[#00C853]"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="text-[#8B9BB4]">Kickoff Time</span>
            <input
              type="datetime-local"
              value={kickoffAt}
              onChange={(e) => setKickoffAt(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA] focus:outline-none focus:border-[#00C853]"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="text-[#8B9BB4]">Broadcaster / License Note</span>
            <input
              type="text"
              maxLength={200}
              placeholder="e.g. Official licensed broadcast"
              value={authorizedSourceNote}
              onChange={(e) => setAuthorizedSourceNote(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA] focus:outline-none focus:border-[#00C853]"
            />
          </label>
        </div>

        <div className="flex items-center gap-2 text-xs text-[#CBD5E1]">
          <input
            id="stream-featured"
            type="checkbox"
            checked={featured}
            onChange={(e) => setFeatured(e.target.checked)}
            className="accent-[#00C853] w-4 h-4"
          />
          <label htmlFor="stream-featured" className="cursor-pointer">
            Highlight in Featured Matches on Homepage
          </label>
        </div>

        {formError && (
          <div className="px-3.5 py-2.5 rounded-lg border border-red-500/40 bg-red-950/30 text-xs text-red-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#00C853] hover:bg-[#00b248] text-[#06090C] text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            {editingId ? <Save className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {submitting ? 'Saving...' : editingId ? 'Save Changes' : 'Save Stream'}
          </button>

          <button
            type="button"
            onClick={handlePreviewDraft}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#1C2940] bg-[#111B30] text-[#F5F8FA] hover:border-[#00C853] text-sm font-medium cursor-pointer"
          >
            <Eye className="w-4 h-4 text-[#00C853]" />
            Preview / Test Stream
          </button>

          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#1C2940] text-[#8B9BB4] hover:text-white text-sm cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" /> Reset
            </button>
          )}
        </div>
      </form>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-[#8B9BB4] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search match, team, league, or stream URL..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-[#1C2940] bg-[#0B1220] text-[#F5F8FA] focus:outline-none focus:border-[#00C853]"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | MatchStatus)}
          className="px-3 py-2 text-sm rounded-lg border border-[#1C2940] bg-[#0B1220] text-[#F5F8FA]"
        >
          <option value="all">All Statuses</option>
          <option value="live">LIVE</option>
          <option value="upcoming">UPCOMING</option>
          <option value="ended">ENDED</option>
        </select>
        <select
          value={tierFilter}
          onChange={(e) => setTierFilter(e.target.value as 'all' | AccessTier)}
          className="px-3 py-2 text-sm rounded-lg border border-[#1C2940] bg-[#0B1220] text-[#F5F8FA]"
        >
          <option value="all">FREE &amp; PREMIUM</option>
          <option value="free">FREE Only</option>
          <option value="premium">PREMIUM Only</option>
        </select>
      </div>

      {/* Responsive Stream Cards (Android-friendly on mobile, full grid on desktop) */}
      {filteredStreams.length === 0 ? (
        <div className="rounded-xl border border-[#1C2940] bg-[#0B1220] p-8 text-center text-sm text-[#8B9BB4]">
          No streaming sources match your filter. Add an authorized stream above to get started.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredStreams.map((item) => {
            const isLive = item.status === 'live';
            const isPremium = item.accessTier === 'premium';
            const title = item.matchName || `${item.homeTeam} vs ${item.awayTeam}`;

            return (
              <div
                key={item.id}
                className="rounded-xl border border-[#1C2940] bg-[#0B1220] p-4 space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] text-[#8B9BB4] truncate">{item.leagueName}</div>
                      <h3 className="text-sm font-semibold text-[#F5F8FA] truncate">{title}</h3>
                      <div className="text-xs text-[#CBD5E1] mt-0.5">
                        {item.homeTeam} <span className="text-[#8B9BB4]">vs</span> {item.awayTeam}
                      </div>
                    </div>
                    <div className="text-right font-mono text-[11px] shrink-0 space-y-0.5">
                      <div
                        className={
                          isLive
                            ? 'text-red-400 font-semibold'
                            : item.status === 'ended'
                            ? 'text-[#8B9BB4]'
                            : 'text-[#CBD5E1]'
                        }
                      >
                        {item.status.toUpperCase()}
                      </div>
                      <div className={isPremium ? 'text-amber-400 font-semibold' : 'text-[#00C853] font-semibold'}>
                        {isPremium ? (
                          <span className="inline-flex items-center gap-1">
                            <Lock className="w-3 h-3" /> PREMIUM
                          </span>
                        ) : (
                          'FREE'
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Stream Source Info */}
                  <div className="rounded-lg border border-[#1C2940] bg-[#06090C] px-3 py-2 text-xs">
                    {item.hasStream ? (
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[#00C853] font-mono font-semibold shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {(item.streamType || 'hls').toUpperCase()}
                        </span>
                        <span className="font-mono text-[#8B9BB4] truncate" title={item.streamUrl}>
                          {item.streamUrl}
                        </span>
                      </div>
                    ) : (
                      <div className="text-[#8B9BB4] flex items-center gap-1.5">
                        <Radio className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span>No authorized streaming URL attached yet</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#1C2940]">
                  <button
                    type="button"
                    onClick={() => handlePreviewSaved(item)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#1C2940] bg-[#111B30] text-xs font-medium text-[#F5F8FA] hover:border-[#00C853] cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5 text-[#00C853]" /> Test
                  </button>

                  {isLive ? (
                    <button
                      type="button"
                      onClick={() => void handleSetStatus(item, 'ended')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-500/40 text-red-400 hover:bg-red-950/30 text-xs font-semibold cursor-pointer"
                    >
                      <Square className="w-3 h-3 fill-current" /> End Live
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleActivate(item)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#00C853] hover:bg-[#00b248] text-[#06090C] text-xs font-semibold cursor-pointer"
                    >
                      <Play className="w-3 h-3 fill-current" /> Activate
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleLoadEdit(item)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#1C2940] text-[#CBD5E1] hover:text-white text-xs cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit
                  </button>

                  {item.hasStream && (
                    <button
                      type="button"
                      onClick={() => void handleClearUrl(item)}
                      title="Remove streaming URL while keeping fixture"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#1C2940] text-amber-400 hover:bg-amber-950/20 text-xs cursor-pointer"
                    >
                      <Unlink className="w-3.5 h-3.5" /> Clear URL
                    </button>
                  )}

                  {pendingDeleteId === item.id ? (
                    <div className="ml-auto flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleDelete(item)}
                        className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteId(null)}
                        className="px-2 py-1.5 rounded-lg border border-[#1C2940] text-[#8B9BB4] text-xs cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPendingDeleteId(item.id)}
                      aria-label={`Delete ${title}`}
                      className="ml-auto p-1.5 rounded-lg text-[#8B9BB4] hover:text-red-400 hover:bg-[#111B30] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Preview / Test Stream Modal */}
      {previewState && (
        <StreamPlayer
          match={previewState.match}
          token={token}
          previewOverride={previewState.override}
          onClose={() => setPreviewState(null)}
          onGoPremium={() => setPreviewState(null)}
          onGoSignIn={() => setPreviewState(null)}
        />
      )}
    </div>
  );
};
