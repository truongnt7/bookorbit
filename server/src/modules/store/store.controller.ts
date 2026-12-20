import { Body, Controller, Get, Header, NotFoundException, Param, ParseIntPipe, Patch, Post, Query, Res, StreamableFile } from '@nestjs/common';
import { createReadStream } from 'fs';
import type { FastifyReply } from 'fastify';

import { Permission } from '@bookorbit/types';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import type { RequestUser } from '../../common/types/request-user';
import { BookCoverStore } from '../book-cover-store/book-cover-store.service';
import { StoreBookSearchQueryDto, StoreListQueryDto } from './dto/store-query.dto';
import { CreateStoreListingDto, GrantStoreAccessDto, StoreOrderDecisionDto, UpdateStoreListingDto } from './dto/upsert-store-listing.dto';
import { StoreService } from './store.service';

@Controller('store')
export class StoreController {
  constructor(
    private readonly storeService: StoreService,
    private readonly coverStore: BookCoverStore,
  ) {}

  @Get('listings')
  list(@CurrentUser() user: RequestUser, @Query() query: StoreListQueryDto) {
    return this.storeService.listPublished(user, query);
  }

  @Get('mine')
  mine(@CurrentUser() user: RequestUser) {
    return this.storeService.listMine(user);
  }

  @Get('manage/listings')
  @RequirePermission(Permission.ManageStore)
  manageList(@CurrentUser() user: RequestUser, @Query() query: StoreListQueryDto) {
    return this.storeService.listManaged(user, query);
  }

  @Get('manage/books')
  @RequirePermission(Permission.ManageStore)
  searchBooks(@CurrentUser() user: RequestUser, @Query() query: StoreBookSearchQueryDto) {
    return this.storeService.searchBooks(user, query.q);
  }

  @Get('manage/orders')
  @RequirePermission(Permission.ManageStore)
  pendingOrders(@CurrentUser() user: RequestUser) {
    return this.storeService.listPendingOrders(user);
  }

  @Post('manage/listings')
  @RequirePermission(Permission.ManageStore)
  create(@CurrentUser() user: RequestUser, @Body() dto: CreateStoreListingDto) {
    return this.storeService.createListing(user, dto);
  }

  @Patch('manage/listings/:id')
  @RequirePermission(Permission.ManageStore)
  update(@CurrentUser() user: RequestUser, @Param('id', ParseIntPipe) id: number, @Body() dto: UpdateStoreListingDto) {
    return this.storeService.updateListing(user, id, dto);
  }

  @Post('manage/orders/:id')
  @RequirePermission(Permission.ManageStore)
  decideOrder(@CurrentUser() user: RequestUser, @Param('id', ParseIntPipe) id: number, @Body() dto: StoreOrderDecisionDto) {
    return this.storeService.decideOrder(user, id, dto.status);
  }

  @Post('manage/grants')
  @RequirePermission(Permission.ManageStore)
  grant(@CurrentUser() user: RequestUser, @Body() dto: GrantStoreAccessDto) {
    return this.storeService.grantAccess(user, dto);
  }

  @Get('listings/:id')
  get(@CurrentUser() user: RequestUser, @Param('id', ParseIntPipe) id: number) {
    return this.storeService.getListing(user, id);
  }

  @Get('listings/:id/cover')
  @Header('Cache-Control', 'private, max-age=86400')
  async cover(@Param('id', ParseIntPipe) id: number, @Res({ passthrough: true }) reply: FastifyReply) {
    const bookId = await this.storeService.getPublishedBookId(id);
    const coverPath = await this.coverStore.resolve(bookId, { variant: 'cover' });
    if (!coverPath) throw new NotFoundException('No cover for this listing');
    reply.type('image/jpeg');
    return new StreamableFile(createReadStream(coverPath));
  }

  @Post('listings/:id/claim')
  claim(@CurrentUser() user: RequestUser, @Param('id', ParseIntPipe) id: number) {
    return this.storeService.claimFree(user, id);
  }

  @Post('listings/:id/orders')
  order(@CurrentUser() user: RequestUser, @Param('id', ParseIntPipe) id: number) {
    return this.storeService.createOrder(user, id);
  }
}
