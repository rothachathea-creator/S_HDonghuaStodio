import { useState } from 'react';
import { Film } from 'lucide-react';

interface PosterImageProps {
  src: string;
  alt: string;
  title: string;
  className?: string;
}

export function PosterImage({ src, alt, title, className = '' }: PosterImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#232323] via-[#1a1a1a] to-[#121212] p-4 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Film className="mb-2 h-8 w-8 text-[#f5b400]/60" aria-hidden="true" />
        <span className="line-clamp-2 text-xs font-medium text-[#b5b5b5]">{title}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
