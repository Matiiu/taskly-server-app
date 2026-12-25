import { Field, InputType } from '@nestjs/graphql';
import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

import { TrimToNull } from '@/common/transforms/string.transforms';

const SEARCH_MAX_LENGTH = 100;

/** Filters shared by every admin lookup. Without `active`, inactive records are included. */
@InputType({ isAbstract: true })
export abstract class AdminFiltersInput {
  @Field(() => String, { nullable: true, description: 'The id, or words in any order' })
  @IsOptional()
  @TrimToNull()
  @IsString()
  @MaxLength(SEARCH_MAX_LENGTH)
  search?: string | null;

  @Field(() => Boolean, { nullable: true, description: 'Omit it to get active and inactive' })
  @IsOptional()
  @IsBoolean()
  active?: boolean | null;
}
