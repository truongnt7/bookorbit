import { Inject, Injectable } from '@nestjs/common';
import { and, count, desc, eq, ilike, inArray, or, sql, type SQL } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';

import type { StoreListingAccess, StoreListingAudience, StoreListingKind, StoreListingStatus } from '@bookorbit/types';

import { DB } from '../../db';
import * as schema from '../../db/schema';
import { books } from '../../db/schema/books';
import { bookMetadata } from '../../db/schema/metadata';
import { storeEntitlements, storeListings, storeOrders } from '../../db/schema/store';
import { users } from '../../db/schema/auth';

type Db = NodePgDatabase<typeof schema>;

export interface StoreListingRow {
  id: number;
  bookId: number;
  title: string | null;
  summary: string | null;
  kind: StoreListingKind;
  audience: StoreListingAudience;
  access: StoreListingAccess;
  priceVnd: number;
  status: StoreListingStatus;
  publishedAt: Date | null;
  entitled: boolean;
  pendingOrderId: number | null;
}

@Injectable()
export class StoreRepository {
  constructor(@Inject(DB) private readonly db: Db) {}

  async findBookLibraryId(bookId: number): Promise<number | null> {
    const [row] = await this.db.select({ libraryId: books.libraryId }).from(books).where(eq(books.id, bookId)).limit(1);
    return row?.libraryId ?? null;
  }

  async findListingById(id: number): Promise<typeof storeListings.$inferSelect | null> {
    const [row] = await this.db.select().from(storeListings).where(eq(storeListings.id, id)).limit(1);
    return row ?? null;
  }

  async findListingByBookId(bookId: number): Promise<typeof storeListings.$inferSelect | null> {
    const [row] = await this.db.select().from(storeListings).where(eq(storeListings.bookId, bookId)).limit(1);
    return row ?? null;
  }

  async insertListing(values: typeof storeListings.$inferInsert): Promise<typeof storeListings.$inferSelect> {
    const [row] = await this.db.insert(storeListings).values(values).returning();
    return row!;
  }

  async updateListing(id: number, values: Partial<typeof storeListings.$inferInsert>): Promise<typeof storeListings.$inferSelect | null> {
    const [row] = await this.db.update(storeListings).set(values).where(eq(storeListings.id, id)).returning();
    return row ?? null;
  }

  async listListings(input: {
    userId: number;
    publishedOnly: boolean;
    q?: string;
    kind?: StoreListingKind;
    audience?: StoreListingAudience;
    access?: StoreListingAccess;
    page: number;
    size: number;
  }): Promise<{ rows: StoreListingRow[]; total: number }> {
    const filters: SQL[] = [];
    if (input.publishedOnly) filters.push(eq(storeListings.status, 'published'));
    if (input.kind) filters.push(eq(storeListings.kind, input.kind));
    if (input.audience) {
      const audienceFilter = or(eq(storeListings.audience, input.audience), eq(storeListings.audience, 'both'));
      if (audienceFilter) filters.push(audienceFilter);
    }
    if (input.access) filters.push(eq(storeListings.access, input.access));
    if (input.q) filters.push(ilike(bookMetadata.title, `%${input.q.replace(/[%_]/g, '\\$&')}%`));
    const where = filters.length > 0 ? and(...filters) : undefined;

    const [totalRow] = await this.db
      .select({ total: count() })
      .from(storeListings)
      .innerJoin(books, eq(books.id, storeListings.bookId))
      .leftJoin(bookMetadata, eq(bookMetadata.bookId, books.id))
      .where(where);

    const rows = await this.db
      .select({
        id: storeListings.id,
        bookId: storeListings.bookId,
        title: bookMetadata.title,
        summary: storeListings.summary,
        kind: storeListings.kind,
        audience: storeListings.audience,
        access: storeListings.access,
        priceVnd: storeListings.priceVnd,
        status: storeListings.status,
        publishedAt: storeListings.publishedAt,
        entitled: sql<boolean>`${storeEntitlements.id} is not null`,
        pendingOrderId: storeOrders.id,
      })
      .from(storeListings)
      .innerJoin(books, eq(books.id, storeListings.bookId))
      .leftJoin(bookMetadata, eq(bookMetadata.bookId, books.id))
      .leftJoin(storeEntitlements, and(eq(storeEntitlements.listingId, storeListings.id), eq(storeEntitlements.userId, input.userId)))
      .leftJoin(
        storeOrders,
        and(eq(storeOrders.listingId, storeListings.id), eq(storeOrders.userId, input.userId), eq(storeOrders.status, 'pending')),
      )
      .where(where)
      .orderBy(desc(storeListings.publishedAt), desc(storeListings.id))
      .limit(input.size)
      .offset((input.page - 1) * input.size);

    return { rows, total: Number(totalRow?.total ?? 0) };
  }

  async getListingView(id: number, userId: number, publishedOnly: boolean): Promise<StoreListingRow | null> {
    const filters = [eq(storeListings.id, id)];
    if (publishedOnly) filters.push(eq(storeListings.status, 'published'));
    const [row] = await this.db
      .select({
        id: storeListings.id,
        bookId: storeListings.bookId,
        title: bookMetadata.title,
        summary: storeListings.summary,
        kind: storeListings.kind,
        audience: storeListings.audience,
        access: storeListings.access,
        priceVnd: storeListings.priceVnd,
        status: storeListings.status,
        publishedAt: storeListings.publishedAt,
        entitled: sql<boolean>`${storeEntitlements.id} is not null`,
        pendingOrderId: storeOrders.id,
      })
      .from(storeListings)
      .innerJoin(books, eq(books.id, storeListings.bookId))
      .leftJoin(bookMetadata, eq(bookMetadata.bookId, books.id))
      .leftJoin(storeEntitlements, and(eq(storeEntitlements.listingId, storeListings.id), eq(storeEntitlements.userId, userId)))
      .leftJoin(storeOrders, and(eq(storeOrders.listingId, storeListings.id), eq(storeOrders.userId, userId), eq(storeOrders.status, 'pending')))
      .where(and(...filters))
      .limit(1);
    return row ?? null;
  }

  async listMine(userId: number): Promise<StoreListingRow[]> {
    return this.db
      .select({
        id: storeListings.id,
        bookId: storeListings.bookId,
        title: bookMetadata.title,
        summary: storeListings.summary,
        kind: storeListings.kind,
        audience: storeListings.audience,
        access: storeListings.access,
        priceVnd: storeListings.priceVnd,
        status: storeListings.status,
        publishedAt: storeListings.publishedAt,
        entitled: sql<boolean>`true`,
        pendingOrderId: sql<number | null>`null`,
      })
      .from(storeEntitlements)
      .innerJoin(storeListings, eq(storeListings.id, storeEntitlements.listingId))
      .innerJoin(books, eq(books.id, storeListings.bookId))
      .leftJoin(bookMetadata, eq(bookMetadata.bookId, books.id))
      .where(and(eq(storeEntitlements.userId, userId), eq(storeListings.status, 'published')))
      .orderBy(desc(storeEntitlements.createdAt));
  }

  async hasEntitlement(userId: number, listingId: number): Promise<boolean> {
    const [row] = await this.db
      .select({ id: storeEntitlements.id })
      .from(storeEntitlements)
      .where(and(eq(storeEntitlements.userId, userId), eq(storeEntitlements.listingId, listingId)))
      .limit(1);
    return row !== undefined;
  }

  async insertEntitlement(userId: number, listingId: number, source: 'free' | 'purchase' | 'grant'): Promise<void> {
    await this.db
      .insert(storeEntitlements)
      .values({ userId, listingId, source })
      .onConflictDoNothing({ target: [storeEntitlements.userId, storeEntitlements.listingId] });
  }

  async findPendingOrder(userId: number, listingId: number) {
    const [row] = await this.db
      .select()
      .from(storeOrders)
      .where(and(eq(storeOrders.userId, userId), eq(storeOrders.listingId, listingId), eq(storeOrders.status, 'pending')))
      .limit(1);
    return row ?? null;
  }

  async insertOrder(userId: number, listingId: number, amountVnd: number) {
    const [row] = await this.db.insert(storeOrders).values({ userId, listingId, amountVnd, status: 'pending' }).returning();
    return row!;
  }

  async findOrder(id: number) {
    const [row] = await this.db.select().from(storeOrders).where(eq(storeOrders.id, id)).limit(1);
    return row ?? null;
  }

  async updateOrderStatus(id: number, status: 'paid' | 'cancelled') {
    const [row] = await this.db.update(storeOrders).set({ status }).where(eq(storeOrders.id, id)).returning();
    return row ?? null;
  }

  async listPendingOrders() {
    return this.db
      .select({
        id: storeOrders.id,
        listingId: storeOrders.listingId,
        userId: storeOrders.userId,
        amountVnd: storeOrders.amountVnd,
        status: storeOrders.status,
        createdAt: storeOrders.createdAt,
        title: bookMetadata.title,
      })
      .from(storeOrders)
      .innerJoin(storeListings, eq(storeListings.id, storeOrders.listingId))
      .leftJoin(bookMetadata, eq(bookMetadata.bookId, storeListings.bookId))
      .where(eq(storeOrders.status, 'pending'))
      .orderBy(desc(storeOrders.createdAt))
      .limit(100);
  }

  async searchBooks(q: string, libraryIds: number[] | null) {
    if (libraryIds && libraryIds.length === 0) return [];
    const filters = [ilike(bookMetadata.title, `%${q.replace(/[%_]/g, '\\$&')}%`)];
    if (libraryIds) filters.push(inArray(books.libraryId, libraryIds));
    return this.db
      .select({
        bookId: books.id,
        title: bookMetadata.title,
        libraryId: books.libraryId,
      })
      .from(books)
      .innerJoin(bookMetadata, eq(bookMetadata.bookId, books.id))
      .where(and(...filters))
      .orderBy(bookMetadata.title)
      .limit(20);
  }

  async userExists(userId: number): Promise<boolean> {
    const [row] = await this.db.select({ id: users.id }).from(users).where(eq(users.id, userId)).limit(1);
    return row !== undefined;
  }
}
