import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

import { STORE_LISTING_ACCESS, STORE_LISTING_AUDIENCES, STORE_LISTING_KINDS } from '@bookorbit/types';

export class StoreListQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  q?: string;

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
  @Min(1)
  page = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(48)
  size = 24;
}

export class StoreBookSearchQueryDto {
  @IsString()
  @MaxLength(200)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  q = '';
}
