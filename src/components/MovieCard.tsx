import { Bookmark, Play } from 'lucide-react';
import { formatMovieAlertTitle, getMovieYear, type Movie } from '../data/movies';
import { PosterImage } from './PosterImage';

interface MovieCardProps {
  movie: Movie;
  isSaved: boolean;
  onSelect: (movie: Movie) => void;
  onToggleSave: (movieId: string) => void;
}

export function MovieCard({ movie, isSaved, onSelect, onToggleSave }: MovieCardProps) {
  const year = getMovieYear(movie.created_at);
  const primaryCategory = movie.category.split(' · ')[0];

  return (
    <article className="group flex flex-col">
      <div className="relative overflow-hidden rounded-xl bg-[#1b1b1b] border border-[#2a2a2a] transition-colors duration-200 group-hover:border-[#f5b400]/50">
        <button
          type="button"
          onClick={() => onSelect(movie)}
          className="block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5b400] focus-visible:ring-offset-2 focus-visible:ring-offset-[#121212]"
          aria-label={`ជ្រើសរើស ${formatMovieAlertTitle(movie)}`}
        >
          <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#1e1e1e]">
            <PosterImage
              src={movie.poster_url}
              alt={movie.title}
              title={movie.title}
              className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.04]"
            />
            <div
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-200 group-hover:opacity-100"
              aria-hidden="true"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#f5b400] text-[#121212] shadow-lg">
                <Play className="ml-0.5 h-5 w-5 fill-current" />
              </span>
            </div>
            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 px-3 pb-2.5 text-xs">
              <span
                className={
                  movie.is_vip
                    ? 'font-semibold text-[#f5b400]'
                    : 'font-medium text-[#e5e5e5]'
                }
              >
                {movie.is_vip ? 'VIP' : 'ឥតគិតថ្លៃ'}
              </span>
              <span className="tabular-nums text-[#d4d4d4]">{movie.episodes.length} ភាគ</span>
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleSave(movie.id);
          }}
          aria-label={isSaved ? `ដក ${movie.title} ចេញពីបញ្ជី` : `រក្សាទុក ${movie.title}`}
          aria-pressed={isSaved}
          className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-lg bg-black/55 text-[#f5f5f5] backdrop-blur-sm transition-colors duration-150 hover:bg-black/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5b400]"
        >
          <Bookmark
            className={`h-4 w-4 ${isSaved ? 'fill-[#f5b400] text-[#f5b400]' : 'text-[#f5f5f5]'}`}
          />
        </button>
      </div>

      <button
        type="button"
        onClick={() => onSelect(movie)}
        className="mt-2.5 flex flex-col text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5b400] rounded-md"
      >
        <h3 className="truncate text-[15px] font-semibold leading-snug text-[#f5f5f5] transition-colors group-hover:text-[#f5b400]">
          {movie.title}
        </h3>
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[#a3a3a3]">
          <span className="truncate">{primaryCategory}</span>
          {year && (
            <>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{year}</span>
            </>
          )}
        </div>
      </button>
    </article>
  );
}
