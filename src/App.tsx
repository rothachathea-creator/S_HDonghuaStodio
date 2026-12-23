import { useEffect, useMemo, useState } from 'react';
import { Bookmark, Play, Search, X } from 'lucide-react';
import { MOVIES, type Movie } from './data/movies';
import {
  initTelegramApp,
  showTelegramAlert,
  triggerHaptic,
  type TelegramUser,
} from './types/telegram';
import { MovieCard } from './components/MovieCard';
import { MovieDetailSheet } from './components/MovieDetailSheet';
import { PosterImage } from './components/PosterImage';

type FilterTab = 'all' | 'free' | 'vip' | 'saved';

const STORAGE_KEY = 'khmer_movie_mini_app_saved_v1';

const FILTER_OPTIONS: { id: FilterTab; label: string }[] = [
  { id: 'all', label: 'ទាំងអស់' },
  { id: 'free', label: 'ឥតគិតថ្លៃ' },
  { id: 'vip', label: 'VIP' },
  { id: 'saved', label: 'រក្សាទុក' },
];

export default function App() {
  const [tgUser, setTgUser] = useState<TelegramUser | null>(null);
  const [activeFilter, setActiveFilter] = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMovie, setSelectedMovie] = useState<Movie | null>(null);
  const [savedIds, setSavedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const user = initTelegramApp();
    if (user) {
      setTgUser(user);
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedIds));
    } catch {
      // Ignore storage quota errors
    }
  }, [savedIds]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 3200);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const featuredMovie = MOVIES.find((m) => m.featured) ?? MOVIES[0];

  const filteredMovies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return MOVIES.filter((movie) => {
      if (activeFilter === 'free' && movie.tier !== 'free') return false;
      if (activeFilter === 'vip' && movie.tier !== 'vip') return false;
      if (activeFilter === 'saved' && !savedIds.includes(movie.id)) return false;

      if (!q) return true;
      return (
        movie.title.toLowerCase().includes(q) ||
        movie.englishSubtitle.toLowerCase().includes(q) ||
        movie.genre.toLowerCase().includes(q)
      );
    });
  }, [activeFilter, searchQuery, savedIds]);

  const handleToggleSave = (movieId: string) => {
    triggerHaptic('light');
    setSavedIds((prev) =>
      prev.includes(movieId) ? prev.filter((id) => id !== movieId) : [...prev, movieId]
    );
  };

  const handleOpenMovie = (movie: Movie) => {
    triggerHaptic('light');
    setSelectedMovie(movie);
  };

  const handlePlayEpisode = (movie: Movie, episodeNumber: number) => {
    triggerHaptic('medium');
    const message = `អ្នកបានជ្រើសរើស៖ ${movie.fullLabel} (ភាគទី ${episodeNumber})`;
    showTelegramAlert(message, (fallbackMsg) => {
      setNotice(fallbackMsg);
    });
  };

  const greetingText = tgUser ? `សួស្តី, ${tgUser.first_name}` : 'ភ្ញៀវ (សាកល្បង)';

  return (
    <div className="min-h-screen bg-[#121212] text-[#f5f5f5]">
      <header className="sticky top-0 z-30 h-14 border-b border-[#262626] bg-[#121212]/92 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => {
              setActiveFilter('all');
              setSearchQuery('');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="whitespace-nowrap shrink-0 text-base font-bold tracking-tight text-[#f5f5f5] transition-colors hover:text-[#f5b400] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5b400] rounded-sm sm:text-lg"
          >
            ភាពយន្តថ្មីៗ
          </button>

          <nav className="hidden items-center gap-6 md:flex" aria-label="តំណរុករក">
            {FILTER_OPTIONS.map((tab) => {
              const active = activeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveFilter(tab.id)}
                  className={`whitespace-nowrap shrink-0 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5b400] rounded-sm ${
                    active ? 'text-[#f5b400]' : 'text-[#b3b3b3] hover:text-[#f5f5f5]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <div className="truncate whitespace-nowrap text-right text-sm font-medium text-[#f5b400]">
            {greetingText}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pb-16 pt-5 sm:px-6 sm:pt-7 lg:px-8">
        {/* Featured Spotlight */}
        {activeFilter === 'all' && !searchQuery.trim() && (
          <section
            aria-label="ភាពយន្តណែនាំ"
            className="relative mb-8 overflow-hidden rounded-2xl border border-[#2a2a2a] bg-[#1a1a1a]"
          >
            <div className="relative h-[260px] w-full sm:h-[340px] lg:h-[400px]">
              <PosterImage
                src={featuredMovie.backdropUrl ?? featuredMovie.posterUrl}
                alt={featuredMovie.title}
                title={featuredMovie.title}
                className="h-full w-full object-cover object-center"
              />
              <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#121212] via-[#121212]/55 to-black/10"
                aria-hidden="true"
              />
              <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#121212]/85 via-[#121212]/35 to-transparent"
                aria-hidden="true"
              />

              <div className="absolute inset-x-0 bottom-0 flex flex-col items-start p-5 sm:p-8 lg:max-w-2xl">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#d4d4d4] sm:text-sm">
                  <span className="font-semibold text-[#f5b400]">
                    {featuredMovie.tier === 'vip' ? 'VIP' : 'ឥតគិតថ្លៃ'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{featuredMovie.genre}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{featuredMovie.episodes.length} ភាគ</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{featuredMovie.year}</span>
                </div>

                <h1 className="mt-2 text-balance text-2xl font-bold leading-tight text-[#f5f5f5] sm:text-4xl">
                  {featuredMovie.title}
                </h1>

                <p className="mt-2 hidden max-w-xl text-sm leading-relaxed text-[#d4d4d4] sm:line-clamp-2 sm:block">
                  {featuredMovie.synopsis}
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => handleOpenMovie(featuredMovie)}
                    className="flex min-h-[44px] items-center gap-2 whitespace-nowrap shrink-0 rounded-xl bg-[#f5b400] px-5 py-2.5 text-sm font-semibold text-[#121212] transition-colors duration-150 hover:bg-[#ffc31f] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5b400] focus-visible:ring-offset-2 focus-visible:ring-offset-[#121212]"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>ទស្សនាឥឡូវ</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleToggleSave(featuredMovie.id)}
                    aria-pressed={savedIds.includes(featuredMovie.id)}
                    className="flex min-h-[44px] items-center gap-2 whitespace-nowrap shrink-0 rounded-xl border border-white/20 bg-black/45 px-4 py-2.5 text-sm font-medium text-[#f5f5f5] backdrop-blur-sm transition-colors duration-150 hover:border-[#f5b400]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5b400]"
                  >
                    <Bookmark
                      className={`h-4 w-4 ${
                        savedIds.includes(featuredMovie.id)
                          ? 'fill-[#f5b400] text-[#f5b400]'
                          : 'text-[#f5f5f5]'
                      }`}
                    />
                    <span>{savedIds.includes(featuredMovie.id) ? 'បានរក្សាទុក' : 'រក្សាទុក'}</span>
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Toolbar: Filters & Search */}
        <section
          aria-label="តម្រង និងស្វែងរកភាពយន្ត"
          className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div
            className="flex items-center gap-1 overflow-x-auto rounded-xl bg-[#1b1b1b] p-1 border border-[#2a2a2a]"
            role="tablist"
            aria-label="ប្រភេទភាពយន្ត"
          >
            {FILTER_OPTIONS.map((tab) => {
              const isActive = activeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    triggerHaptic('light');
                    setActiveFilter(tab.id);
                  }}
                  className={`min-h-[40px] flex-1 whitespace-nowrap shrink-0 rounded-lg px-3.5 text-xs font-semibold transition-colors duration-150 sm:flex-none sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5b400] ${
                    isActive
                      ? 'bg-[#f5b400] text-[#121212]'
                      : 'text-[#bdbdbd] hover:bg-white/[0.05] hover:text-[#f5f5f5]'
                  }`}
                >
                  {tab.label}
                  {tab.id === 'saved' && savedIds.length > 0 ? ` (${savedIds.length})` : ''}
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-72">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8f8f8f]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ស្វែងរកភាពយន្ត..."
              aria-label="ស្វែងរកភាពយន្ត"
              className="h-12 w-full rounded-xl border border-[#2a2a2a] bg-[#1b1b1b] pl-10 pr-10 text-sm text-[#f5f5f5] placeholder-[#8f8f8f] transition-colors focus:border-[#f5b400] focus:outline-none focus:ring-1 focus:ring-[#f5b400]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="សម្អាតការស្វែងរក"
                className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-[#a3a3a3] hover:text-[#f5f5f5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5b400]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </section>

        {/* Section Header */}
        <div className="mb-4 flex items-baseline justify-between border-b border-[#262626] pb-2.5">
          <h2 className="text-lg font-semibold text-[#f5f5f5] sm:text-xl">
            {activeFilter === 'all' && 'បញ្ជីភាពយន្តពេញនិយម'}
            {activeFilter === 'free' && 'ភាពយន្តឥតគិតថ្លៃ'}
            {activeFilter === 'vip' && 'ភាពយន្ត VIP'}
            {activeFilter === 'saved' && 'បញ្ជីបានរក្សាទុក'}
          </h2>
          <span className="tabular-nums text-xs text-[#a3a3a3]">
            {filteredMovies.length} រឿង
          </span>
        </div>

        {/* Movie Poster Grid */}
        {filteredMovies.length > 0 ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-5 lg:grid-cols-5">
            {filteredMovies.map((movie) => (
              <MovieCard
                key={movie.id}
                movie={movie}
                isSaved={savedIds.includes(movie.id)}
                onSelect={handleOpenMovie}
                onToggleSave={handleToggleSave}
              />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-[#262626] bg-[#181818] px-6 py-14 text-center">
            <p className="text-base font-medium text-[#e5e5e5]">
              {activeFilter === 'saved'
                ? 'មិនទាន់មានភាពយន្តបានរក្សាទុកទេ'
                : 'រកមិនឃើញភាពយន្តដែលអ្នកស្វែងរកទេ'}
            </p>
            <p className="mt-1.5 text-sm text-[#a3a3a3]">
              {activeFilter === 'saved'
                ? 'ចុចលើរូបសញ្ញាចំណាំនៅលើភាពយន្តណាមួយដើម្បីរក្សាទុក។'
                : 'សាកល្បងផ្លាស់ប្តូរពាក្យស្វែងរក ឬជ្រើសរើសប្រភេទផ្សេង។'}
            </p>
            <button
              type="button"
              onClick={() => {
                setActiveFilter('all');
                setSearchQuery('');
              }}
              className="mt-5 min-h-[44px] whitespace-nowrap rounded-xl border border-[#363636] bg-[#222222] px-5 text-sm font-medium text-[#f5f5f5] transition-colors hover:border-[#f5b400]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5b400]"
            >
              បង្ហាញភាពយន្តទាំងអស់
            </button>
          </div>
        )}
      </main>

      <footer className="border-t border-[#222222] py-6">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 text-xs text-[#8f8f8f] sm:flex-row sm:px-6 lg:px-8">
          <span>My Movie Mini App</span>
          <span>សូមរីករាយទស្សនាភាពយន្តថ្មីៗ</span>
        </div>
      </footer>

      <MovieDetailSheet
        movie={selectedMovie}
        isSaved={selectedMovie ? savedIds.includes(selectedMovie.id) : false}
        onClose={() => setSelectedMovie(null)}
        onToggleSave={handleToggleSave}
        onPlayEpisode={handlePlayEpisode}
      />

      {/* Non-blocking preview toast (used outside Telegram WebView instead of window.alert) */}
      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-x-4 bottom-5 z-[60] mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl border border-[#f5b400]/40 bg-[#1e1e1e]/95 px-4 py-3 text-sm text-[#f5f5f5] shadow-2xl backdrop-blur-md"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="បិទសារ"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#a3a3a3] hover:text-[#f5f5f5]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
