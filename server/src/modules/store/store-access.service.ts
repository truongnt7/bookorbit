import { Inject, Injectable } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';

import { DB } from '../../db';
import * as schema from '../../db/schema';
import { storeEntitlements, storeListings } from '../../db/schema/store';

type Db = NodePgDatabase<typeof schema>;

@Injectable()
export class StoreAccessService {
  constructor(@Inject(DB) private readonly db: Db) {}

  async canReadBook(userId: number, bookId: number): Promise<boolean> {
    const [row] = await this.db
      .select({ id: storeEntitlements.id })
      .from(storeEntitlements)
      .innerJoin(storeListings, eq(storeListings.id, storeEntitlements.listingId))
      .where(and(eq(storeEntitlements.userId, userId), eq(storeListings.bookId, bookId), eq(storeListings.status, 'published')))
      .limit(1);
    return row !== undefined;
  }
}
