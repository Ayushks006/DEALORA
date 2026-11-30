import { apiRequest, getStoredAuthToken, setStoredAuthToken } from './apiClient';
import {
  AuthTokenResponse,
  BackendCategory,
  PickedForYouResponse,
  SearchHistorySchema,
  UserInterestsUpdateRequest,
  UserInterestSchema,
  UserProfileResponse,
} from './apiTypes';
import { mapBackendProduct } from './productMapper';
import { Product } from '../types/product';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface SignUpPayload {
  name: string;
  email: string;
  password: string;
  preferred_categories?: BackendCategory[];
}

export async function login(payload: LoginPayload): Promise<AuthTokenResponse> {
  const res = await apiRequest<AuthTokenResponse>('/auth/login', {
    method: 'POST',
    body: payload,
    skipAuth: true,
  });
  if (res.access_token) {
    setStoredAuthToken(res.access_token);
  }
  return res;
}

export async function signup(payload: SignUpPayload): Promise<AuthTokenResponse> {
  const res = await apiRequest<AuthTokenResponse>('/auth/signup', {
    method: 'POST',
    body: payload,
    skipAuth: true,
  });
  if (res.access_token) {
    setStoredAuthToken(res.access_token);
  }
  return res;
}

export async function fetchCurrentUser(): Promise<UserProfileResponse | null> {
  if (!getStoredAuthToken()) return null;
  return apiRequest<UserProfileResponse>('/auth/me');
}

export function logout(): void {
  setStoredAuthToken(null);
}

export async function fetchSearchHistory(limit = 10): Promise<SearchHistorySchema[]> {
  return apiRequest<SearchHistorySchema[]>('/users/me/search-history', {
    params: { limit },
  });
}

export async function fetchUserInterests(): Promise<UserInterestSchema[]> {
  return apiRequest<UserInterestSchema[]>('/users/me/interests');
}

export async function updateUserInterests(
  payload: UserInterestsUpdateRequest
): Promise<UserInterestSchema[]> {
  return apiRequest<UserInterestSchema[]>('/users/me/interests', {
    method: 'PUT',
    body: payload,
  });
}

export async function fetchMyRecommendations(
  limit = 20,
  offset = 0
): Promise<{ items: Product[]; total: number }> {
  const raw = await apiRequest<PickedForYouResponse>('/users/me/recommendations', {
    params: { limit, offset },
  });
  return {
    items: raw.items.map(mapBackendProduct),
    total: raw.total,
  };
}
