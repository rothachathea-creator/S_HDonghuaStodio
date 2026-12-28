import { useEffect, useMemo } from 'react';
import { ChevronLeft, ChevronRight, Crown, Play, X } from 'lucide-react';
import type { Episode, Movie } from '../data/movies';
import { triggerHaptic } from '../types/telegram';

interface VideoPlayerModalProps {
  movie: Movie;
  episode: Episode;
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
export function resolveEmbedUrl(rawUrl: string | null | undefined): string {
  if (!rawUrl) return '';
  const url = extractIframeSrc(rawUrl);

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
        }
        return embed;
      }
    }

    // youtube.com
    if (parsed.hostname.includes('youtube.com')) {
      // /embed/VIDEO_ID
      if (parsed.pathname.startsWith('/embed/')) {
        return url.includes('autoplay=')
          ? url
          : `${url}${url.includes('?') ? '&' : '?'}autoplay=1`;
      }

      // /shorts/VIDEO_ID
      if (parsed.pathname.startsWith('/shorts/')) {
        const videoId = parsed.pathname.replace('/shorts/', '');
        return `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0`;
      }

      // /watch?v=VIDEO_ID
      const v = parsed.searchParams.get('v');
      if (v) {
        let embed = `https://www.youtube.com/embed/${v}?autoplay=1&rel=0`;
        const t = parsed.searchParams.get('t');
        if (t) {
          const start = parseInt(t, 10);
          if (!Number.isNaN(start)) embed += `&start=${start}`;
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
      return `https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1&rel=0`;
    }
  }

  // 2. Bunny Stream URLs (https://iframe.mediadelivery.net/embed/... or /play/...)
  if (url.includes('mediadelivery.net/play/')) {
    let embed = url.replace('/play/', '/embed/');
    if (!embed.includes('autoplay=')) {
      embed += embed.includes('?') ? '&autoplay=true' : '?autoplay=true';
    }
    return embed;
  }

  if (url.includes('mediadelivery.net/embed/')) {
    let embed = url;
    if (!embed.includes('autoplay=')) {
      embed += embed.includes('?') ? '&autoplay=true' : '?autoplay=true';
    }
    return embed;
  }

  return url;
}

export function VideoPlayerModal({
  movie,
  episode,
  onClose,
  onSelectEpisode,
  onOpenSubscription,
}: VideoPlayerModalProps) {
  const videoUrl = episode.video_url?.trim() ?? '';
  const isDirect = useMemo(() => isDirectVideoUrl(videoUrl), [videoUrl]);
  const isHls = useMemo(() => isHlsUrl(videoUrl), [videoUrl]);
  const embedUrl = useMemo(() => (!isDirect ? resolveEmbedUrl(videoUrl) : ''), [isDirect, videoUrl]);

  const currentIndex = movie.episodes.findIndex((ep) => ep.id === episode.id);
  const prevEpisode = currentIndex > 0 ? movie.episodes[currentIndex - 1] : null;
  const nextEpisode =
    currentIndex >= 0 && currentIndex < movie.episodes.length - 1
      ? movie.episodes[currentIndex + 1]
      : null;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const episodeTitle = episode.title || `ភាគទី ${episode.episode_number}`;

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
                <span className="rounded bg-[#f5b400]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#f5b400]">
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
                title="ជាវគម្រោងសមាជិក (VIP) $1.25 / 30 ថ្ងៃ"
              >
                <Crown className="h-3 w-3 fill-current" />
                <span>ជាវ VIP</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onClose();
              }}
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
          {!videoUrl ? (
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
              controls
              autoPlay
              playsInline
              key={videoUrl}
              className="w-full aspect-video rounded-lg bg-black"
              src={videoUrl}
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
                  triggerHaptic('light');
                  onSelectEpisode(prevEpisode);
                }
              }}
              className="flex items-center gap-1 rounded-lg border border-[#2f2f2f] bg-[#222222] px-3 py-1.5 text-xs font-medium text-[#e5e5e5] transition-colors hover:border-[#f5b400]/50 hover:bg-[#2a2a2a] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>ភាគមុន</span>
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
                  triggerHaptic('light');
                  onSelectEpisode(nextEpisode);
                }
              }}
              className="flex items-center gap-1 rounded-lg border border-[#2f2f2f] bg-[#222222] px-3 py-1.5 text-xs font-medium text-[#e5e5e5] transition-colors hover:border-[#f5b400]/50 hover:bg-[#2a2a2a] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <span>ភាគបន្ទាប់</span>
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
                  return (
                    <button
                      key={ep.id}
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        onSelectEpisode(ep);
                      }}
                      className={`flex h-8 shrink-0 items-center gap-1 rounded-lg px-2.5 text-xs font-medium transition-colors ${
                        isCurrent
                          ? 'bg-[#f5b400] text-[#121212] font-bold'
                          : 'bg-[#222222] text-[#d4d4d4] hover:bg-[#2c2c2c] hover:text-white'
                      }`}
                      title={ep.title || `ភាគទី ${ep.episode_number}`}
                    >
                      {ep.video_url && !isCurrent && (
                        <Play className="h-2.5 w-2.5 fill-current text-[#f5b400]" />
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
