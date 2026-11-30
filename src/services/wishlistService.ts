import { apiRequest } from './apiClient';
import { BackendProduct } from './apiTypes';
import { mapBackendProduct } from './productMapper';
import { Product } from '../types/product';

export async function fetchWishlist(): Promise<Product[]> {
  const rows = await apiRequest<BackendProduct[]>('/users/me/wishlist');
  return rows.map(mapBackendProduct);
}

export async function addWishlistItem(productId: string): Promise<Product> {
  const row = await apiRequest<BackendProduct>(`/users/me/wishlist/${productId}`, {
    method: 'POST',
  });
  return mapBackendProduct(row);
}

export async function removeWishlistItem(productId: string): Promise<void> {
  await apiRequest<{ removed: boolean; product_id: number }>(
    `/users/me/wishlist/${productId}`,
    { method: 'DELETE' }
  );
}

export async function clearWishlistRemote(): Promise<void> {
  await apiRequest<{ cleared: number }>('/users/me/wishlist', {
    method: 'DELETE',
  });
}
