import { useEffect, useState } from 'react';
import { Bookmark, Check, Crown, Loader2, Lock, Play, Sparkles, X } from 'lucide-react';
import { getMovieYear, type Episode, type Movie } from '../data/movies';
import { checkEpisodeAccess, type UserProfile } from '../utils/vipAccess';
import { triggerHaptic } from '../types/telegram';
import { PosterImage } from './PosterImage';
import { VideoPlayerModal } from './VideoPlayerModal';

interface MovieDetailSheetProps {
  movie: Movie | null;
  isSaved: boolean;
  isSending?: boolean;
  userProfile?: UserProfile | null;
  purchasedMovieIds?: string[];
  onClose: () => void;
  onToggleSave: (movieId: string) => void;
  onPlayEpisode: (movie: Movie, episode: Episode) => void;
  onOpenSubscription?: (movie: Movie | null, planId?: 'vip_subscription' | 'single_movie' | 'vip_monthly') => void;
}

export function MovieDetailSheet({
  movie,
  isSaved,
  isSending = false,
  userProfile = null,
  purchasedMovieIds = [],
  onClose,
  onToggleSave,
  onPlayEpisode,
  onOpenSubscription,
}: MovieDetailSheetProps) {
  const [selectedEpisodeId, setSelectedEpisodeId] = useState<string | null>(null);
  const [playingEpisode, setPlayingEpisode] = useState<Episode | null>(null);

  useEffect(() => {
    setSelectedEpisodeId(movie?.episodes[0]?.id ?? null);
    setPlayingEpisode(null);
  }, [movie?.id]);

  useEffect(() => {
    if (!movie) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (playingEpisode) {
          setPlayingEpisode(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [movie, playingEpisode, onClose]);

  if (!movie) return null;

  const activeEpisode =
    movie.episodes.find((ep) => ep.id === selectedEpisodeId) ?? movie.episodes[0] ?? null;
  const activeEpisodeAccess = activeEpisode
    ? checkEpisodeAccess(activeEpisode, movie, userProfile, purchasedMovieIds)
    : false;
  const year = getMovieYear(movie.created_at);

  const handleEpisodeClick = (ep: Episode) => {
    setSelectedEpisodeId(ep.id);
    triggerHaptic('light');
    if (ep.video_url) {
      // Direct in-app player modal (does NOT call send-video, does NOT close app)
      // VideoPlayerModal will show the video if hasAccess, or the locked overlay with KHQR button if !hasAccess
      setPlayingEpisode(ep);
    } else {
      const hasAccess = checkEpisodeAccess(ep, movie, userProfile, purchasedMovieIds);
      if (!hasAccess) {
        onOpenSubscription?.(movie, 'single_movie');
      }
    }
  };

  const handleWatchButtonClick = () => {
    if (!activeEpisode) return;
    triggerHaptic('medium');

    const hasAccess = checkEpisodeAccess(activeEpisode, movie, userProfile, purchasedMovieIds);

    if (activeEpisode.video_url) {
      // Open embedded video player modal directly inside Telegram Mini App
      // VideoPlayerModal will show the video if hasAccess, or the locked overlay with KHQR button if !hasAccess
      setPlayingEpisode(activeEpisode);
    } else {
      if (!hasAccess) {
        onOpenSubscription?.(movie, 'single_movie');
        return;
      }
      // Fallback for episodes configured via Telegram bot delivery
      onPlayEpisode(movie, activeEpisode);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-6"
        role="dialog"
        aria-modal="true"
        aria-labelledby="movie-detail-title"
        onClick={onClose}
      >
        <div
          className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-[#181818] border border-[#2c2c2c] shadow-2xl sm:rounded-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div
            className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-[#3a3a3a] sm:hidden"
            aria-hidden="true"
          />

          <div className="relative h-52 w-full shrink-0 overflow-hidden bg-[#121212] sm:h-64">
            <PosterImage
              src={movie.backdrop_url ?? movie.poster_url}
              alt={movie.title}
              title={movie.title}
              className="h-full w-full object-cover"
            />
            <div
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#181818] via-[#181818]/45 to-black/25"
              aria-hidden="true"
            />
            <button
              type="button"
              onClick={onClose}
              aria-label="បិទ"
              className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-black/55 text-[#f5f5f5] backdrop-blur-sm transition-colors hover:bg-black/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5b400]"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="absolute inset-x-0 bottom-0 px-5 pb-4 sm:px-6">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#d4d4d4]">
                <span
                  className={
                    movie.is_vip
                      ? 'font-semibold text-[#f5b400]'
                      : 'font-medium text-[#e5e5e5]'
                  }
                >
                  {movie.is_vip ? 'VIP' : 'ឥតគិតថ្លៃ'}
                </span>
                <span aria-hidden="true">·</span>
                <span>{movie.category}</span>
                {year && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{year}</span>
                  </>
                )}
              </div>
              <h2
                id="movie-detail-title"
                className="mt-1.5 text-2xl font-bold leading-tight text-[#f5f5f5] sm:text-3xl"
              >
                {movie.title}
              </h2>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-6">
            {movie.description && (
              <p className="text-sm leading-relaxed text-[#cfcfcf] sm:text-[15px]">
                {movie.description}
              </p>
            )}

            {/* VIP Subscription / Buy Movie Banner */}
            {(movie.is_vip || movie.episodes.some((e) => e.is_vip)) && (
              <div className="mt-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 rounded-2xl border border-[#f5b400]/30 bg-gradient-to-r from-[#261f12] via-[#1f1b13] to-[#1a1a1a] p-3.5">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#f5b400]/20 text-[#f5b400] border border-[#f5b400]/30">
                    <Crown className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[#f5b400]">
                      {movie.is_vip ? 'ភាពយន្តសមាជិក VIP' : 'មានភាគ VIP'}
                    </p>
                    <p className="text-[11px] text-[#cfcfcf]">
                      ជាវគម្រោង $3.00 / 30 ថ្ងៃ ឬទិញរឿងនេះមួយចប់ 5,000៛
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    onOpenSubscription?.(movie, 'single_movie');
                  }}
                  className="flex min-h-[36px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl bg-[#f5b400] px-3.5 text-xs font-bold text-[#121212] transition-colors hover:bg-[#ffc31f] active:scale-[0.98]"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>ជាវ VIP / បង់ប្រាក់</span>
                </button>
              </div>
            )}

            <div className="mt-6">
              <div className="mb-3 flex items-center justify-between border-b border-[#2a2a2a] pb-2">
                <h3 className="text-sm font-semibold text-[#f5f5f5]">បញ្ជីភាគ</h3>
                <span className="tabular-nums text-xs text-[#a3a3a3]">
                  {movie.episodes.length} ភាគ
                </span>
              </div>

              {movie.episodes.length > 0 ? (
                <ul className="divide-y divide-[#252525]">
                  {movie.episodes.map((ep) => {
                    const isActive = activeEpisode?.id === ep.id;
                    const hasVideo = Boolean(ep.video_url);
                    const epAccess = checkEpisodeAccess(ep, movie, userProfile, purchasedMovieIds);
                    const isLocked = ep.is_vip && !epAccess;

                    return (
                      <li key={ep.id}>
                        <button
                          type="button"
                          onClick={() => handleEpisodeClick(ep)}
                          className={`flex min-h-[52px] w-full items-center justify-between gap-3 px-2.5 py-2.5 text-left transition-colors rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5b400] ${
                            isActive
                              ? 'bg-[#f5b400]/10 text-[#f5b400]'
                              : 'text-[#e5e5e5] hover:bg-white/[0.04]'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                                hasVideo
                                  ? 'bg-[#f5b400]/15 text-[#f5b400]'
                                  : 'bg-[#262626] text-[#a3a3a3]'
                              }`}
                            >
                              {hasVideo ? (
                                isLocked ? (
                                  <Lock className="h-3 w-3" />
                                ) : (
                                  <Play className="h-3 w-3 fill-current ml-0.5" />
                                )
                              ) : (
                                ep.episode_number
                              )}
                            </span>
                            <span className="truncate text-sm font-medium">
                              {ep.title || `ភាគទី ${ep.episode_number}`}
                            </span>
                          </div>

                          <span className="flex shrink-0 items-center gap-2 text-xs">
                            {hasVideo && (
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                  isLocked
                                    ? 'bg-[#f5b400]/15 text-[#f5b400]'
                                    : 'bg-emerald-500/15 text-emerald-400'
                                }`}
                              >
                                {isLocked ? 'VIP' : 'ទស្សនា'}
                              </span>
                            )}
                            <span
                              className={`flex items-center gap-1 ${
                                ep.is_vip
                                  ? 'font-semibold text-[#f5b400]'
                                  : 'font-normal text-[#a3a3a3]'
                              }`}
                            >
                              {isLocked && <Lock className="h-3 w-3" />}
                              <span>{ep.is_vip ? 'VIP' : 'ឥតគិតថ្លៃ'}</span>
                            </span>
                            {isActive && <Check className="h-4 w-4 text-[#f5b400]" />}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="py-6 text-center text-sm text-[#a3a3a3]">
                  មិនទាន់មានភាគសម្រាប់រឿងនេះទេ
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5 border-t border-[#2a2a2a] bg-[#181818] px-5 py-3.5 pb-safe sm:px-6">
            {(movie.is_vip || activeEpisode?.is_vip) && onOpenSubscription && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  onOpenSubscription(movie, 'single_movie');
                }}
                title="ជាវគម្រោងសមាជិក (VIP) ឬទិញរឿងមួយចប់"
                className="flex h-12 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#f5b400]/40 bg-[#f5b400]/15 px-3.5 text-xs font-bold text-[#f5b400] transition-colors hover:bg-[#f5b400]/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5b400]"
              >
                <Crown className="h-4 w-4" />
                <span className="hidden sm:inline">ជាវ VIP</span>
              </button>
            )}

            <button
              type="button"
              disabled={!activeEpisode || isSending}
              onClick={handleWatchButtonClick}
              className="flex h-12 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#f5b400] px-5 text-sm font-semibold text-[#121212] transition-colors duration-150 hover:bg-[#ffc31f] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5b400] focus-visible:ring-offset-2 focus-visible:ring-offset-[#181818]"
            >
              {isSending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : activeEpisode?.is_vip && !activeEpisodeAccess ? (
                <Lock className="h-4 w-4" />
              ) : (
                <Play className="h-4 w-4 fill-current" />
              )}
              <span>
                {isSending
                  ? 'កំពុងផ្ញើវីដេអូ...'
                  : activeEpisode
                    ? activeEpisode.is_vip
                      ? `ទស្សនា VIP (ភាគ ${activeEpisode.episode_number})`
                      : `ទស្សនាភាគ ${activeEpisode.episode_number}`
                    : 'មិនទាន់មានភាគ'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSave(movie.id)}
              aria-pressed={isSaved}
              className="flex h-12 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#343434] bg-[#222222] px-4 text-sm font-medium text-[#f5f5f5] transition-colors duration-150 hover:border-[#f5b400]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5b400]"
            >
              <Bookmark
                className={`h-4 w-4 ${isSaved ? 'fill-[#f5b400] text-[#f5b400]' : 'text-[#f5f5f5]'}`}
              />
              <span>{isSaved ? 'បានរក្សាទុក' : 'រក្សាទុក'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Embedded Video Player Modal (direct in-app playback) */}
      {playingEpisode && (
        <VideoPlayerModal
          movie={movie}
          episode={playingEpisode}
          userProfile={userProfile}
          purchasedMovieIds={purchasedMovieIds}
          onClose={() => setPlayingEpisode(null)}
          onSelectEpisode={(ep) => {
            setSelectedEpisodeId(ep.id);
            setPlayingEpisode(ep);
          }}
          onOpenSubscription={
            onOpenSubscription ? () => onOpenSubscription(movie, 'single_movie') : undefined
          }
        />
      )}
    </>
  );
}
