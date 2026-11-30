import { useState } from 'react';
import { Package } from 'lucide-react';

interface SmartImageProps {
  src: string;
  alt: string;
  className?: string;
  aspectClassName?: string;
  priority?: 'high' | 'normal';
  objectFit?: 'cover' | 'contain';
}

export function SmartImage({
  src,
  alt,
  className = '',
  aspectClassName = 'aspect-[4/3]',
  priority = 'normal',
  objectFit = 'cover',
}: SmartImageProps) {
  const [hasError, setHasError] = useState(false);

  if (hasError || !src) {
    return (
      <div
        className={`${aspectClassName} flex w-full flex-col items-center justify-center bg-[#F2F2EF] text-[#777777] ${className}`}
        role="img"
        aria-label={alt}
      >
        <Package className="mb-1.5 h-6 w-6 stroke-[1.5]" aria-hidden="true" />
        <span className="px-3 text-center text-xs font-medium tracking-tight">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <div className={`${aspectClassName} relative w-full overflow-hidden bg-[#F2F2EF]`}>
      <img
        src={src}
        alt={alt}
        loading={priority === 'high' ? undefined : 'lazy'}
        fetchPriority={priority === 'high' ? 'high' : undefined}
        decoding="async"
        onError={() => setHasError(true)}
        className={`h-full w-full ${
          objectFit === 'contain' ? 'object-contain p-3' : 'object-cover'
        } ${className}`}
      />
    </div>
  );
}
