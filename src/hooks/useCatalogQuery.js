import { useQuery } from '@tanstack/react-query';
import catalogService from '../services/catalogService';
import storeService from '../services/storeService';

/**
 * High-performance TanStack Query hook for Store Bootstrap (Settings, Categories, Promotions, Bestsellers)
 */
export function useBootstrapQuery() {
  return useQuery({
    queryKey: ['store', 'bootstrap'],
    queryFn: () => storeService.getBootstrap(),
    staleTime: 10 * 60 * 1000, // 10 minutes
    gcTime: 30 * 60 * 1000,
    select: (res) => res?.data || null,
  });
}

/**
 * High-performance TanStack Query hook for Bestselling products with 0ms initial cache
 */
export function useBestsellersQuery(limit = 10) {
  return useQuery({
    queryKey: ['products', 'bestsellers', limit],
    queryFn: () => catalogService.getBestsellers(limit),
    initialData: () => catalogService.getInitialBestsellers(limit),
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    select: (res) => (Array.isArray(res?.data) ? res.data : []),
  });
}

/**
 * High-performance TanStack Query hook for New Arrivals with 0ms initial cache
 */
export function useNewArrivalsQuery(limit = 10) {
  return useQuery({
    queryKey: ['products', 'new_arrivals', limit],
    queryFn: () => catalogService.getNewArrivals(limit),
    initialData: () => catalogService.getInitialNewArrivals(limit),
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    select: (res) => (Array.isArray(res?.data) ? res.data : []),
  });
}

/**
 * High-performance TanStack Query hook for Filtered Products with 0ms initial cache
 */
export function useProductsQuery(params = {}) {
  const paramsKey = JSON.stringify(params);
  return useQuery({
    queryKey: ['products', 'list', paramsKey],
    queryFn: () => catalogService.getProducts(params),
    initialData: () => catalogService.getInitialProducts(params),
    staleTime: 3 * 60 * 1000,
    gcTime: 15 * 60 * 1000,
  });
}

/**
 * High-performance TanStack Query hook for Store Categories
 */
export function useCategoriesQuery() {
  return useQuery({
    queryKey: ['store', 'categories'],
    queryFn: () => catalogService.getCategories(),
    initialData: () => catalogService.getInitialCategories(),
    staleTime: 15 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    select: (res) => (Array.isArray(res?.data) ? res.data : []),
  });
}
