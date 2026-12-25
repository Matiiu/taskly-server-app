import { Field, ID, InputType } from '@nestjs/graphql';
import { IsOptional, IsString } from 'class-validator';

import { AdminFiltersInput } from '@/admin/dto/admin-filters.input';

@InputType()
export class AdminUsersFiltersInput extends AdminFiltersInput {
  @Field(() => ID, { nullable: true, description: 'Its owner and members' })
  @IsOptional()
  @IsString()
  workspaceId?: string | null;

  @Field(() => ID, { nullable: true, description: 'Its creator and assignees' })
  @IsOptional()
  @IsString()
  taskId?: string | null;
}
