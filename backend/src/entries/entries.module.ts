import { Module } from '@nestjs/common';
import { ProductsModule } from '../products/products.module';
import { EntriesService } from './application/entries.service';
import { EntryRepository } from './application/ports/entry.repository';
import { PrismaEntryRepository } from './infrastructure/prisma-entry.repository';
import { EntriesController } from './user-interface/http/entries.controller';

@Module({
  imports: [ProductsModule],
  controllers: [EntriesController],
  providers: [
    EntriesService,
    { provide: EntryRepository, useClass: PrismaEntryRepository },
  ],
  exports: [EntryRepository],
})
export class EntriesModule {}
