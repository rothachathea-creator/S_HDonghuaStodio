/**
 * Watch History & Continue Watching Utility for S_H Donghua Studio
 * Provides local persistence, progress calculations, and Khmer numeral formatting.
 */

export interface WatchHistoryItem {
  movieId: string;
  movieTitle: string;
  posterUrl: string;
  category?: string;
  isVip?: boolean;
  episodeId: string;
  episodeNumber: number;
  episodeTitle: string;
  progressSeconds: number;
  durationSeconds: number;
  percent: number; // 0 to 100
  updatedAt: string; // ISO string
  videoUrl?: string | null;
}

const STORAGE_KEY = 'khmer_movie_watch_history_v1';
const MAX_HISTORY_ITEMS = 20;

const KHMER_DIGITS = ['០', '១', '២', '៣', '៤', '៥', '៦', '៧', '៨', '៩'];

/**
 * Converts Western digits to Khmer digits (e.g. 12 -> ១២).
 */
export function toKhmerDigits(value: number | string): string {
  return String(value).replace(/\d/g, (digit) => KHMER_DIGITS[Number(digit)] || digit);
}

/**
 * Formats seconds into mm:ss or hh:mm:ss.
 */
export function formatDuration(seconds: number): string {
  if (!seconds || isNaN(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;

  const pad = (n: number) => n.toString().padStart(2, '0');

  if (hrs > 0) {
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

/**
 * Retrieves the watch history array from localStorage, sorted newest first.
 */
export function getWatchHistory(): WatchHistoryItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw) as WatchHistoryItem[];
    if (!Array.isArray(list)) return [];
    return list.sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  } catch {
    return [];
  }
}

/**
 * Finds the latest watch progress for a specific movie.
 */
export function getMovieWatchProgress(movieId: string): WatchHistoryItem | undefined {
  const list = getWatchHistory();
  return list.find((item) => String(item.movieId) === String(movieId));
}

/**
 * Saves or updates playback progress for a movie episode.
 */
export function saveWatchProgress(
  item: Omit<WatchHistoryItem, 'updatedAt' | 'percent'> & {
    updatedAt?: string;
    percent?: number;
  }
): WatchHistoryItem[] {
  try {
    const list = getWatchHistory();
    const duration = Math.max(1, Math.round(item.durationSeconds || 1440)); // Default 24 mins if 0
    const progress = Math.max(0, Math.round(item.progressSeconds || 0));
    const percent =
      item.percent !== undefined
        ? Math.min(100, Math.max(0, Math.round(item.percent)))
        : Math.min(100, Math.max(0, Math.round((progress / duration) * 100)));

    const newItem: WatchHistoryItem = {
      movieId: String(item.movieId),
      movieTitle: item.movieTitle,
      posterUrl: item.posterUrl,
      category: item.category,
      isVip: Boolean(item.isVip),
      episodeId: String(item.episodeId),
      episodeNumber: item.episodeNumber,
      episodeTitle: item.episodeTitle,
      progressSeconds: progress,
      durationSeconds: duration,
      percent,
      updatedAt: item.updatedAt || new Date().toISOString(),
      videoUrl: item.videoUrl || null,
    };

    // Replace previous entry for the same movie (one resume entry per movie)
    const filtered = list.filter((x) => String(x.movieId) !== String(newItem.movieId));
    const updated = [newItem, ...filtered].slice(0, MAX_HISTORY_ITEMS);

    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));

    // Dispatch event so all components update in real time
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('watch_history_updated', { detail: updated })
      );
    }

    return updated;
  } catch (err) {
    console.warn('Failed to save watch progress to localStorage:', err);
    return getWatchHistory();
  }
}

/**
 * Removes a single movie or episode from watch history.
 */
export function removeWatchHistoryItem(
  movieId: string,
  episodeId?: string
): WatchHistoryItem[] {
  try {
    const list = getWatchHistory();
    const updated = list.filter((item) => {
      if (String(item.movieId) !== String(movieId)) return true;
      if (episodeId && String(item.episodeId) !== String(episodeId)) return true;
      return false;
    });

    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));

    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('watch_history_updated', { detail: updated })
      );
    }

    return updated;
  } catch {
    return getWatchHistory();
  }
}

/**
 * Clears all watch history.
 */
export function clearWatchHistory(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('watch_history_updated', { detail: [] })
      );
    }
  } catch {
    // Ignore storage errors
  }
}
