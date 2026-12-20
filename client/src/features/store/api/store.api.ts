import type { StoreBookCandidate, StoreListing, StoreListingPage, StoreOrder } from '@bookorbit/types'
import { apiJson, jsonBody } from '@/lib/api-json'

export interface StoreListParams {
  q?: string
  kind?: string
  audience?: string
  access?: string
  page?: number
}

function queryString(params: StoreListParams): string {
  const search = new URLSearchParams()
  if (params.q) search.set('q', params.q)
  if (params.kind) search.set('kind', params.kind)
  if (params.audience) search.set('audience', params.audience)
  if (params.access) search.set('access', params.access)
  if (params.page) search.set('page', String(params.page))
  const encoded = search.toString()
  return encoded ? `?${encoded}` : ''
}

export function fetchStoreListings(params: StoreListParams): Promise<StoreListingPage> {
  return apiJson(`/api/v1/store/listings${queryString(params)}`, undefined, 'store.loadFailed')
}

export function fetchStoreListing(id: number): Promise<StoreListing> {
  return apiJson(`/api/v1/store/listings/${id}`, undefined, 'store.loadFailed')
}

export function fetchMyStoreListings(): Promise<StoreListing[]> {
  return apiJson('/api/v1/store/mine', undefined, 'store.loadFailed')
}

export function claimStoreListing(id: number): Promise<StoreListing> {
  return apiJson(`/api/v1/store/listings/${id}/claim`, { method: 'POST' }, 'store.claimFailed')
}

export function orderStoreListing(id: number): Promise<StoreOrder> {
  return apiJson(`/api/v1/store/listings/${id}/orders`, { method: 'POST' }, 'store.orderFailed')
}

export function fetchManagedStoreListings(params: StoreListParams): Promise<StoreListingPage> {
  return apiJson(`/api/v1/store/manage/listings${queryString(params)}`, undefined, 'store.loadFailed')
}

export function searchStoreBooks(q: string): Promise<StoreBookCandidate[]> {
  return apiJson(`/api/v1/store/manage/books?q=${encodeURIComponent(q)}`, undefined, 'store.loadFailed')
}

export function createStoreListing(payload: {
  bookId: number
  summary?: string
  kind: string
  audience: string
  access: string
  priceVnd: number
  status: string
}): Promise<StoreListing> {
  return apiJson('/api/v1/store/manage/listings', jsonBody('POST', payload), 'store.saveFailed')
}

export function updateStoreListing(id: number, payload: { status: string }): Promise<StoreListing> {
  return apiJson(`/api/v1/store/manage/listings/${id}`, jsonBody('PATCH', payload), 'store.saveFailed')
}

export function fetchPendingStoreOrders(): Promise<StoreOrder[]> {
  return apiJson('/api/v1/store/manage/orders', undefined, 'store.loadFailed')
}

export function decideStoreOrder(id: number, status: 'paid' | 'cancelled'): Promise<StoreOrder> {
  return apiJson(`/api/v1/store/manage/orders/${id}`, jsonBody('POST', { status }), 'store.saveFailed')
}

export function grantStoreAccess(userId: number, listingId: number): Promise<StoreListing> {
  return apiJson('/api/v1/store/manage/grants', jsonBody('POST', { userId, listingId }), 'store.saveFailed')
}

export function storeCoverUrl(listingId: number): string {
  return `/api/v1/store/listings/${listingId}/cover`
}
