import { BadRequestException, ConflictException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';

import type { StoreListing, StoreListingPage, StoreOrder } from '@bookorbit/types';
import { Permission } from '@bookorbit/types';

import { LibraryScopeService } from '../../common/library-scope/library-scope.service';
import type { RequestUser } from '../../common/types/request-user';
import { sanitizeLogValue } from '../../common/utils/log-sanitize.utils';
import { CreateStoreListingDto, GrantStoreAccessDto, UpdateStoreListingDto } from './dto/upsert-store-listing.dto';
import { StoreListQueryDto } from './dto/store-query.dto';
import { StoreRepository, type StoreListingRow } from './store.repository';

@Injectable()
export class StoreService {
  private readonly logger = new Logger(StoreService.name);

  constructor(
    private readonly storeRepo: StoreRepository,
    private readonly libraryScope: LibraryScopeService,
  ) {}

  listPublished(user: RequestUser, query: StoreListQueryDto): Promise<StoreListingPage> {
    return this.list(user, query, true);
  }

  listManaged(user: RequestUser, query: StoreListQueryDto): Promise<StoreListingPage> {
    this.assertCanManage(user);
    return this.list(user, query, false);
  }

  async getListing(user: RequestUser, id: number): Promise<StoreListing> {
    const canManage = this.canManage(user);
    const row = await this.storeRepo.getListingView(id, user.id, !canManage);
    if (!row) throw new NotFoundException('Listing not found');
    return this.toListing(row);
  }

  async getPublishedBookId(id: number): Promise<number> {
    const listing = await this.storeRepo.findListingById(id);
    if (!listing || listing.status !== 'published') throw new NotFoundException('Listing not found');
    return listing.bookId;
  }

  async createListing(user: RequestUser, dto: CreateStoreListingDto): Promise<StoreListing> {
    this.assertCanManage(user);
    const startedAt = Date.now();
    this.logger.log(`[store.publish] [start] bookId=${dto.bookId} userId=${user.id} access=${dto.access} - store listing create started`);
    try {
      await this.assertBookVisible(user, dto.bookId);
      this.assertPrice(dto.access, dto.priceVnd);
      if (await this.storeRepo.findListingByBookId(dto.bookId)) throw new ConflictException('This book is already listed');
      const status = dto.status ?? 'draft';
      const created = await this.storeRepo.insertListing({
        bookId: dto.bookId,
        summary: dto.summary?.trim() || null,
        kind: dto.kind,
        audience: dto.audience,
        access: dto.access,
        priceVnd: dto.access === 'free' ? 0 : dto.priceVnd,
        status,
        publishedAt: status === 'published' ? new Date() : null,
      });
      this.logger.log(
        `[store.publish] [end] listingId=${created.id} bookId=${dto.bookId} userId=${user.id} durationMs=${Date.now() - startedAt} status=${created.status} - store listing created`,
      );
      return this.getListing(user, created.id);
    } catch (error) {
      this.logger.warn(
        `[store.publish] [fail] bookId=${dto.bookId} userId=${user.id} durationMs=${Date.now() - startedAt} errorClass=${error instanceof Error ? error.name : 'Error'} error="${sanitizeLogValue(error instanceof Error ? error.message : 'unknown')}" - store listing create failed`,
      );
      throw error;
    }
  }

  async updateListing(user: RequestUser, id: number, dto: UpdateStoreListingDto): Promise<StoreListing> {
    this.assertCanManage(user);
    const existing = await this.storeRepo.findListingById(id);
    if (!existing) throw new NotFoundException('Listing not found');
    const access = dto.access ?? existing.access;
    const priceVnd = dto.priceVnd ?? existing.priceVnd;
    this.assertPrice(access, access === 'free' ? 0 : priceVnd);
    const status = dto.status ?? existing.status;
    await this.storeRepo.updateListing(id, {
      summary: dto.summary === undefined ? existing.summary : dto.summary?.trim() || null,
      kind: dto.kind ?? existing.kind,
      audience: dto.audience ?? existing.audience,
      access,
      priceVnd: access === 'free' ? 0 : priceVnd,
      status,
      publishedAt: status === 'published' ? (existing.publishedAt ?? new Date()) : null,
    });
    return this.getListing(user, id);
  }

  async claimFree(user: RequestUser, listingId: number): Promise<StoreListing> {
    const listing = await this.requirePublished(listingId);
    if (listing.access !== 'free') throw new BadRequestException('This listing is not free');
    await this.storeRepo.insertEntitlement(user.id, listingId, 'free');
    return this.getListing(user, listingId);
  }

  async createOrder(user: RequestUser, listingId: number): Promise<StoreOrder> {
    const listing = await this.requirePublished(listingId);
    if (listing.access !== 'paid') throw new BadRequestException('This listing does not require an order');
    if (await this.storeRepo.hasEntitlement(user.id, listingId)) throw new ConflictException('You already have this listing');
    const existing = await this.storeRepo.findPendingOrder(user.id, listingId);
    const order = existing ?? (await this.storeRepo.insertOrder(user.id, listingId, listing.priceVnd));
    const view = await this.storeRepo.getListingView(listingId, user.id, true);
    return {
      id: order.id,
      listingId: order.listingId,
      userId: order.userId,
      amountVnd: order.amountVnd,
      status: order.status,
      createdAt: order.createdAt.toISOString(),
      title: view?.title ?? 'Untitled',
    };
  }

  async decideOrder(user: RequestUser, orderId: number, status: 'paid' | 'cancelled'): Promise<StoreOrder> {
    this.assertCanManage(user);
    const order = await this.storeRepo.findOrder(orderId);
    if (!order) throw new NotFoundException('Order not found');
    if (order.status !== 'pending') throw new ConflictException('Order is no longer pending');
    const updated = await this.storeRepo.updateOrderStatus(orderId, status);
    if (!updated) throw new NotFoundException('Order not found');
    if (status === 'paid') await this.storeRepo.insertEntitlement(order.userId, order.listingId, 'purchase');
    const view = await this.storeRepo.getListingView(order.listingId, order.userId, false);
    return {
      id: updated.id,
      listingId: updated.listingId,
      userId: updated.userId,
      amountVnd: updated.amountVnd,
      status: updated.status,
      createdAt: updated.createdAt.toISOString(),
      title: view?.title ?? 'Untitled',
    };
  }

  async grantAccess(user: RequestUser, dto: GrantStoreAccessDto): Promise<StoreListing> {
    this.assertCanManage(user);
    const listing = await this.storeRepo.findListingById(dto.listingId);
    if (!listing) throw new NotFoundException('Listing not found');
    if (!(await this.storeRepo.userExists(dto.userId))) throw new NotFoundException('User not found');
    await this.storeRepo.insertEntitlement(dto.userId, dto.listingId, 'grant');
    return this.getListing(user, dto.listingId);
  }

  async listMine(user: RequestUser): Promise<StoreListing[]> {
    const rows = await this.storeRepo.listMine(user.id);
    return rows.map((row) => this.toListing(row));
  }

  async listPendingOrders(user: RequestUser): Promise<StoreOrder[]> {
    this.assertCanManage(user);
    const rows = await this.storeRepo.listPendingOrders();
    return rows.map((row) => ({
      id: row.id,
      listingId: row.listingId,
      userId: row.userId,
      amountVnd: row.amountVnd,
      status: row.status,
      createdAt: row.createdAt.toISOString(),
      title: row.title ?? 'Untitled',
    }));
  }

  async searchBooks(user: RequestUser, q: string) {
    this.assertCanManage(user);
    if (!q) return [];
    const libraryIds = await this.libraryScope.visibleIdsOrAll(user);
    const rows = await this.storeRepo.searchBooks(q, libraryIds);
    return rows.map((row) => ({ bookId: row.bookId, title: row.title ?? 'Untitled', libraryId: row.libraryId }));
  }

  private async list(user: RequestUser, query: StoreListQueryDto, publishedOnly: boolean): Promise<StoreListingPage> {
    const { rows, total } = await this.storeRepo.listListings({
      userId: user.id,
      publishedOnly,
      q: query.q,
      kind: query.kind,
      audience: query.audience,
      access: query.access,
      page: query.page,
      size: query.size,
    });
    return { items: rows.map((row) => this.toListing(row)), total, page: query.page, size: query.size };
  }

  private async requirePublished(listingId: number) {
    const listing = await this.storeRepo.findListingById(listingId);
    if (!listing || listing.status !== 'published') throw new NotFoundException('Listing not found');
    return listing;
  }

  private async assertBookVisible(user: RequestUser, bookId: number) {
    const libraryId = await this.storeRepo.findBookLibraryId(bookId);
    if (libraryId === null || !(await this.libraryScope.canSee(user, libraryId))) throw new NotFoundException('Book not found');
  }

  private assertPrice(access: 'free' | 'paid', priceVnd: number) {
    if (access === 'free' && priceVnd !== 0) throw new BadRequestException('Free listings must have a price of 0');
    if (access === 'paid' && priceVnd <= 0) throw new BadRequestException('Paid listings need a price above 0');
  }

  private canManage(user: RequestUser): boolean {
    return user.isSuperuser || user.permissions.includes(Permission.ManageStore);
  }

  private assertCanManage(user: RequestUser) {
    if (!this.canManage(user)) throw new ForbiddenException('Store management permission required');
  }

  private toListing(row: StoreListingRow): StoreListing {
    return {
      id: row.id,
      bookId: row.bookId,
      title: row.title ?? 'Untitled',
      summary: row.summary,
      kind: row.kind,
      audience: row.audience,
      access: row.access,
      priceVnd: row.priceVnd,
      status: row.status,
      publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
      entitled: Boolean(row.entitled),
      pendingOrderId: row.pendingOrderId,
    };
  }
}
