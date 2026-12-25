import { Field, ID, InputType } from '@nestjs/graphql';
import { IsDate, IsEnum, IsOptional, IsString } from 'class-validator';

import type { AuditLog } from 'generated/prisma/client';
import { AuditAction, AuditEntity } from 'generated/prisma/enums';

@InputType()
export class HistoryFiltersInput {
  @Field(() => ID, { nullable: true, description: 'Who did it' })
  @IsOptional()
  @IsString()
  userId?: string | null;

  @Field(() => [AuditAction], { nullable: true })
  @IsOptional()
  @IsEnum(AuditAction, { each: true })
  actions?: AuditLog['action'][] | null;

  @Field(() => [AuditEntity], { nullable: true })
  @IsOptional()
  @IsEnum(AuditEntity, { each: true })
  entities?: AuditLog['entity'][] | null;

  @Field(() => ID, { nullable: true, description: 'One record, e.g. a task, even if deleted' })
  @IsOptional()
  @IsString()
  entityId?: string | null;

  @Field(() => Date, { nullable: true, description: 'First day, e.g. 2026-12-25 (UTC)' })
  @IsOptional()
  @IsDate()
  from?: Date | null;

  @Field(() => Date, {
    nullable: true,
    description:
      'Last day, included whole. For days in another time zone, send its midnight in both dates, e.g. 2026-12-25T00:00:00-05:00',
  })
  @IsOptional()
  @IsDate()
  to?: Date | null;
}
