import { Module } from '@nestjs/common';

import { BookCoverStoreModule } from '../book-cover-store/book-cover-store.module';
import { StoreAccessService } from './store-access.service';
import { StoreController } from './store.controller';
import { StoreRepository } from './store.repository';
import { StoreService } from './store.service';

@Module({
  imports: [BookCoverStoreModule],
  controllers: [StoreController],
  providers: [StoreService, StoreRepository, StoreAccessService],
  exports: [StoreAccessService],
})
export class StoreModule {}
