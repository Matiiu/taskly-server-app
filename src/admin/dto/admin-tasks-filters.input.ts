import { Field, ID, InputType } from '@nestjs/graphql';
import { IsOptional, IsString } from 'class-validator';

import { AdminFiltersInput } from '@/admin/dto/admin-filters.input';

@InputType()
export class AdminTasksFiltersInput extends AdminFiltersInput {
  @Field(() => ID, { nullable: true, description: 'Tasks of the workspace' })
  @IsOptional()
  @IsString()
  workspaceId?: string | null;

  @Field(() => ID, { nullable: true, description: 'Tasks the user created or is assigned to' })
  @IsOptional()
  @IsString()
  userId?: string | null;
}
