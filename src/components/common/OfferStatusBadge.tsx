import { Clock, Info } from 'lucide-react';
import { useCountdown } from '../../hooks/useCountdown';

interface OfferStatusBadgeProps {
  expirationTimestamp?: number | null;
  compact?: boolean;
}

export function OfferStatusBadge({
  expirationTimestamp,
  compact = false,
}: OfferStatusBadgeProps) {
  const countdown = useCountdown(expirationTimestamp);

  if (!countdown.hasExpiration) {
    return (
      <span
        className={`inline-flex items-center gap-1 text-[#777777] ${
          compact ? 'text-[11px]' : 'text-xs'
        }`}
      >
        <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Offer availability may change</span>
      </span>
    );
  }

  if (countdown.isExpired) {
    return (
      <span
        className={`inline-flex items-center gap-1 font-medium text-[#777777] ${
          compact ? 'text-[11px]' : 'text-xs'
        }`}
      >
        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Offer expired</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1 font-medium tabular-nums text-[#FF793D] ${
        compact ? 'text-[11px]' : 'text-xs'
      }`}
    >
      <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>Ends in {countdown.formatted}</span>
    </span>
  );
}
