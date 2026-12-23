import { useEffect, useState } from 'react';
import { Bookmark, Check, Play, X } from 'lucide-react';
import type { Movie } from '../data/movies';
import { PosterImage } from './PosterImage';

interface MovieDetailSheetProps {
  movie: Movie | null;
  isSaved: boolean;
  onClose: () => void;
  onToggleSave: (movieId: string) => void;
  onPlayEpisode: (movie: Movie, episodeNumber: number) => void;
}

export function MovieDetailSheet({
  movie,
  isSaved,
  onClose,
  onToggleSave,
  onPlayEpisode,
}: MovieDetailSheetProps) {
  const [selectedEpisode, setSelectedEpisode] = useState(1);

  useEffect(() => {
    setSelectedEpisode(1);
  }, [movie?.id]);

  useEffect(() => {
    if (!movie) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [movie, onClose]);

  if (!movie) return null;

  const activeEpisode =
    movie.episodes.find((ep) => ep.number === selectedEpisode) ?? movie.episodes[0];

  return (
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
            src={movie.backdropUrl ?? movie.posterUrl}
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
            <div className="flex items-center gap-2 text-xs text-[#d4d4d4]">
              <span
                className={
                  movie.tier === 'vip'
                    ? 'font-semibold text-[#f5b400]'
                    : 'font-medium text-[#e5e5e5]'
                }
              >
                {movie.tier === 'vip' ? 'VIP' : 'ឥតគិតថ្លៃ'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{movie.genre}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{movie.year}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{movie.rating}</span>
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
          <p className="text-sm leading-relaxed text-[#cfcfcf] sm:text-[15px]">
            {movie.synopsis}
          </p>

          <div className="mt-6">
            <div className="mb-3 flex items-center justify-between border-b border-[#2a2a2a] pb-2">
              <h3 className="text-sm font-semibold text-[#f5f5f5]">បញ្ជីភាគ</h3>
              <span className="tabular-nums text-xs text-[#a3a3a3]">
                {movie.episodes.length} ភាគ · {movie.duration}/ភាគ
              </span>
            </div>

            <ul className="divide-y divide-[#252525]">
              {movie.episodes.map((ep) => {
                const isActive = ep.number === selectedEpisode;
                return (
                  <li key={ep.number}>
                    <button
                      type="button"
                      onClick={() => setSelectedEpisode(ep.number)}
                      className={`flex min-h-[52px] w-full items-center justify-between gap-3 px-2.5 py-2.5 text-left transition-colors rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5b400] ${
                        isActive
                          ? 'bg-[#f5b400]/10 text-[#f5b400]'
                          : 'text-[#e5e5e5] hover:bg-white/[0.04]'
                      }`}
                    >
                      <span className="truncate text-sm font-medium">{ep.title}</span>
                      <span className="flex shrink-0 items-center gap-2 text-xs tabular-nums text-[#a3a3a3]">
                        <span>{ep.duration}</span>
                        {isActive && <Check className="h-4 w-4 text-[#f5b400]" />}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-3 border-t border-[#2a2a2a] bg-[#181818] px-5 py-3.5 pb-safe sm:px-6">
          <button
            type="button"
            onClick={() => onPlayEpisode(movie, activeEpisode.number)}
            className="flex h-12 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#f5b400] px-5 text-sm font-semibold text-[#121212] transition-colors duration-150 hover:bg-[#ffc31f] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5b400] focus-visible:ring-offset-2 focus-visible:ring-offset-[#181818]"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>
              {movie.tier === 'vip'
                ? `ទស្សនា VIP (ភាគ ${activeEpisode.number})`
                : `ទស្សនាភាគ ${activeEpisode.number}`}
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
  );
}
