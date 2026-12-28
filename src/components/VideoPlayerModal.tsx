import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Clock, Crown, Lock, Play, X } from 'lucide-react';
import type { Episode, Movie } from '../data/movies';
import { checkEpisodeAccess, type UserProfile } from '../utils/vipAccess';
import {
  formatDuration,
  getMovieWatchProgress,
  saveWatchProgress,
} from '../utils/watchHistory';
import { triggerHaptic } from '../types/telegram';

interface VideoPlayerModalProps {
  movie: Movie;
  episode: Episode;
  userProfile?: UserProfile | null;
  purchasedMovieIds?: string[];
  onClose: () => void;
  onSelectEpisode: (episode: Episode) => void;
  onOpenSubscription?: () => void;
}

/**
 * Extracts a URL if the user pasted a raw <iframe> HTML snippet.
 */
function extractIframeSrc(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.includes('<iframe') && trimmed.includes('src=')) {
    const match = trimmed.match(/src=["']([^"']+)["']/i);
    if (match && match[1]) {
      return match[1].trim();
    }
  }
  return trimmed;
}

/**
 * Determines whether the URL points directly to an MP4, HLS (.m3u8), or other native video file.
 */
export function isDirectVideoUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  const clean = extractIframeSrc(url);
  try {
    const parsed = new URL(clean);
    const path = parsed.pathname.toLowerCase();
    return (
      path.endsWith('.mp4') ||
      path.endsWith('.m3u8') ||
      path.endsWith('.webm') ||
      path.endsWith('.mov') ||
      path.endsWith('.ts') ||
      path.endsWith('.mkv')
    );
  } catch {
    const path = clean.split('?')[0].toLowerCase();
    return (
      path.endsWith('.mp4') ||
      path.endsWith('.m3u8') ||
      path.endsWith('.webm') ||
      path.endsWith('.mov') ||
      path.endsWith('.ts') ||
      path.endsWith('.mkv')
    );
  }
}

/**
 * Determines whether the URL is an HLS (.m3u8) stream.
 */
export function isHlsUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  const clean = extractIframeSrc(url);
  try {
    const parsed = new URL(clean);
    return parsed.pathname.toLowerCase().endsWith('.m3u8');
  } catch {
    return clean.split('?')[0].toLowerCase().endsWith('.m3u8');
  }
}

/**
 * Resolves embed URLs for Bunny Stream, YouTube, and other web iframes.
 */
export function resolveEmbedUrl(
  rawUrl: string | null | undefined,
  startTimeSeconds?: number
): string {
  if (!rawUrl) return '';
  const url = extractIframeSrc(rawUrl);
  const startSec = Math.floor(startTimeSeconds || 0);

  // 1. YouTube URLs
  try {
    const parsed = new URL(url);

    // youtu.be/VIDEO_ID
    if (parsed.hostname === 'youtu.be') {
      const videoId = parsed.pathname.replace(/^\//, '');
      if (videoId) {
        let embed = `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0`;
        const t = parsed.searchParams.get('t');
        if (t) {
          const start = parseInt(t, 10);
          if (!Number.isNaN(start)) embed += `&start=${start}`;
        } else if (startSec > 5) {
          embed += `&start=${startSec}`;
        }
        return embed;
      }
    }

    // youtube.com
    if (parsed.hostname.includes('youtube.com')) {
      // /embed/VIDEO_ID
      if (parsed.pathname.startsWith('/embed/')) {
        let embed = url.includes('autoplay=')
          ? url
          : `${url}${url.includes('?') ? '&' : '?'}autoplay=1`;
        if (!embed.includes('start=') && startSec > 5) {
          embed += `&start=${startSec}`;
        }
        return embed;
      }

      // /shorts/VIDEO_ID
      if (parsed.pathname.startsWith('/shorts/')) {
        const videoId = parsed.pathname.replace('/shorts/', '');
        let embed = `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0`;
        if (startSec > 5) embed += `&start=${startSec}`;
        return embed;
      }

      // /watch?v=VIDEO_ID
      const v = parsed.searchParams.get('v');
      if (v) {
        let embed = `https://www.youtube.com/embed/${v}?autoplay=1&rel=0`;
        const t = parsed.searchParams.get('t');
        if (t) {
          const start = parseInt(t, 10);
          if (!Number.isNaN(start)) embed += `&start=${start}`;
        } else if (startSec > 5) {
          embed += `&start=${startSec}`;
        }
        return embed;
      }
    }
  } catch {
    // Fall back to regex for malformed YouTube links
    const ytMatch = url.match(
      /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/
    );
    if (ytMatch && ytMatch[1]) {
      let embed = `https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1&rel=0`;
      if (startSec > 5) embed += `&start=${startSec}`;
      return embed;
    }
  }

  // 2. Bunny Stream URLs (https://iframe.mediadelivery.net/embed/... or /play/...)
  if (url.includes('mediadelivery.net/play/')) {
    let embed = url.replace('/play/', '/embed/');
    if (!embed.includes('autoplay=')) {
      embed += embed.includes('?') ? '&autoplay=true' : '?autoplay=true';
    }
    if (startSec > 5 && !embed.includes('start=')) {
      embed += `&start=${startSec}`;
    }
    return embed;
  }

  if (url.includes('mediadelivery.net/embed/')) {
    let embed = url;
    if (!embed.includes('autoplay=')) {
      embed += embed.includes('?') ? '&autoplay=true' : '?autoplay=true';
    }
    if (startSec > 5 && !embed.includes('start=')) {
      embed += `&start=${startSec}`;
    }
    return embed;
  }

  return url;
}

export function VideoPlayerModal({
  movie,
  episode,
  userProfile = null,
  purchasedMovieIds = [],
  onClose,
  onSelectEpisode,
  onOpenSubscription,
}: VideoPlayerModalProps) {
  const hasAccess = checkEpisodeAccess(episode, movie, userProfile, purchasedMovieIds);
  const videoUrl = episode.video_url?.trim() ?? '';
  const isDirect = useMemo(() => isDirectVideoUrl(videoUrl), [videoUrl]);
  const isHls = useMemo(() => isHlsUrl(videoUrl), [videoUrl]);

  const episodeTitle = episode.title || `ភាគទី ${episode.episode_number}`;

  // Look up prior saved watch progress for this exact episode
  const initialSavedTime = useMemo(() => {
    const existing = getMovieWatchProgress(movie.id);
    if (existing && String(existing.episodeId) === String(episode.id)) {
      return existing.progressSeconds > 5 ? existing.progressSeconds : 0;
    }
    return 0;
  }, [movie.id, episode.id]);

  const embedUrl = useMemo(
    () => (!isDirect ? resolveEmbedUrl(videoUrl, initialSavedTime) : ''),
    [isDirect, videoUrl, initialSavedTime]
  );

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lastSavedTimeRef = useRef<number>(initialSavedTime);
  const [resumeNotice, setResumeNotice] = useState<string | null>(null);

  // Persistent progress recorder
  const recordProgress = useCallback(
    (currentTime: number, totalDuration: number) => {
      if (!hasAccess || !videoUrl) return;
      const duration = totalDuration > 0 ? totalDuration : 1440;
      const progress = Math.max(0, Math.min(currentTime, duration));
      lastSavedTimeRef.current = progress;

      saveWatchProgress({
        movieId: movie.id,
        movieTitle: movie.title,
        posterUrl: movie.poster_url,
        category: movie.category,
        isVip: movie.is_vip,
        episodeId: episode.id,
        episodeNumber: episode.episode_number,
        episodeTitle,
        progressSeconds: progress,
        durationSeconds: duration,
        videoUrl,
      });
    },
    [hasAccess, videoUrl, movie, episode, episodeTitle]
  );

  // Native video event handlers
  const handleVideoLoadedMetadata = () => {
    const video = videoRef.current;
    if (!video) return;

    if (initialSavedTime > 5 && initialSavedTime < (video.duration || 1440) - 10) {
      video.currentTime = initialSavedTime;
      setResumeNotice(`បានបន្តពី ${formatDuration(initialSavedTime)}`);
      window.setTimeout(() => setResumeNotice(null), 3500);
    }
  };

  const handleVideoTimeUpdate = () => {
    const video = videoRef.current;
    if (!video) return;
    const current = video.currentTime;
    if (Math.abs(current - lastSavedTimeRef.current) >= 4) {
      recordProgress(current, video.duration || 1440);
    }
  };

  const handleVideoEnded = () => {
    const video = videoRef.current;
    if (!video) return;
    recordProgress(video.duration || 1440, video.duration || 1440);
  };

  // Iframe active timer progress tracker
  useEffect(() => {
    if (isDirect || !hasAccess || !videoUrl) return;

    if (initialSavedTime > 5) {
      setResumeNotice(`បានបន្តពី ${formatDuration(initialSavedTime)}`);
      const timer = window.setTimeout(() => setResumeNotice(null), 3500);
      return () => window.clearTimeout(timer);
    }

    let elapsed = initialSavedTime;
    const interval = window.setInterval(() => {
      elapsed += 3;
      recordProgress(elapsed, 1440);
    }, 3000);

    return () => {
      window.clearInterval(interval);
      recordProgress(elapsed, 1440);
    };
  }, [isDirect, hasAccess, videoUrl, initialSavedTime, recordProgress]);

  const handleCloseModal = () => {
    if (isDirect && videoRef.current) {
      recordProgress(videoRef.current.currentTime, videoRef.current.duration || 1440);
    }
    triggerHaptic('light');
    onClose();
  };

  const handleSwitchEpisode = (targetEp: Episode) => {
    if (isDirect && videoRef.current) {
      recordProgress(videoRef.current.currentTime, videoRef.current.duration || 1440);
    }
    triggerHaptic('light');
    onSelectEpisode(targetEp);
  };

  const currentIndex = movie.episodes.findIndex((ep) => ep.id === episode.id);
  const prevEpisode = currentIndex > 0 ? movie.episodes[currentIndex - 1] : null;
  const nextEpisode =
    currentIndex >= 0 && currentIndex < movie.episodes.length - 1
      ? movie.episodes[currentIndex + 1]
      : null;

  const prevHasAccess = prevEpisode
    ? checkEpisodeAccess(prevEpisode, movie, userProfile, purchasedMovieIds)
    : false;
  const nextHasAccess = nextEpisode
    ? checkEpisodeAccess(nextEpisode, movie, userProfile, purchasedMovieIds)
    : false;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleCloseModal();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleCloseModal]);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/85 backdrop-blur-md p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="video-modal-title"
      onClick={onClose}
    >
      <div
        className="relative flex w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#2c2c2c] bg-[#181818] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header with title and clear close button (×) */}
        <div className="flex items-center justify-between border-b border-[#262626] bg-[#1a1a1a] px-4 py-3 sm:px-6">
          <div className="min-w-0 flex-1 pr-3">
            <div className="flex items-center gap-2">
              <span className="truncate text-xs font-medium text-[#f5b400]">
                {movie.title}
              </span>
              {episode.is_vip && (
                <span className="flex items-center gap-1 rounded bg-[#f5b400]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#f5b400]">
                  {!hasAccess && <Lock className="h-2.5 w-2.5" />}
                  VIP
                </span>
              )}
            </div>
            <h2
              id="video-modal-title"
              className="mt-0.5 truncate text-base font-bold text-[#f5f5f5] sm:text-lg"
            >
              {episodeTitle}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {onOpenSubscription && (episode.is_vip || movie.is_vip) && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  onOpenSubscription();
                }}
                className="flex items-center gap-1 rounded-full bg-[#f5b400] px-2.5 py-1 text-xs font-bold text-[#121212] transition-colors hover:bg-[#ffc31f]"
                title="ជាវគម្រោងសមាជិក (VIP) 5,000៛ / 30 ថ្ងៃ"
              >
                <Crown className="h-3 w-3 fill-current" />
                <span>ជាវ VIP</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleCloseModal}
              aria-label="បិទកម្មវិធីចាក់វីដេអូ"
              title="បិទ (ត្រឡប់ទៅបញ្ជីភាគ)"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#262626] text-[#f5f5f5] transition-colors hover:bg-[#333333] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5b400]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Video Screen Area */}
        <div className="relative w-full bg-black p-2 sm:p-4">
          {/* Resume Toast Notice */}
          {resumeNotice && (
            <div className="absolute top-4 left-4 z-20 flex items-center gap-1.5 rounded-lg bg-[#121212]/90 border border-[#f5b400]/50 px-3 py-1.5 text-xs font-bold text-[#f5b400] shadow-xl backdrop-blur-md transition-opacity">
              <Clock className="h-3.5 w-3.5" />
              <span>{resumeNotice}</span>
            </div>
          )}

          {!hasAccess ? (
            /* VIP Locked Overlay - DO NOT render <iframe> or <video> tag at all */
            <div
              data-testid="vip-locked-overlay"
              className="relative flex aspect-video w-full flex-col items-center justify-center overflow-hidden rounded-xl border border-[#f5b400]/30 bg-gradient-to-b from-[#1c1810] via-[#14120e] to-[#0d0d0d] p-6 text-center shadow-2xl"
            >
              {/* Radial gradient background accent */}
              <div
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(245,180,0,0.12),transparent_70%)]"
                aria-hidden="true"
              />

              {/* Crown and Lock Icon */}
              <div className="relative mb-3.5 flex items-center justify-center">
                <div className="flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-2xl border border-[#f5b400]/40 bg-gradient-to-tr from-[#f5b400]/25 via-[#f5b400]/15 to-[#f5b400]/5 text-[#f5b400] shadow-lg shadow-[#f5b400]/15">
                  <div className="relative flex items-center justify-center">
                    <Crown className="h-8 w-8 sm:h-10 sm:w-10 fill-current drop-shadow" />
                    <div className="absolute -bottom-1.5 -right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-[#181818] border border-[#f5b400] text-[#f5b400]">
                      <Lock className="h-3.5 w-3.5" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Locked text */}
              <div className="relative z-10 max-w-md px-2">
                <span className="inline-block rounded-full bg-[#f5b400]/15 px-3 py-0.5 text-[11px] font-bold text-[#f5b400] border border-[#f5b400]/30 mb-2">
                  VIP ONLY
                </span>
                <h3 className="text-lg font-bold text-[#f5f5f5] sm:text-xl">
                  ភាគនេះសម្រាប់តែសមាជិក VIP ប៉ុណ្ណោះ
                </h3>
                <p className="mt-1.5 text-xs sm:text-sm text-[#b8b8b8]">
                  សូមជាវគម្រោងសមាជិក VIP ឬទិញរឿងនេះដើម្បីទស្សនាភាគនេះ និងគ្រប់ភាគទាំងអស់ដោយគ្មានដែនកំណត់។
                </p>
              </div>

              {/* Prominent Yellow Button */}
              <div className="relative z-10 mt-5 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('medium');
                    onOpenSubscription?.();
                  }}
                  className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#f5b400] px-6 py-2.5 text-sm font-bold text-[#121212] shadow-xl shadow-[#f5b400]/25 transition-all duration-150 hover:bg-[#ffc31f] hover:scale-[1.02] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5b400]"
                >
                  <Crown className="h-4 w-4 fill-current" />
                  <span>ជាវគម្រោង VIP / ទិញរឿងនេះ</span>
                </button>
              </div>
            </div>
          ) : !videoUrl ? (
            <div className="flex aspect-video w-full flex-col items-center justify-center rounded-lg bg-[#141414] p-6 text-center text-[#a3a3a3]">
              <p className="text-sm">មិនទាន់មានតំណវីដេអូ (video_url) សម្រាប់ភាគនេះទេ។</p>
              <button
                type="button"
                onClick={onClose}
                className="mt-4 rounded-xl bg-[#262626] px-4 py-2 text-xs font-semibold text-[#f5f5f5] hover:bg-[#333333]"
              >
                ត្រឡប់ទៅបញ្ជីភាគ
              </button>
            </div>
          ) : isDirect ? (
            /* Direct MP4/HLS links using native <video> */
            <video
              ref={videoRef}
              controls
              autoPlay
              playsInline
              key={videoUrl}
              className="w-full aspect-video rounded-lg bg-black"
              src={videoUrl}
              onLoadedMetadata={handleVideoLoadedMetadata}
              onTimeUpdate={handleVideoTimeUpdate}
              onEnded={handleVideoEnded}
              onPause={() => {
                if (videoRef.current) {
                  recordProgress(videoRef.current.currentTime, videoRef.current.duration || 1440);
                }
              }}
            >
              <source
                src={videoUrl}
                type={isHls ? 'application/x-mpegURL' : 'video/mp4'}
              />
              <p className="p-4 text-center text-sm text-[#a3a3a3]">
                កម្មវិធីរុករករបស់អ្នកមិនគាំទ្រការចាក់វីដេអូនេះទេ។
              </p>
            </video>
          ) : (
            /* Bunny Stream embed URLs & YouTube links inside responsive 16:9 iframe */
            <div className="relative w-full aspect-video overflow-hidden rounded-lg bg-black">
              <iframe
                key={embedUrl}
                src={embedUrl}
                title={`${movie.title} - ${episodeTitle}`}
                allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
                className="w-full aspect-video rounded-lg bg-black border-0"
              />
            </div>
          )}
        </div>

        {/* Bottom Control & Episode Switcher */}
        <div className="border-t border-[#262626] bg-[#181818] px-4 py-3 sm:px-6">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={!prevEpisode}
              onClick={() => {
                if (prevEpisode) {
                  handleSwitchEpisode(prevEpisode);
                }
              }}
              className="flex items-center gap-1 rounded-lg border border-[#2f2f2f] bg-[#222222] px-3 py-1.5 text-xs font-medium text-[#e5e5e5] transition-colors hover:border-[#f5b400]/50 hover:bg-[#2a2a2a] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>ភាគមុន</span>
              {prevEpisode?.is_vip && !prevHasAccess && (
                <Lock className="h-3 w-3 text-[#f5b400] ml-0.5" />
              )}
            </button>

            <span className="text-xs text-[#a3a3a3]">
              ភាគទី <strong className="text-[#f5f5f5]">{episode.episode_number}</strong> នៃ{' '}
              <strong className="text-[#f5f5f5]">{movie.episodes.length}</strong>
            </span>

            <button
              type="button"
              disabled={!nextEpisode}
              onClick={() => {
                if (nextEpisode) {
                  handleSwitchEpisode(nextEpisode);
                }
              }}
              className="flex items-center gap-1 rounded-lg border border-[#2f2f2f] bg-[#222222] px-3 py-1.5 text-xs font-medium text-[#e5e5e5] transition-colors hover:border-[#f5b400]/50 hover:bg-[#2a2a2a] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <span>ភាគបន្ទាប់</span>
              {nextEpisode?.is_vip && !nextHasAccess && (
                <Lock className="h-3 w-3 text-[#f5b400] mr-0.5" />
              )}
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Quick Episode Pills */}
          {movie.episodes.length > 1 && (
            <div className="mt-3 border-t border-[#262626] pt-2.5">
              <div className="mb-2 flex items-center justify-between text-xs text-[#a3a3a3]">
                <span>បញ្ជីភាគរហ័ស</span>
                <span className="text-[11px]">ចុចដើម្បីផ្លាស់ប្តូរភាគ</span>
              </div>
              <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-thin scrollbar-thumb-[#333]">
                {movie.episodes.map((ep) => {
                  const isCurrent = ep.id === episode.id;
                  const epAccess = checkEpisodeAccess(ep, movie, userProfile, purchasedMovieIds);
                  return (
                    <button
                      key={ep.id}
                      type="button"
                      onClick={() => handleSwitchEpisode(ep)}
                      className={`flex h-8 shrink-0 items-center gap-1 rounded-lg px-2.5 text-xs font-medium transition-colors ${
                        isCurrent
                          ? 'bg-[#f5b400] text-[#121212] font-bold'
                          : 'bg-[#222222] text-[#d4d4d4] hover:bg-[#2c2c2c] hover:text-white'
                      }`}
                      title={ep.title || `ភាគទី ${ep.episode_number}`}
                    >
                      {ep.video_url && !isCurrent && epAccess && (
                        <Play className="h-2.5 w-2.5 fill-current text-[#f5b400]" />
                      )}
                      {ep.is_vip && !epAccess && (
                        <Lock className={`h-2.5 w-2.5 ${isCurrent ? 'text-[#121212]' : 'text-[#f5b400]'}`} />
                      )}
                      <span>{ep.episode_number}</span>
                      {ep.is_vip && (
                        <span
                          className={`text-[9px] ${
                            isCurrent ? 'text-[#121212]' : 'text-[#f5b400]'
                          }`}
                        >
                          VIP
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
