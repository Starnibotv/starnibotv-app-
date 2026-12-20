import React, { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import * as dashjs from 'dashjs';
import {
  AlertTriangle,
  ExternalLink,
  Lock,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RefreshCw,
  Settings2,
  Volume2,
  VolumeX,
  Wifi,
  X,
} from 'lucide-react';
import { fetchMatchStream, fetchTvChannelStream } from '../lib/api';
import { isFirebaseConfigured } from '../lib/firebase';
import { fetchStreamFromFirestore } from '../lib/firestoreStreams';
import { validateStreamUrl } from '../lib/streamValidation';
import type { AccessTier, MatchPublic, StreamAccessResponse, StreamType } from '../types';

export interface StreamPreviewOverride {
  streamType: StreamType;
  streamUrl: string;
  authorizedSourceNote?: string;
  accessTier?: AccessTier;
  matchName?: string;
}

interface StreamPlayerProps {
  match: MatchPublic;
  token: string | null;
  tvChannelId?: string | null;
  previewOverride?: StreamPreviewOverride | null;
  onClose: () => void;
  onGoPremium: () => void;
  onGoSignIn: () => void;
}

interface QualityOption {
  index: number;
  label: string;
}

export const StreamPlayer: React.FC<StreamPlayerProps> = ({
  match,
  token,
  tvChannelId = null,
  previewOverride = null,
  onClose,
  onGoPremium,
  onGoSignIn,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const dashRef = useRef<dashjs.MediaPlayerClass | null>(null);

  const [streamData, setStreamData] = useState<StreamAccessResponse | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [authError, setAuthError] = useState<{
    code: 'auth' | 'premium' | 'missing' | 'invalid' | 'other';
    message: string;
  } | null>(null);

  const [buffering, setBuffering] = useState(false);
  const [playerError, setPlayerError] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [qualities, setQualities] = useState<QualityOption[]>([{ index: -1, label: 'Auto' }]);
  const [selectedQuality, setSelectedQuality] = useState<number>(-1);
  const [showQualityMenu, setShowQualityMenu] = useState(false);
  const [dataSaver, setDataSaver] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const isPreviewMode = Boolean(previewOverride);
  const displayTitle =
    previewOverride?.matchName || match.matchName || `${match.homeTeam} vs ${match.awayTeam}`;

  useEffect(() => {
    let active = true;
    setLoadingAuth(true);
    setAuthError(null);
    setStreamData(null);
    setPlayerError(null);

    if (previewOverride) {
      const urlTrimmed = previewOverride.streamUrl.trim();
      if (!urlTrimmed) {
        setAuthError({
          code: 'invalid',
          message: 'Enter a streaming URL before previewing or testing playback.',
        });
        setLoadingAuth(false);
        return () => {
          active = false;
        };
      }
      const check = validateStreamUrl(urlTrimmed, previewOverride.streamType);
      if (!check.valid) {
        setAuthError({
          code: 'invalid',
          message: check.error || 'The streaming URL is invalid.',
        });
        setLoadingAuth(false);
        return () => {
          active = false;
        };
      }
      setStreamData({
        matchId: match.id,
        streamType: previewOverride.streamType,
        streamUrl: check.normalizedUrl,
        authorizedSourceNote:
          previewOverride.authorizedSourceNote || 'Admin Stream Preview / Playback Test',
        accessTier: previewOverride.accessTier || match.accessTier,
      });
      setLoadingAuth(false);
      return () => {
        active = false;
      };
    }

    const loadAuthorized = async () => {
      try {
        const res: StreamAccessResponse = tvChannelId
          ? await fetchTvChannelStream(tvChannelId, token).then((ch) => ({
              matchId: ch.channelId,
              streamType: ch.streamType,
              streamUrl: ch.streamUrl,
              authorizedSourceNote: ch.authorizedSourceNote,
              accessTier: ch.accessTier,
            }))
          : await fetchMatchStream(match.id, token);
        const check = validateStreamUrl(res.streamUrl, res.streamType);
        if (!check.valid) {
          if (active) {
            setAuthError({
              code: 'invalid',
              message: check.error || 'The configured streaming URL is invalid or unavailable.',
            });
          }
          return;
        }
        if (active) {
          setStreamData({ ...res, streamUrl: check.normalizedUrl });
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unable to load authorized stream.';
        const lower = msg.toLowerCase();

        // Only try Firestore fallback for match streams when backend API is unreachable
        if (
          !tvChannelId &&
          isFirebaseConfigured &&
          (lower.includes('failed to fetch') || lower.includes('networkerror'))
        ) {
          try {
            const fsRes = await fetchStreamFromFirestore(match.id);
            if (fsRes && fsRes.streamUrl) {
              const check = validateStreamUrl(fsRes.streamUrl, fsRes.streamType);
              if (active) {
                if (!check.valid) {
                  setAuthError({
                    code: 'invalid',
                    message: check.error || 'The configured streaming URL is invalid.',
                  });
                } else {
                  setStreamData({ ...fsRes, streamUrl: check.normalizedUrl });
                }
              }
              return;
            }
          } catch {
            // Surface authorization or Firestore error below
          }
        }

        if (!active) return;
        if (lower.includes('sign in')) {
          setAuthError({ code: 'auth', message: msg });
        } else if (lower.includes('premium subscription') || lower.includes('suspended')) {
          setAuthError({ code: 'premium', message: msg });
        } else if (lower.includes('no authorized broadcast')) {
          setAuthError({ code: 'missing', message: msg });
        } else {
          setAuthError({ code: 'other', message: msg });
        }
      } finally {
        if (active) setLoadingAuth(false);
      }
    };

    void loadAuthorized();

    return () => {
      active = false;
    };
  }, [match.id, match.accessTier, token, tvChannelId, previewOverride, reloadKey]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !streamData || streamData.streamType === 'embed') return;

    setPlayerError(null);
    setBuffering(true);
    setQualities([{ index: -1, label: 'Auto' }]);
    setSelectedQuality(-1);

    // Cleanup any prior instance
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }
    if (dashRef.current) {
      dashRef.current.reset();
      dashRef.current = null;
    }

    const onNativeError = () => {
      setPlayerError(
        'The stream URL could not be loaded or is unavailable. Check that the URL is valid, online, and allows playback on this device.'
      );
      setBuffering(false);
    };

    const onNativeReady = () => {
      setBuffering(false);
      void video.play().catch(() => undefined);
    };

    if (streamData.streamType === 'hls') {
      if (Hls.isSupported()) {
        let mediaRecoveryAttempted = false;
        const hls = new Hls({
          lowLatencyMode: true,
          capLevelToPlayerSize: true,
          startLevel: dataSaver ? 0 : -1,
          maxBufferLength: dataSaver ? 12 : 30,
        });
        hlsRef.current = hls;
        hls.loadSource(streamData.streamUrl);
        hls.attachMedia(video);

        hls.on(Hls.Events.MANIFEST_PARSED, (_e, data) => {
          setBuffering(false);
          const opts: QualityOption[] = [{ index: -1, label: 'Auto' }];
          data.levels.forEach((lvl, idx) => {
            const label = lvl.height ? `${lvl.height}p` : `${Math.round(lvl.bitrate / 1000)} kbps`;
            opts.push({ index: idx, label });
          });
          setQualities(opts);
          if (dataSaver && data.levels.length > 0) {
            hls.currentLevel = 0;
            setSelectedQuality(0);
          }
          void video.play().catch(() => undefined);
        });

        hls.on(Hls.Events.ERROR, (_e, data) => {
          if (!data.fatal) return;
          if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
            const code = data.response?.code;
            if (code && code >= 400) {
              setPlayerError(
                `Stream unavailable (HTTP ${code}). Confirm the authorized HLS .m3u8 URL is active and permits browser playback (CORS).`
              );
            } else {
              setPlayerError(
                'Network or CORS error while loading the HLS stream. Check the URL, internet connection, and broadcaster CORS headers.'
              );
            }
            setBuffering(false);
          } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR && !mediaRecoveryAttempted) {
            mediaRecoveryAttempted = true;
            hls.recoverMediaError();
          } else {
            setPlayerError(
              'This HLS stream could not be decoded on this device. Confirm it is a valid .m3u8 broadcast.'
            );
            setBuffering(false);
          }
        });
      } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = streamData.streamUrl;
        video.addEventListener('loadedmetadata', onNativeReady);
        video.addEventListener('error', onNativeError);
      } else {
        setPlayerError('Your browser does not support HLS video streaming.');
        setBuffering(false);
      }
    } else if (streamData.streamType === 'dash') {
      try {
        const player = dashjs.MediaPlayer().create();
        dashRef.current = player;
        player.initialize(video, streamData.streamUrl, true);
        player.on(dashjs.MediaPlayer.events.STREAM_INITIALIZED, () => {
          setBuffering(false);
        });
        player.on(dashjs.MediaPlayer.events.ERROR, (ev) => {
          const detail =
            ev && typeof ev === 'object' && 'error' in ev && ev.error
              ? String((ev.error as { message?: string }).message || ev.error)
              : '';
          setPlayerError(
            detail
              ? `DASH stream unavailable: ${detail}`
              : 'Failed to load authorized DASH (.mpd) stream. Verify the URL is valid, online, and allows CORS playback.'
          );
          setBuffering(false);
        });
        video.addEventListener('error', onNativeError);
      } catch {
        setPlayerError(
          'Unable to initialize the DASH player for this URL. Verify it is a valid .mpd manifest.'
        );
        setBuffering(false);
      }
    }

    return () => {
      video.removeEventListener('loadedmetadata', onNativeReady);
      video.removeEventListener('error', onNativeError);
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      if (dashRef.current) {
        dashRef.current.reset();
        dashRef.current = null;
      }
    };
  }, [streamData, dataSaver, reloadKey]);

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) void v.play().catch(() => undefined);
    else v.pause();
  };

  const toggleMute = () => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setIsMuted(v.muted);
  };

  const toggleFullscreen = async () => {
    const el = containerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      await el.requestFullscreen?.().catch(() => undefined);
      setIsFullscreen(true);
    } else {
      await document.exitFullscreen?.().catch(() => undefined);
      setIsFullscreen(false);
    }
  };

  const selectQuality = (idx: number) => {
    setSelectedQuality(idx);
    setShowQualityMenu(false);
    if (hlsRef.current) {
      hlsRef.current.currentLevel = idx;
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-5xl rounded-2xl border border-[#1C2940] bg-[#0B1220] overflow-hidden shadow-2xl">
        {/* Match Bar */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-[#1C2940] flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-[#8B9BB4] flex-wrap">
              {isPreviewMode && (
                <>
                  <span className="text-[#00C853] font-mono font-semibold">ADMIN TEST</span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span className="truncate">{match.leagueName}</span>
              <span aria-hidden="true">·</span>
              <span
                className={
                  (previewOverride?.accessTier || match.accessTier) === 'premium'
                    ? 'text-amber-400 font-semibold'
                    : 'text-[#00C853] font-semibold'
                }
              >
                {(previewOverride?.accessTier || match.accessTier).toUpperCase()}
              </span>
              {!isPreviewMode && match.status === 'live' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-red-400 font-semibold">LIVE</span>
                </>
              )}
            </div>
            <h2 className="text-base sm:text-lg font-semibold text-[#F5F8FA] truncate">
              {displayTitle}
              {!isPreviewMode && match.status !== 'upcoming' && (
                <span className="ml-3 font-mono tabular-nums text-[#00C853]">
                  {match.homeScore} - {match.awayScore}
                </span>
              )}
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close player"
            className="p-2 rounded-lg text-[#8B9BB4] hover:text-white hover:bg-[#111B30] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Viewport */}
        <div ref={containerRef} className="relative aspect-video bg-black flex items-center justify-center">
          {loadingAuth && (
            <div className="flex flex-col items-center gap-2 text-sm text-[#CBD5E1]">
              <RefreshCw className="w-6 h-6 text-[#00C853] animate-spin" />
              <span>{isPreviewMode ? 'Preparing stream test...' : 'Verifying broadcast access...'}</span>
            </div>
          )}

          {!loadingAuth && authError && (
            <div className="max-w-md text-center p-6 space-y-4">
              {authError.code === 'premium' || authError.code === 'auth' ? (
                <Lock className="w-10 h-10 text-amber-400 mx-auto" />
              ) : (
                <AlertTriangle className="w-10 h-10 text-amber-400 mx-auto" />
              )}
              <p className="text-sm text-[#F5F8FA] leading-relaxed">{authError.message}</p>
              <div className="flex flex-wrap justify-center gap-3">
                {authError.code === 'auth' && !isPreviewMode && (
                  <button
                    onClick={() => { onClose(); onGoSignIn(); }}
                    className="px-4 py-2 text-sm font-medium rounded-lg bg-[#00C853] text-[#06090C] hover:bg-[#00a844] cursor-pointer"
                  >
                    Sign In / Register
                  </button>
                )}
                {(authError.code === 'premium' || authError.code === 'auth') && !isPreviewMode && (
                  <button
                    onClick={() => { onClose(); onGoPremium(); }}
                    className="px-4 py-2 text-sm font-medium rounded-lg bg-amber-400 text-[#06090C] hover:bg-amber-300 cursor-pointer"
                  >
                    View Premium Packages
                  </button>
                )}
                <button
                  onClick={() => setReloadKey((k) => k + 1)}
                  className="px-4 py-2 text-sm font-medium rounded-lg border border-[#1C2940] text-[#CBD5E1] hover:bg-[#111B30] cursor-pointer"
                >
                  Retry
                </button>
              </div>
            </div>
          )}

          {!loadingAuth && !authError && streamData?.streamType === 'embed' && (
            <iframe
              src={streamData.streamUrl}
              title={`${displayTitle} Authorized Broadcast`}
              className="w-full h-full border-0"
              allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
              sandbox="allow-scripts allow-same-origin allow-presentation allow-forms"
            />
          )}

          {!loadingAuth && !authError && streamData && streamData.streamType !== 'embed' && (
            <>
              <video
                ref={videoRef}
                playsInline
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onWaiting={() => setBuffering(true)}
                onPlaying={() => setBuffering(false)}
                className="w-full h-full object-contain bg-black"
              />

              {buffering && !playerError && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none bg-black/30">
                  <RefreshCw className="w-8 h-8 text-[#00C853] animate-spin" />
                </div>
              )}

              {playerError && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/85 p-6 text-center gap-3">
                  <AlertTriangle className="w-8 h-8 text-amber-400" />
                  <p className="text-sm text-[#F5F8FA] max-w-md leading-relaxed">{playerError}</p>
                  <button
                    onClick={() => setReloadKey((k) => k + 1)}
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#00C853] text-[#06090C] cursor-pointer"
                  >
                    Reconnect Stream
                  </button>
                </div>
              )}

              {/* Custom Controls Bar */}
              <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/95 via-black/60 to-transparent px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    onClick={togglePlay}
                    aria-label={isPlaying ? 'Pause' : 'Play'}
                    className="p-2 rounded-lg text-white hover:bg-white/10 cursor-pointer"
                  >
                    {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
                  </button>
                  <button
                    onClick={toggleMute}
                    aria-label={isMuted ? 'Unmute' : 'Mute'}
                    className="p-2 rounded-lg text-white hover:bg-white/10 cursor-pointer"
                  >
                    {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                  </button>
                  <button
                    onClick={() => setDataSaver((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer border transition-colors ${
                      dataSaver
                        ? 'border-[#00C853] bg-[#00C853]/20 text-[#00E676]'
                        : 'border-white/20 text-white/80 hover:text-white'
                    }`}
                    title="Prefer lower bitrate for slower mobile networks"
                  >
                    <Wifi className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{dataSaver ? 'Data Saver On' : 'Data Saver'}</span>
                  </button>
                </div>

                <div className="flex items-center gap-2 relative">
                  {streamData.streamType === 'hls' && (
                    <div className="relative">
                      <button
                        onClick={() => setShowQualityMenu((v) => !v)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-white hover:bg-white/10 cursor-pointer"
                      >
                        <Settings2 className="w-4 h-4" />
                        <span>{qualities.find((q) => q.index === selectedQuality)?.label || 'Auto'}</span>
                      </button>
                      {showQualityMenu && (
                        <div className="absolute bottom-10 right-0 w-32 rounded-lg border border-[#1C2940] bg-[#0B1220] py-1 shadow-xl z-20">
                          {qualities.map((q) => (
                            <button
                              key={q.index}
                              onClick={() => selectQuality(q.index)}
                              className={`w-full text-left px-3 py-1.5 text-xs cursor-pointer ${
                                selectedQuality === q.index
                                  ? 'text-[#00C853] font-medium bg-[#111B30]'
                                  : 'text-[#CBD5E1] hover:bg-[#111B30]'
                              }`}
                            >
                              {q.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                  <button
                    onClick={() => void toggleFullscreen()}
                    aria-label="Toggle fullscreen"
                    className="p-2 rounded-lg text-white hover:bg-white/10 cursor-pointer"
                  >
                    {isFullscreen ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer Info */}
        <div className="px-4 sm:px-6 py-3 bg-[#090F1C] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-[#8B9BB4]">
          <span className="truncate">
            {streamData?.streamType === 'embed'
              ? 'Official broadcaster embed · If blank, the broadcaster blocks iframe embedding.'
              : match.venue || 'Official Venue'}
          </span>
          <div className="flex items-center gap-3 min-w-0">
            <span className="truncate">
              {streamData?.authorizedSourceNote || match.broadcasterNote}
            </span>
            {streamData?.streamType === 'embed' && isPreviewMode && (
              <a
                href={streamData.streamUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#00C853] hover:underline shrink-0"
              >
                <ExternalLink className="w-3.5 h-3.5" /> Open
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
