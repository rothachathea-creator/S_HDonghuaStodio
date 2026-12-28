export interface Episode {
  id: string;
  movie_id: string;
  episode_number: number;
  title: string;
  telegram_channel_id: string | null;
  telegram_message_id: number | null;
  is_vip: boolean;
  created_at: string;
  video_url?: string | null;
}

export interface Movie {
  id: string;
  title: string;
  description: string;
  poster_url: string;
  category: string;
  is_vip: boolean;
  created_at: string;
  episodes: Episode[];
  backdrop_url?: string;
}

export function getMovieYear(createdAt: string): string {
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return String(date.getFullYear());
}

export function formatMovieAlertTitle(movie: Movie): string {
  return `រឿងភាគ៖ ${movie.title}`;
}

export {
  checkEpisodeAccess,
  hasEpisodeAccess,
  type UserProfile,
} from '../utils/vipAccess';

