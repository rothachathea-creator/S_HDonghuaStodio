import { useState } from 'react';
import { Clock, Play, Trash2, X } from 'lucide-react';
import type { WatchHistoryItem } from '../utils/watchHistory';
import {
  clearWatchHistory,
  formatDuration,
  removeWatchHistoryItem,
  toKhmerDigits,
} from '../utils/watchHistory';
import { triggerHaptic } from '../types/telegram';
import { PosterImage } from './PosterImage';

interface ContinueWatchingShelfProps {
  items: WatchHistoryItem[];
  onResume: (item: WatchHistoryItem) => void;
  onClear?: () => void;
}

export function ContinueWatchingShelf({
  items,
  onResume,
  onClear,
}: ContinueWatchingShelfProps) {
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  if (!items || items.length === 0) {
    return null;
  }

  const handleRemove = (e: React.MouseEvent, item: WatchHistoryItem) => {
    e.stopPropagation();
    triggerHaptic('light');
    removeWatchHistoryItem(item.movieId, item.episodeId);
  };

  const handleClearAll = () => {
    triggerHaptic('medium');
    clearWatchHistory();
    setShowClearConfirm(false);
    onClear?.();
  };

  return (
    <section
      aria-label="បន្តទស្សនា"
      className="mb-8 rounded-2xl border border-[#2a2a2a] bg-[#181818]/80 p-4 sm:p-5 backdrop-blur-sm"
    >
      {/* Header */}
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#f5b400]/15 text-[#f5b400]">
            <Clock className="h-4 w-4" />
          </div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-[#f5f5f5] sm:text-lg">
              បន្តទស្សនា
            </h2>
            <span className="rounded-full bg-[#262626] px-2 py-0.5 text-[11px] font-semibold text-[#f5b400]">
              {toKhmerDigits(items.length)}
            </span>
          </div>
        </div>

        <div>
          {showClearConfirm ? (
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#a3a3a3]">លុបទាំងអស់?</span>
              <button
                type="button"
                onClick={handleClearAll}
                className="rounded-lg bg-red-500/20 border border-red-500/40 px-2.5 py-1 text-xs font-semibold text-red-300 hover:bg-red-500/30"
              >
                យល់ព្រម
              </button>
              <button
                type="button"
                onClick={() => setShowClearConfirm(false)}
                className="rounded-lg bg-[#262626] px-2.5 py-1 text-xs text-[#d4d4d4] hover:bg-[#333]"
              >
                ទេ
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setShowClearConfirm(true);
              }}
              className="flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-[#a3a3a3] transition-colors hover:bg-[#262626] hover:text-[#f5f5f5]"
              title="សម្អាតប្រវត្តិទស្សនាទាំងអស់"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>សម្អាត</span>
            </button>
          )}
        </div>
      </div>

      {/* Horizontal Carousel */}
      <div className="flex gap-3.5 overflow-x-auto pb-2 pt-1 scrollbar-thin scrollbar-thumb-[#333] scrollbar-track-transparent">
        {items.map((item) => {
          const percent = Math.min(100, Math.max(2, item.percent));

          return (
            <div
              key={`${item.movieId}-${item.episodeId}`}
              onClick={() => {
                triggerHaptic('light');
                onResume(item);
              }}
              className="group relative flex w-44 sm:w-52 shrink-0 cursor-pointer flex-col overflow-hidden rounded-xl border border-[#2a2a2a] bg-[#141414] transition-all duration-200 hover:-translate-y-1 hover:border-[#f5b400]/60 hover:shadow-xl hover:shadow-black/50"
            >
              {/* Poster Container with Aspect Ratio */}
              <div className="relative aspect-video w-full overflow-hidden bg-[#1f1f1f]">
                <PosterImage
                  src={item.posterUrl}
                  alt={item.movieTitle}
                  title={item.movieTitle}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />

                {/* Dark Vignette Overlay */}
                <div
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent"
                  aria-hidden="true"
                />

                {/* Play Button Icon on Hover */}
                <div className="absolute inset-0 flex items-center justify-center opacity-85 transition-opacity group-hover:opacity-100">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#f5b400] text-[#121212] shadow-lg transition-transform duration-150 group-hover:scale-110">
                    <Play className="h-4 w-4 fill-current translate-x-0.5" />
                  </div>
                </div>

                {/* VIP Badge */}
                {item.isVip && (
                  <span className="absolute left-2 top-2 rounded bg-[#f5b400] px-1.5 py-0.5 text-[10px] font-bold text-[#121212] shadow-sm">
                    VIP
                  </span>
                )}

                {/* Remove from Continue Watching Button */}
                <button
                  type="button"
                  onClick={(e) => handleRemove(e, item)}
                  aria-label={`លុប ${item.movieTitle} ចេញពីការបន្តទស្សនា`}
                  className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-[#d4d4d4] opacity-80 backdrop-blur-sm transition-all hover:bg-red-500 hover:text-white hover:opacity-100"
                  title="លុបចេញពីការបន្តទស្សនា"
                >
                  <X className="h-3.5 w-3.5" />
                </button>

                {/* Playback Progress Bar on bottom of video */}
                <div className="absolute inset-x-0 bottom-0 h-1.5 w-full bg-black/60">
                  <div
                    className="h-full bg-gradient-to-r from-[#f5b400] to-[#ffc31f] transition-all duration-300"
                    style={{ width: `${percent}%` }}
                  />
                </div>
              </div>

              {/* Movie and Episode Metadata */}
              <div className="flex flex-1 flex-col justify-between p-2.5">
                <div className="min-w-0">
                  <h3 className="truncate text-xs font-bold text-[#f5f5f5] group-hover:text-[#f5b400] sm:text-sm">
                    {item.movieTitle}
                  </h3>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-[#a3a3a3]">
                    <span className="truncate font-medium text-[#e5e5e5]">
                      ភាគ {toKhmerDigits(item.episodeNumber)}
                    </span>
                    <span className="tabular-nums font-semibold text-[#f5b400]">
                      {toKhmerDigits(item.percent)}%
                    </span>
                  </div>
                </div>

                <div className="mt-1.5 flex items-center justify-between text-[10px] text-[#808080]">
                  <span>
                    {formatDuration(item.progressSeconds)} / {formatDuration(item.durationSeconds)}
                  </span>
                  <span className="text-[10px] text-[#f5b400] font-medium group-hover:underline">
                    បន្តទស្សនា ›
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
