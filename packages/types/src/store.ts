export const STORE_LISTING_KINDS = ['material', 'ebook', 'audiobook'] as const
export type StoreListingKind = (typeof STORE_LISTING_KINDS)[number]

export const STORE_LISTING_AUDIENCES = ['public', 'school', 'both'] as const
export type StoreListingAudience = (typeof STORE_LISTING_AUDIENCES)[number]

export const STORE_LISTING_ACCESS = ['free', 'paid'] as const
export type StoreListingAccess = (typeof STORE_LISTING_ACCESS)[number]

export const STORE_LISTING_STATUSES = ['draft', 'published'] as const
export type StoreListingStatus = (typeof STORE_LISTING_STATUSES)[number]

export const STORE_ORDER_STATUSES = ['pending', 'paid', 'cancelled'] as const
export type StoreOrderStatus = (typeof STORE_ORDER_STATUSES)[number]

export const STORE_ENTITLEMENT_SOURCES = ['free', 'purchase', 'grant'] as const
export type StoreEntitlementSource = (typeof STORE_ENTITLEMENT_SOURCES)[number]

export interface StoreListing {
  id: number
  bookId: number
  title: string
  summary: string | null
  kind: StoreListingKind
  audience: StoreListingAudience
  access: StoreListingAccess
  priceVnd: number
  status: StoreListingStatus
  publishedAt: string | null
  entitled: boolean
  pendingOrderId: number | null
}

export interface StoreListingPage {
  items: StoreListing[]
  total: number
  page: number
  size: number
}

export interface StoreBookCandidate {
  bookId: number
  title: string
  libraryId: number
}

export interface StoreOrder {
  id: number
  listingId: number
  userId: number
  amountVnd: number
  status: StoreOrderStatus
  createdAt: string
  title: string
}
