import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Permission } from '@bookorbit/types';

import { StoreService } from './store.service';

describe('StoreService', () => {
  const storeRepo = {
    findListingById: vi.fn(),
    findListingByBookId: vi.fn(),
    findBookLibraryId: vi.fn(),
    insertListing: vi.fn(),
    getListingView: vi.fn(),
    hasEntitlement: vi.fn(),
    insertEntitlement: vi.fn(),
    findPendingOrder: vi.fn(),
    insertOrder: vi.fn(),
  };
  const libraryScope = {
    canSee: vi.fn(),
    visibleIdsOrAll: vi.fn(),
  };
  const reader = { id: 4, isSuperuser: false, permissions: [] } as never;
  const operator = { id: 1, isSuperuser: false, permissions: [Permission.ManageStore] } as never;
  let service: StoreService;

  beforeEach(() => {
    vi.resetAllMocks();
    service = new StoreService(storeRepo as never, libraryScope as never);
  });

  it('rejects store management for a reader', async () => {
    await expect(service.createListing(reader, { bookId: 9, kind: 'ebook', audience: 'both', access: 'free', priceVnd: 0 })).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('claims a free published listing', async () => {
    storeRepo.findListingById.mockResolvedValue({ id: 3, access: 'free', status: 'published', priceVnd: 0 });
    storeRepo.getListingView.mockResolvedValue({
      id: 3,
      bookId: 9,
      title: 'Toan 6',
      summary: null,
      kind: 'material',
      audience: 'school',
      access: 'free',
      priceVnd: 0,
      status: 'published',
      publishedAt: new Date('2026-12-20T00:00:00Z'),
      entitled: true,
      pendingOrderId: null,
    });

    await expect(service.claimFree(reader, 3)).resolves.toMatchObject({ id: 3, entitled: true });
    expect(storeRepo.insertEntitlement).toHaveBeenCalledWith(4, 3, 'free');
  });

  it('does not claim a paid listing', async () => {
    storeRepo.findListingById.mockResolvedValue({ id: 3, access: 'paid', status: 'published', priceVnd: 25000 });
    await expect(service.claimFree(reader, 3)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('creates a pending order for a paid listing', async () => {
    storeRepo.findListingById.mockResolvedValue({ id: 8, access: 'paid', status: 'published', priceVnd: 45000 });
    storeRepo.hasEntitlement.mockResolvedValue(false);
    storeRepo.findPendingOrder.mockResolvedValue(null);
    storeRepo.insertOrder.mockResolvedValue({
      id: 12,
      listingId: 8,
      userId: 4,
      amountVnd: 45000,
      status: 'pending',
      createdAt: new Date('2026-12-20T01:00:00Z'),
    });
    storeRepo.getListingView.mockResolvedValue({ title: 'Sach giao khoa' });

    await expect(service.createOrder(reader, 8)).resolves.toMatchObject({ id: 12, status: 'pending', amountVnd: 45000 });
  });

  it('refuses a second entitlement for a paid listing', async () => {
    storeRepo.findListingById.mockResolvedValue({ id: 8, access: 'paid', status: 'published', priceVnd: 45000 });
    storeRepo.hasEntitlement.mockResolvedValue(true);
    await expect(service.createOrder(reader, 8)).rejects.toBeInstanceOf(ConflictException);
  });

  it('hides a draft listing from a reader', async () => {
    storeRepo.getListingView.mockResolvedValue(null);
    await expect(service.getListing(reader, 3)).rejects.toBeInstanceOf(NotFoundException);
    expect(storeRepo.getListingView).toHaveBeenCalledWith(3, 4, true);
  });

  it('creates a listing only for a book the operator can see', async () => {
    storeRepo.findBookLibraryId.mockResolvedValue(2);
    libraryScope.canSee.mockResolvedValue(false);
    await expect(
      service.createListing(operator, { bookId: 9, kind: 'ebook', audience: 'public', access: 'paid', priceVnd: 1000 }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
