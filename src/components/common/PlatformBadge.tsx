import { ShoppingPlatform } from '../../types/product';
import { getPlatformBadgeStyle } from '../../utils/formatters';

interface PlatformBadgeProps {
  platform: ShoppingPlatform;
  size?: 'sm' | 'md';
}

export function PlatformBadge({ platform, size = 'sm' }: PlatformBadgeProps) {
  const style = getPlatformBadgeStyle(platform);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md font-medium ${style.bg} ${style.text} ${
        size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} aria-hidden="true" />
      {platform}
    </span>
  );
}
