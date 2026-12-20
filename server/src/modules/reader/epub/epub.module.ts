import { Module } from '@nestjs/common';

import { BookModule } from '../../book/book.module';
import { LibraryModule } from '../../library/library.module';
import { StoreModule } from '../../store/store.module';
import { EpubController } from './epub.controller';
import { EpubService } from './epub.service';

@Module({
  imports: [BookModule, LibraryModule, StoreModule],
  controllers: [EpubController],
  providers: [EpubService],
  exports: [EpubService],
})
export class EpubModule {}
