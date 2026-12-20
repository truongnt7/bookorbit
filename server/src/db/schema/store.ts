import { sql } from 'drizzle-orm';
import { check, index, integer, pgTable, serial, text, timestamp, uniqueIndex, varchar } from 'drizzle-orm/pg-core';

import type {
  StoreEntitlementSource,
  StoreListingAccess,
  StoreListingAudience,
  StoreListingKind,
  StoreListingStatus,
  StoreOrderStatus,
} from '@bookorbit/types';

import { users } from './auth';
import { books } from './books';

export const storeListings = pgTable(
  'store_listings',
  {
    id: serial('id').primaryKey(),
    bookId: integer('book_id')
      .notNull()
      .references(() => books.id, { onDelete: 'cascade' }),
    summary: text('summary'),
    kind: varchar('kind', { length: 20 }).$type<StoreListingKind>().notNull(),
    audience: varchar('audience', { length: 20 }).$type<StoreListingAudience>().notNull().default('both'),
    access: varchar('access', { length: 10 }).$type<StoreListingAccess>().notNull(),
    priceVnd: integer('price_vnd').notNull().default(0),
    status: varchar('status', { length: 20 }).$type<StoreListingStatus>().notNull().default('draft'),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdateFn(() => new Date()),
  },
  (t) => [
    uniqueIndex('store_listings_book_id_uidx').on(t.bookId),
    index('store_listings_status_published_idx').on(t.status, t.publishedAt),
    check('store_listings_kind_chk', sql`${t.kind} in ('material', 'ebook', 'audiobook')`),
    check('store_listings_audience_chk', sql`${t.audience} in ('public', 'school', 'both')`),
    check('store_listings_access_chk', sql`${t.access} in ('free', 'paid')`),
    check('store_listings_status_chk', sql`${t.status} in ('draft', 'published')`),
    check('store_listings_price_chk', sql`(${t.access} = 'free' and ${t.priceVnd} = 0) or (${t.access} = 'paid' and ${t.priceVnd} > 0)`),
  ],
);

export const storeEntitlements = pgTable(
  'store_entitlements',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    listingId: integer('listing_id')
      .notNull()
      .references(() => storeListings.id, { onDelete: 'cascade' }),
    source: varchar('source', { length: 20 }).$type<StoreEntitlementSource>().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('store_entitlements_user_listing_uidx').on(t.userId, t.listingId),
    index('store_entitlements_listing_idx').on(t.listingId),
    check('store_entitlements_source_chk', sql`${t.source} in ('free', 'purchase', 'grant')`),
  ],
);

export const storeOrders = pgTable(
  'store_orders',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    listingId: integer('listing_id')
      .notNull()
      .references(() => storeListings.id, { onDelete: 'cascade' }),
    amountVnd: integer('amount_vnd').notNull(),
    status: varchar('status', { length: 20 }).$type<StoreOrderStatus>().notNull().default('pending'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdateFn(() => new Date()),
  },
  (t) => [
    index('store_orders_user_idx').on(t.userId, t.createdAt),
    index('store_orders_status_idx').on(t.status, t.createdAt),
    uniqueIndex('store_orders_pending_user_listing_uidx')
      .on(t.userId, t.listingId)
      .where(sql`${t.status} = 'pending'`),
    check('store_orders_status_chk', sql`${t.status} in ('pending', 'paid', 'cancelled')`),
    check('store_orders_amount_chk', sql`${t.amountVnd} > 0`),
  ],
);
