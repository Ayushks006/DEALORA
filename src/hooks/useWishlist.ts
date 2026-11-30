import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from './useAuth';
import {
  addWishlistItem,
  clearWishlistRemote,
  fetchWishlist,
  removeWishlistItem,
} from '../services/wishlistService';

const STORAGE_KEY = 'delora_wishlist_v1';

interface WishlistContextValue {
  wishlistIds: string[];
  isWishlisted: (id: string) => boolean;
  toggleWishlist: (id: string) => void;
  removeFromWishlist: (id: string) => void;
  clearWishlist: () => void;
  isSyncedRemote: boolean;
}

const WishlistContext = createContext<WishlistContextValue | null>(null);

function isNumericBackendId(id: string): boolean {
  return /^\d+$/.test(id);
}

function readStoredWishlist(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();
  const [wishlistIds, setWishlistIds] = useState<string[]>(readStoredWishlist);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(wishlistIds));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [wishlistIds]);

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    fetchWishlist()
      .then((remoteProducts) => {
        if (cancelled) return;
        const remoteIds = remoteProducts.map((p) => p.id);
        setWishlistIds((prev) => Array.from(new Set([...remoteIds, ...prev])));
      })
      .catch(() => {
        // Keep local wishlist if backend sync fails
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  const isWishlisted = useCallback(
    (id: string) => wishlistIds.includes(id),
    [wishlistIds]
  );

  const toggleWishlist = useCallback(
    (id: string) => {
      const currentlySaved = wishlistIds.includes(id);
      setWishlistIds((prev) =>
        prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
      );
      if (isAuthenticated && isNumericBackendId(id)) {
        const req = currentlySaved ? removeWishlistItem(id) : addWishlistItem(id);
        req.catch(() => {
          // Graceful fallback: local state remains updated
        });
      }
    },
    [isAuthenticated, wishlistIds]
  );

  const removeFromWishlist = useCallback(
    (id: string) => {
      setWishlistIds((prev) => prev.filter((item) => item !== id));
      if (isAuthenticated && isNumericBackendId(id)) {
        removeWishlistItem(id).catch(() => {
          // Graceful fallback
        });
      }
    },
    [isAuthenticated]
  );

  const clearWishlist = useCallback(() => {
    setWishlistIds([]);
    if (isAuthenticated) {
      clearWishlistRemote().catch(() => {
        // Graceful fallback
      });
    }
  }, [isAuthenticated]);

  return React.createElement(
    WishlistContext.Provider,
    {
      value: {
        wishlistIds,
        isWishlisted,
        toggleWishlist,
        removeFromWishlist,
        clearWishlist,
        isSyncedRemote: isAuthenticated,
      },
    },
    children
  );
}

export function useWishlist(): WishlistContextValue {
  const ctx = useContext(WishlistContext);
  if (!ctx) {
    throw new Error('useWishlist must be used within a WishlistProvider');
  }
  return ctx;
}
