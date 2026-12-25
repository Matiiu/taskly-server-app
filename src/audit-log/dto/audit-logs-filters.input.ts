import { Field, ID, InputType } from '@nestjs/graphql';
import { IsOptional, IsString } from 'class-validator';

import { HistoryFiltersInput } from '@/audit-log/dto/history-filters.input';

@InputType()
export class AuditLogsFiltersInput extends HistoryFiltersInput {
  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsString()
  workspaceId?: string | null;
}
