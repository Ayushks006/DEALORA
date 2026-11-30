import { useEffect, useState } from 'react';

export interface CountdownState {
  hasExpiration: boolean;
  isExpired: boolean;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  formatted: string;
}

function computeRemaining(expirationTimestamp?: number | null): CountdownState {
  if (expirationTimestamp === null || expirationTimestamp === undefined) {
    return {
      hasExpiration: false,
      isExpired: false,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      formatted: 'Offer availability may change',
    };
  }

  const diff = Math.max(0, expirationTimestamp - Date.now());
  if (diff <= 0) {
    return {
      hasExpiration: true,
      isExpired: true,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      formatted: 'Offer expired',
    };
  }

  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const pad = (n: number) => String(n).padStart(2, '0');
  const formatted =
    days > 0
      ? `${days}d ${pad(hours)}h ${pad(minutes)}m`
      : `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;

  return {
    hasExpiration: true,
    isExpired: false,
    days,
    hours,
    minutes,
    seconds,
    formatted,
  };
}

export function useCountdown(expirationTimestamp?: number | null): CountdownState {
  const [state, setState] = useState<CountdownState>(() =>
    computeRemaining(expirationTimestamp)
  );

  useEffect(() => {
    const initial = computeRemaining(expirationTimestamp);
    setState(initial);

    if (!initial.hasExpiration || initial.isExpired) {
      return;
    }

    const timer = window.setInterval(() => {
      const next = computeRemaining(expirationTimestamp);
      setState(next);
      if (next.isExpired) {
        window.clearInterval(timer);
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [expirationTimestamp]);

  return state;
}
