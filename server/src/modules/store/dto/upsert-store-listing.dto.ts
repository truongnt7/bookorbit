import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

import { STORE_LISTING_ACCESS, STORE_LISTING_AUDIENCES, STORE_LISTING_KINDS, STORE_LISTING_STATUSES } from '@bookorbit/types';

export class CreateStoreListingDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  bookId!: number;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  summary?: string;

  @IsIn(STORE_LISTING_KINDS)
  kind!: (typeof STORE_LISTING_KINDS)[number];

  @IsIn(STORE_LISTING_AUDIENCES)
  audience!: (typeof STORE_LISTING_AUDIENCES)[number];

  @IsIn(STORE_LISTING_ACCESS)
  access!: (typeof STORE_LISTING_ACCESS)[number];

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100_000_000)
  priceVnd!: number;

  @IsOptional()
  @IsIn(STORE_LISTING_STATUSES)
  status?: (typeof STORE_LISTING_STATUSES)[number];
}

export class UpdateStoreListingDto {
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  summary?: string | null;

  @IsOptional()
  @IsIn(STORE_LISTING_KINDS)
  kind?: (typeof STORE_LISTING_KINDS)[number];

  @IsOptional()
  @IsIn(STORE_LISTING_AUDIENCES)
  audience?: (typeof STORE_LISTING_AUDIENCES)[number];

  @IsOptional()
  @IsIn(STORE_LISTING_ACCESS)
  access?: (typeof STORE_LISTING_ACCESS)[number];

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100_000_000)
  priceVnd?: number;

  @IsOptional()
  @IsIn(STORE_LISTING_STATUSES)
  status?: (typeof STORE_LISTING_STATUSES)[number];
}

export class GrantStoreAccessDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  userId!: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  listingId!: number;
}

export class StoreOrderDecisionDto {
  @IsIn(['paid', 'cancelled'])
  status!: 'paid' | 'cancelled';
}
