export interface UserProfile {
  id?: string;
  is_vip?: boolean | null;
  vip_expires_at?: string | Date | null;
  [key: string]: any;
}

/**
 * Checks if a user has access to a specific movie episode.
 *
 * Strict rule:
 * const hasAccess = !episode.is_vip || (userProfile?.is_vip === true && userProfile?.vip_expires_at && new Date(userProfile.vip_expires_at) > new Date()) || purchasedMovieIds.includes(movie.id);
 */
export function checkEpisodeAccess(
  episode: { is_vip?: boolean | null } | null | undefined,
  movie: { id: string } | null | undefined,
  userProfile?: UserProfile | null,
  purchasedMovieIds: string[] = []
): boolean {
  if (!episode) return false;
  if (!movie) return !episode.is_vip;

  const safePurchasedMovieIds = purchasedMovieIds ?? [];

  const hasAccess =
    !episode.is_vip ||
    (userProfile?.is_vip === true &&
      userProfile?.vip_expires_at &&
      new Date(userProfile.vip_expires_at) > new Date()) ||
    safePurchasedMovieIds.includes(movie.id);

  return Boolean(hasAccess);
}

export const hasEpisodeAccess = checkEpisodeAccess;
