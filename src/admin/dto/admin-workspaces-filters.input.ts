import { Field, ID, InputType } from '@nestjs/graphql';
import { IsOptional, IsString } from 'class-validator';

import { AdminFiltersInput } from '@/admin/dto/admin-filters.input';

@InputType()
export class AdminWorkspacesFiltersInput extends AdminFiltersInput {
  @Field(() => ID, { nullable: true, description: 'Workspaces the user owns or is a member of' })
  @IsOptional()
  @IsString()
  userId?: string | null;

  @Field(() => ID, { nullable: true, description: 'The workspace of the task' })
  @IsOptional()
  @IsString()
  taskId?: string | null;
}
