import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  Check,
  Copy,
  Crown,
  Home,
  Play,
  RefreshCw,
  Search,
  Settings as SettingsIcon,
  X,
} from 'lucide-react';
import {
  getMovieYear,
  type Episode,
  type Movie,
} from './data/movies';
import { checkEpisodeAccess, type UserProfile } from './utils/vipAccess';
import { supabaseClient, supabaseConfigError } from './lib/supabase';
import {
  initTelegramApp,
  showTelegramAlert,
  triggerHaptic,
  type TelegramUser,
} from './types/telegram';
import { MovieCard } from './components/MovieCard';
import { MovieDetailSheet } from './components/MovieDetailSheet';
import { PosterImage } from './components/PosterImage';
import { SettingsPage } from './components/SettingsPage';
import { SubscriptionModal } from './components/SubscriptionModal';
import { ContinueWatchingShelf } from './components/ContinueWatchingShelf';
import { getWatchHistory, type WatchHistoryItem } from './utils/watchHistory';

type FilterTab = 'all' | 'free' | 'vip' | 'saved';
type NavTab = 'home' | 'vip' | 'saved' | 'settings';

const STORAGE_KEY = 'khmer_movie_mini_app_saved_v1';

const FILTER_OPTIONS: { id: FilterTab; label: string }[] = [
  { id: 'all', label: 'ទាំងអស់' },
  { id: 'free', label: 'ឥតគិតថ្លៃ' },
  { id: 'vip', label: 'VIP' },
  { id: 'saved', label: 'រក្សាទុក' },
];

const NAV_ITEMS: { id: NavTab; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'ទំព័រដើម', icon: Home },
  { id: 'vip', label: 'គម្រោង VIP', icon: Crown },
  { id: 'saved', label: 'រក្សាទុក', icon: Bookmark },
  { id: 'settings', label: 'ការកំណត់', icon: SettingsIcon },
];

const FIX_PERMISSIONS_SQL = `GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON TABLE public.movies, public.episodes TO anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.payments TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.users TO anon, authenticated;

ALTER TABLE public.movies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.episodes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read movies" ON public.movies;
CREATE POLICY "Public read movies"
  ON public.movies FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Public read episodes" ON public.episodes;
CREATE POLICY "Public read episodes"
  ON public.episodes FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Public insert payments" ON public.payments;
CREATE POLICY "Public insert payments"
  ON public.payments FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Public read payments" ON public.payments;
CREATE POLICY "Public read payments"
  ON public.payments FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Public manage users" ON public.users;
CREATE POLICY "Public manage users"
  ON public.users FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);`;

interface SupabaseMovieRow {
  id: string | number;
  title: string | null;
  description: string | null;
  poster_url: string | null;
  category: string | null;
  is_vip: boolean | null;
  created_at: string | null;
}

interface SupabaseEpisodeRow {
  id: string | number;
  movie_id: string | number;
  episode_number: number | null;
  title: string | null;
  telegram_channel_id: string | number | null;
  telegram_message_id: number | null;
  is_vip: boolean | null;
  created_at: string | null;
  video_url?: string | null;
}

function mapSupabaseData(
  movieRows: SupabaseMovieRow[],
  episodeRows: SupabaseEpisodeRow[]
): Movie[] {
  const episodesByMovie = new Map<string, Episode[]>();

  for (const row of episodeRows) {
    const movieId = String(row.movie_id);
    const episodeNumber = Number(row.episode_number ?? 1);
    const episode: Episode = {
      id: String(row.id),
      movie_id: movieId,
      episode_number: episodeNumber,
      title: row.title?.trim() || `ភាគទី ${episodeNumber}`,
      telegram_channel_id:
        row.telegram_channel_id !== null && row.telegram_channel_id !== undefined
          ? String(row.telegram_channel_id)
          : null,
      telegram_message_id:
        row.telegram_message_id !== null && row.telegram_message_id !== undefined
          ? Number(row.telegram_message_id)
          : null,
      is_vip: Boolean(row.is_vip),
      created_at: row.created_at ?? '',
      video_url: row.video_url?.trim() || null,
    };

    const existing = episodesByMovie.get(movieId);
    if (existing) {
      existing.push(episode);
    } else {
      episodesByMovie.set(movieId, [episode]);
    }
  }

  for (const list of episodesByMovie.values()) {
    list.sort((a, b) => a.episode_number - b.episode_number);
  }

  return movieRows.map((row) => {
    const movieId = String(row.id);
    return {
      id: movieId,
      title: row.title?.trim() || 'ភាពយន្តថ្មី',
      description: row.description ?? '',
      poster_url: row.poster_url ?? '',
      category: row.category?.trim() || 'ភាពយន្តថ្មីៗ',
      is_vip: Boolean(row.is_vip),
      created_at: row.created_at ?? '',
      episodes: episodesByMovie.get(movieId) ?? [],
    };
  });
}

export default function App() {
  const [tgUser, setTgUser] = useState<TelegramUser | null>(null);
  const [movies, setMovies] = useState<Movie[]>([]);
  const [loading, setLoading] = useState<boolean>(!supabaseConfigError);
  const [errorMessage, setErrorMessage] = useState<string | null>(supabaseConfigError);
  const [isPermissionError, setIsPermissionError] = useState<boolean>(false);
  const [sqlCopied, setSqlCopied] = useState<boolean>(false);
  const [activeNavTab, setActiveNavTab] = useState<NavTab>('home');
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
  const [noticeTone, setNoticeTone] = useState<'info' | 'success' | 'error'>('info');
  const [isSendingEpisode, setIsSendingEpisode] = useState<boolean>(false);
  const [isSubscriptionOpen, setIsSubscriptionOpen] = useState<boolean>(false);
  const [subscriptionMovie, setSubscriptionMovie] = useState<Movie | null>(null);
  const [subscriptionPlanId, setSubscriptionPlanId] = useState<
    'vip_subscription' | 'single_movie' | null
  >(null);

  const [watchHistory, setWatchHistory] = useState<WatchHistoryItem[]>(() =>
    getWatchHistory()
  );
  const [resumeEpisodeId, setResumeEpisodeId] = useState<string | null>(null);

  useEffect(() => {
    const handleHistoryUpdate = (e: Event) => {
      const customEvent = e as CustomEvent<WatchHistoryItem[]>;
      if (customEvent.detail && Array.isArray(customEvent.detail)) {
        setWatchHistory(customEvent.detail);
      } else {
        setWatchHistory(getWatchHistory());
      }
    };
    window.addEventListener('watch_history_updated', handleHistoryUpdate);
    return () =>
      window.removeEventListener('watch_history_updated', handleHistoryUpdate);
  }, []);

  const [userProfile, setUserProfile] = useState<UserProfile | null>(() => {
    try {
      const raw =
        localStorage.getItem('khmer_movie_user_profile') ||
        localStorage.getItem('userProfile');
      if (raw) return JSON.parse(raw);
    } catch {}
    return null;
  });

  const [purchasedMovieIds, setPurchasedMovieIds] = useState<string[]>(() => {
    try {
      const raw =
        localStorage.getItem('khmer_movie_purchased_movie_ids') ||
        localStorage.getItem('purchasedMovieIds');
      if (raw) return JSON.parse(raw);
    } catch {}
    return [];
  });

  useEffect(() => {
    // Expose helpers for testing and verification
    (window as any).__setUserProfile = (profile: UserProfile | null) => {
      setUserProfile(profile);
      if (profile) {
        localStorage.setItem('khmer_movie_user_profile', JSON.stringify(profile));
      } else {
        localStorage.removeItem('khmer_movie_user_profile');
        localStorage.removeItem('userProfile');
      }
    };
    (window as any).__setPurchasedMovieIds = (ids: string[]) => {
      setPurchasedMovieIds(ids);
      localStorage.setItem('khmer_movie_purchased_movie_ids', JSON.stringify(ids));
    };
  }, []);

  useEffect(() => {
    const user = initTelegramApp();
    if (user) {
      setTgUser(user);
    }
  }, []);

  const loadCatalog = useCallback(async () => {
    if (!supabaseClient) {
      setMovies([]);
      setLoading(false);
      setErrorMessage(
        supabaseConfigError ??
          'ខ្វះការកំណត់ VITE_SUPABASE_URL ឬ VITE_SUPABASE_ANON_KEY។'
      );
      return;
    }

    setLoading(true);
    setErrorMessage(null);
    setIsPermissionError(false);

    try {
      const [moviesRes, episodesRes] = await Promise.all([
        supabaseClient
          .from('movies')
          .select('id, title, description, poster_url, category, is_vip, created_at')
          .order('created_at', { ascending: false }),
        supabaseClient
          .from('episodes')
          .select(
            'id, movie_id, episode_number, title, telegram_channel_id, telegram_message_id, is_vip, created_at, video_url'
          )
          .order('episode_number', { ascending: true }),
      ]);

      if (moviesRes.error) {
        setMovies([]);
        setIsPermissionError(
          moviesRes.error.code === '42501' ||
            /permission denied/i.test(moviesRes.error.message)
        );
        setErrorMessage(`កំហុសតារាង movies៖ ${moviesRes.error.message}`);
        return;
      }

      if (episodesRes.error) {
        setMovies([]);
        setIsPermissionError(
          episodesRes.error.code === '42501' ||
            /permission denied/i.test(episodesRes.error.message)
        );
        setErrorMessage(`កំហុសតារាង episodes៖ ${episodesRes.error.message}`);
        return;
      }

      const movieRows = Array.isArray(moviesRes.data)
        ? (moviesRes.data as SupabaseMovieRow[])
        : [];
      const episodeRows = Array.isArray(episodesRes.data)
        ? (episodesRes.data as SupabaseEpisodeRow[])
        : [];

      setMovies(mapSupabaseData(movieRows, episodeRows));
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setMovies([]);
      setIsPermissionError(/permission denied/i.test(message));
      setErrorMessage(`មិនអាចភ្ជាប់ទៅ Supabase បានទេ៖ ${message}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedIds));
    } catch {
      // Ignore storage quota errors
    }
  }, [savedIds]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const featuredMovie = movies[0] ?? null;
  const featuredYear = featuredMovie ? getMovieYear(featuredMovie.created_at) : '';

  const filteredMovies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return movies.filter((movie) => {
      if (activeFilter === 'free' && movie.is_vip) return false;
      if (activeFilter === 'vip' && !movie.is_vip) return false;
      if (activeFilter === 'saved' && !savedIds.includes(movie.id)) return false;

      if (!q) return true;
      return (
        movie.title.toLowerCase().includes(q) ||
        movie.category.toLowerCase().includes(q) ||
        movie.description.toLowerCase().includes(q)
      );
    });
  }, [movies, activeFilter, searchQuery, savedIds]);

  const handleToggleSave = (movieId: string) => {
    triggerHaptic('light');
    setSavedIds((prev) =>
      prev.includes(movieId) ? prev.filter((id) => id !== movieId) : [...prev, movieId]
    );
  };

  const handleOpenMovie = (movie: Movie) => {
    triggerHaptic('light');
    setResumeEpisodeId(null);
    setSelectedMovie(movie);
  };

  const handleResumeFromHistory = (item: WatchHistoryItem) => {
    triggerHaptic('light');
    const targetMovie = movies.find(
      (m) => String(m.id) === String(item.movieId)
    );
    if (targetMovie) {
      setActiveNavTab('home');
      setActiveFilter('all');
      setResumeEpisodeId(item.episodeId);
      setSelectedMovie(targetMovie);
    } else {
      setNoticeTone('info');
      setNotice(`កំពុងស្វែងរកភាពយន្ត "${item.movieTitle}"...`);
    }
  };

  const handleOpenSubscription = (
    movie: Movie | null = null,
    planId: 'vip_subscription' | 'single_movie' | 'vip_monthly' | null = null
  ) => {
    triggerHaptic('light');
    setSubscriptionMovie(movie);
    setSubscriptionPlanId(
      planId === 'vip_monthly' ? 'vip_subscription' : planId
    );
    setIsSubscriptionOpen(true);
  };

  const handlePlayEpisode = async (movie: Movie, episode: Episode) => {
    // Direct in-app player if episode has video_url
    if (episode.video_url) {
      return;
    }

    const hasAccess = checkEpisodeAccess(episode, movie, userProfile, purchasedMovieIds);
    if (!hasAccess) {
      handleOpenSubscription(movie, 'single_movie');
      return;
    }

    if (isSendingEpisode) return;
    triggerHaptic('medium');

    const userId = window.Telegram?.WebApp?.initDataUnsafe?.user?.id;
    if (!userId) {
      const outsideMsg =
        'សូមបើកកម្មវិធីនេះនៅក្នុង Telegram Mini App ដើម្បីទទួលវីដេអូតាមឆាត Bot របស់អ្នក។';
      setNoticeTone('info');
      setNotice(outsideMsg);
      showTelegramAlert(outsideMsg);
      return;
    }

    if (!episode.telegram_channel_id || !episode.telegram_message_id) {
      const missingMsg = 'ភាគនេះមិនទាន់មានទិន្នន័យវីដេអូ Telegram ទេ។';
      setNoticeTone('error');
      setNotice(missingMsg);
      showTelegramAlert(missingMsg);
      return;
    }

    setIsSendingEpisode(true);
    try {
      const res = await fetch('/.netlify/functions/send-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          channelId: episode.telegram_channel_id,
          messageId: episode.telegram_message_id,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };

      if (!res.ok || data.error) {
        const errMsg = `មិនអាចផ្ញើវីដេអូបានទេ៖ ${data.error || res.statusText || 'Unknown error'}`;
        setNoticeTone('error');
        setNotice(errMsg);
        showTelegramAlert(errMsg);
        return;
      }

      const successMsg = `បានផ្ញើវីដេអូ "${movie.title}" (ភាគទី ${episode.episode_number}) ទៅកាន់ឆាត Telegram ជាមួយ Bot របស់អ្នករួចរាល់!`;
      setNoticeTone('success');
      setNotice(successMsg);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const errMsg = `មានបញ្ហាក្នុងការភ្ជាប់ទៅម៉ាស៊ីនបម្រើ៖ ${message}`;
      setNoticeTone('error');
      setNotice(errMsg);
    } finally {
      setIsSendingEpisode(false);
    }
  };

  const handleCopySql = async () => {
    triggerHaptic('light');
    try {
      await navigator.clipboard.writeText(FIX_PERMISSIONS_SQL);
      setSqlCopied(true);
      setNoticeTone('success');
      setNotice('បានចម្លង SQL រួចរាល់ — សូមបិទភ្ជាប់ក្នុង Supabase SQL Editor រួចចុច Run');
      window.setTimeout(() => setSqlCopied(false), 2500);
    } catch {
      setNoticeTone('info');
      setNotice('សូមជ្រើសរើស និងចម្លង SQL ខាងលើដោយផ្ទាល់');
    }
  };

  const greetingText = tgUser ? `សួស្តី, ${tgUser.first_name}` : 'ភ្ញៀវ';

  return (
    <div className="min-h-screen bg-[#121212] text-[#f5f5f5]">
      {/* Top Header */}
      <header className="sticky top-0 z-30 h-14 border-b border-[#262626] bg-[#121212]/92 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setActiveNavTab('home');
              setActiveFilter('all');
              setSearchQuery('');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="whitespace-nowrap shrink-0 text-base font-bold tracking-tight text-[#f5f5f5] transition-colors hover:text-[#f5b400] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5b400] rounded-sm sm:text-lg flex items-center gap-2"
          >
            <span>S_H Donghua</span>
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden items-center gap-6 md:flex" aria-label="តំណរុករក">
            {FILTER_OPTIONS.map((tab) => {
              const active = activeNavTab === 'home' && activeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setActiveNavTab('home');
                    setActiveFilter(tab.id);
                  }}
                  className={`whitespace-nowrap shrink-0 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5b400] rounded-sm ${
                    active ? 'text-[#f5b400]' : 'text-[#b3b3b3] hover:text-[#f5f5f5]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setActiveNavTab('settings');
              }}
              className={`whitespace-nowrap shrink-0 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5b400] rounded-sm ${
                activeNavTab === 'settings'
                  ? 'text-[#f5b400]'
                  : 'text-[#b3b3b3] hover:text-[#f5f5f5]'
              }`}
            >
              ការកំណត់
            </button>
          </nav>

          {/* Top Right Action Button */}
          <div className="flex items-center gap-2.5">
            {Boolean(
              userProfile?.is_vip === true &&
                userProfile?.vip_expires_at &&
                new Date(userProfile.vip_expires_at) > new Date()
            ) ? (
              <div
                className="flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#f5b400]/40 bg-[#f5b400]/10 px-3 py-1.5 text-xs font-bold text-[#f5b400]"
                title="សមាជិក VIP សកម្ម"
              >
                <Crown className="h-3.5 w-3.5 fill-current text-[#f5b400]" />
                <span>VIP Active</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => handleOpenSubscription(null, 'vip_subscription')}
                className="flex min-h-[36px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#f5b400] to-[#e69500] px-3.5 py-1.5 text-xs font-bold text-[#121212] shadow-sm transition-all hover:brightness-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5b400]"
                title="ជាវគម្រោងសមាជិក (VIP) 5,000៛ / 30 ថ្ងៃ"
              >
                <Crown className="h-3.5 w-3.5 fill-current" />
                <span>ជាវ VIP (5,000៛)</span>
              </button>
            )}

            <div className="hidden sm:block truncate whitespace-nowrap text-right text-sm font-medium text-[#f5b400]">
              {greetingText}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="mx-auto max-w-7xl px-4 pb-28 pt-5 sm:px-6 sm:pt-7 lg:px-8">
        {/* SETTINGS / PROFILE TAB */}
        {activeNavTab === 'settings' ? (
          <SettingsPage
            userProfile={userProfile}
            tgUser={tgUser}
            onOpenSubscription={(planId) =>
              handleOpenSubscription(null, planId || 'vip_subscription')
            }
            onNavigateHome={() => {
              setActiveNavTab('home');
              setActiveFilter('all');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onResumeMovie={handleResumeFromHistory}
          />
        ) : (
          /* HOME & CATALOG VIEW */
          <>
            {/* Error State */}
            {errorMessage && !loading && (
              <section
                role="alert"
                className="my-6 rounded-2xl border border-red-500/40 bg-[#1e1515] p-6 sm:p-8"
              >
                <div className="flex items-start gap-3.5">
                  <AlertCircle
                    className="mt-0.5 h-6 w-6 shrink-0 text-red-400"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <h1 className="text-lg font-semibold text-[#f5f5f5]">
                      មិនអាចផ្ទុកទិន្នន័យពី Supabase បានទេ
                    </h1>
                    <p className="mt-2 break-words text-sm leading-relaxed text-red-200">
                      {errorMessage}
                    </p>
                    {isPermissionError && (
                      <div className="mt-4 rounded-xl border border-[#2f2f2f] bg-[#121212] p-4">
                        <p className="text-sm leading-relaxed text-[#e5e5e5]">
                          ការភ្ជាប់ទៅ Supabase ជោគជ័យហើយ ប៉ុន្តែតារាង{' '}
                          <code className="text-[#f5b400]">movies</code> និង{' '}
                          <code className="text-[#f5b400]">episodes</code> មិនទាន់ផ្តល់សិទ្ធិអាន (
                          <code className="text-[#f5b400]">SELECT</code>) ដល់ role{' '}
                          <code className="text-[#f5b400]">anon</code> ទេ។ សូមរត់ SQL ខាងក្រោមក្នុង
                          Supabase Dashboard → SQL Editor → Run រួចចុចព្យាយាមម្តងទៀត៖
                        </p>
                        <pre className="mt-3 overflow-x-auto rounded-lg border border-[#262626] bg-[#181818] p-3 text-xs leading-relaxed text-[#d4d4d4] select-all">
                          <code>{FIX_PERMISSIONS_SQL}</code>
                        </pre>
                      </div>
                    )}
                    <div className="mt-5 flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          void loadCatalog();
                        }}
                        className="flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-xl bg-[#f5b400] px-5 text-sm font-semibold text-[#121212] transition-colors hover:bg-[#ffc31f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5b400]"
                      >
                        <RefreshCw className="h-4 w-4" />
                        <span>ព្យាយាមម្តងទៀត</span>
                      </button>
                      {isPermissionError && (
                        <button
                          type="button"
                          onClick={() => void handleCopySql()}
                          className="flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-xl border border-[#3a3a3a] bg-[#222222] px-4 text-sm font-medium text-[#f5f5f5] transition-colors hover:border-[#f5b400]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5b400]"
                        >
                          {sqlCopied ? (
                            <Check className="h-4 w-4 text-[#f5b400]" />
                          ) : (
                            <Copy className="h-4 w-4" />
                          )}
                          <span>{sqlCopied ? 'បានចម្លង' : 'ចម្លង SQL'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* Loading State */}
            {loading && (
              <section aria-busy="true" aria-label="កំពុងផ្ទុកភាពយន្ត">
                <div className="mb-8 h-[260px] w-full animate-pulse rounded-2xl border border-[#262626] bg-[#1a1a1a] sm:h-[340px]" />
                <div className="mb-4 flex items-center justify-between border-b border-[#262626] pb-2.5">
                  <span className="text-sm font-medium text-[#b3b3b3]">
                    កំពុងផ្ទុកភាពយន្ត...
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-5 lg:grid-cols-5">
                  {Array.from({ length: 5 }).map((_, idx) => (
                    <div key={idx} className="flex flex-col">
                      <div className="aspect-[3/4] w-full animate-pulse rounded-xl border border-[#262626] bg-[#1a1a1a]" />
                      <div className="mt-2.5 h-4 w-3/4 animate-pulse rounded bg-[#1f1f1f]" />
                      <div className="mt-1.5 h-3 w-1/2 animate-pulse rounded bg-[#1a1a1a]" />
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Loaded Content */}
            {!loading && !errorMessage && (
              <>
                {/* Featured Spotlight */}
                {featuredMovie && activeFilter === 'all' && !searchQuery.trim() && (
                  <section
                    aria-label="ភាពយន្តណែនាំ"
                    className="relative mb-8 overflow-hidden rounded-2xl border border-[#2a2a2a] bg-[#1a1a1a]"
                  >
                    <div className="relative h-[260px] w-full sm:h-[340px] lg:h-[400px]">
                      <PosterImage
                        src={featuredMovie.backdrop_url ?? featuredMovie.poster_url}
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
                            {featuredMovie.is_vip ? 'VIP' : 'ឥតគិតថ្លៃ'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{featuredMovie.category}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {featuredMovie.episodes.length} ភាគ
                          </span>
                          {featuredYear && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">{featuredYear}</span>
                            </>
                          )}
                        </div>

                        <h1 className="mt-2 text-balance text-2xl font-bold leading-tight text-[#f5f5f5] sm:text-4xl">
                          {featuredMovie.title}
                        </h1>

                        {featuredMovie.description && (
                          <p className="mt-2 hidden max-w-xl text-sm leading-relaxed text-[#d4d4d4] sm:line-clamp-2 sm:block">
                            {featuredMovie.description}
                          </p>
                        )}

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
                            <span>
                              {savedIds.includes(featuredMovie.id)
                                ? 'បានរក្សាទុក'
                                : 'រក្សាទុក'}
                            </span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </section>
                )}

                {/* Continue Watching Shelf (បន្តទស្សនា) */}
                {activeFilter === 'all' && !searchQuery.trim() && watchHistory.length > 0 && (
                  <ContinueWatchingShelf
                    items={watchHistory}
                    onResume={handleResumeFromHistory}
                    onClear={() => setWatchHistory([])}
                  />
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
                          {tab.id === 'saved' && savedIds.length > 0
                            ? ` (${savedIds.length})`
                            : ''}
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

                {/* VIP Banner */}
                {activeFilter === 'vip' && (
                  <div className="mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 rounded-2xl border border-[#f5b400]/40 bg-gradient-to-r from-[#241c11] via-[#1d170e] to-[#161616] p-4 shadow-lg shadow-[#f5b400]/5">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#f5b400]/20 text-[#f5b400] border border-[#f5b400]/30">
                        <Crown className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-[#f5f5f5]">
                          គម្រោងសមាជិក VIP (VIP Subscription)
                        </h3>
                        <p className="text-xs text-[#c4c4c4]">
                          ជាវគម្រោង 5,000៛ / 30 ថ្ងៃ ឬទិញរឿងដុំ 5,000៛ ដើម្បីទស្សនាភាពយន្ត VIP ទាំងអស់គ្មានដែនកំណត់
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleOpenSubscription(null, 'vip_subscription')}
                      className="flex min-h-[40px] w-full sm:w-auto shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#f5b400] px-4 text-xs font-bold text-[#121212] transition-colors hover:bg-[#ffc31f]"
                    >
                      <Crown className="h-4 w-4 fill-current" />
                      <span>ជាវ VIP ឥឡូវនេះ (5,000៛)</span>
                    </button>
                  </div>
                )}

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
                      {movies.length === 0
                        ? 'មិនទាន់មានភាពយន្តនៅក្នុងតារាង movies ទេ'
                        : activeFilter === 'saved'
                          ? 'មិនទាន់មានភាពយន្តបានរក្សាទុកទេ'
                          : 'រកមិនឃើញភាពយន្តដែលអ្នកស្វែងរកទេ'}
                    </p>
                    <p className="mt-1.5 text-sm text-[#a3a3a3]">
                      {movies.length === 0
                        ? 'សូមបន្ថែមទិន្នន័យនៅក្នុង Supabase រួចចុចផ្ទុកឡើងវិញ។'
                        : activeFilter === 'saved'
                          ? 'ចុចលើរូបសញ្ញាចំណាំនៅលើភាពយន្តណាមួយដើម្បីរក្សាទុក។'
                          : 'សាកល្បងផ្លាស់ប្តូរពាក្យស្វែងរក ឬជ្រើសរើសប្រភេទផ្សេង។'}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        if (movies.length === 0) {
                          void loadCatalog();
                        } else {
                          setActiveFilter('all');
                          setSearchQuery('');
                        }
                      }}
                      className="mt-5 min-h-[44px] whitespace-nowrap rounded-xl border border-[#363636] bg-[#222222] px-5 text-sm font-medium text-[#f5f5f5] transition-colors hover:border-[#f5b400]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5b400]"
                    >
                      {movies.length === 0
                        ? 'ផ្ទុកឡើងវិញ'
                        : 'បង្ហាញភាពយន្តទាំងអស់'}
                    </button>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </main>

      {/* BOTTOM NAVIGATION BAR (Clean Mobile Dark UI) */}
      <nav
        className="fixed bottom-0 inset-x-0 z-40 h-16 border-t border-[#262626] bg-[#121212]/96 backdrop-blur-md px-2 sm:px-6"
        aria-label="របាររុករកខាងក្រោម"
      >
        <div className="mx-auto flex h-full max-w-md items-center justify-around">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.id === 'settings'
                ? activeNavTab === 'settings'
                : item.id === 'vip'
                  ? activeNavTab === 'home' && activeFilter === 'vip'
                  : item.id === 'saved'
                    ? activeNavTab === 'home' && activeFilter === 'saved'
                    : activeNavTab === 'home' && activeFilter === 'all';

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  if (item.id === 'settings') {
                    setActiveNavTab('settings');
                  } else if (item.id === 'vip') {
                    setActiveNavTab('home');
                    setActiveFilter('vip');
                  } else if (item.id === 'saved') {
                    setActiveNavTab('home');
                    setActiveFilter('saved');
                  } else {
                    setActiveNavTab('home');
                    setActiveFilter('all');
                  }
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`relative flex flex-col items-center justify-center gap-1 py-1 px-3 transition-all duration-150 focus-visible:outline-none ${
                  isActive
                    ? 'text-[#f5b400]'
                    : 'text-[#858585] hover:text-[#d1d1d1]'
                }`}
              >
                <div className="relative">
                  <Icon
                    className={`h-5 w-5 ${
                      isActive ? 'stroke-[2.5] scale-110' : 'stroke-[2]'
                    } transition-transform`}
                  />
                  {item.id === 'saved' && savedIds.length > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#f5b400] text-[9px] font-bold text-[#121212]">
                      {savedIds.length}
                    </span>
                  )}
                </div>
                <span className="text-[10px] font-medium tracking-tight">
                  {item.label}
                </span>
                {isActive && (
                  <span className="absolute bottom-1 h-0.5 w-4 rounded-full bg-[#f5b400]" />
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Movie Detail Modal Sheet */}
      <MovieDetailSheet
        movie={selectedMovie}
        isSaved={selectedMovie ? savedIds.includes(selectedMovie.id) : false}
        isSending={isSendingEpisode}
        userProfile={userProfile}
        purchasedMovieIds={purchasedMovieIds}
        initialEpisodeId={resumeEpisodeId}
        onClose={() => {
          setSelectedMovie(null);
          setResumeEpisodeId(null);
        }}
        onToggleSave={handleToggleSave}
        onPlayEpisode={(movie, episode) => void handlePlayEpisode(movie, episode)}
        onOpenSubscription={handleOpenSubscription}
      />

      {/* ABA KHQR Subscription & Single Movie Payment Modal */}
      <SubscriptionModal
        isOpen={isSubscriptionOpen}
        onClose={() => setIsSubscriptionOpen(false)}
        movieContext={subscriptionMovie}
        defaultPlanId={subscriptionPlanId}
        onPaymentSuccess={() => {
          setNoticeTone('success');
          setNotice('សូមរង់ចាំ Admin ត្រួតពិនិត្យ និងបើកសិទ្ធិជូន');
        }}
        onNavigateToSettings={() => {
          setActiveNavTab('settings');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onNavigateHome={() => {
          setActiveNavTab('home');
          setActiveFilter('all');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      {/* Non-blocking status toast notification */}
      {notice && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed inset-x-4 bottom-20 z-[60] mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm text-[#f5f5f5] shadow-2xl backdrop-blur-md ${
            noticeTone === 'error'
              ? 'border-red-500/50 bg-[#241616]/95'
              : noticeTone === 'success'
                ? 'border-emerald-500/50 bg-[#15221a]/95'
                : 'border-[#f5b400]/40 bg-[#1e1e1e]/95'
          }`}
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
