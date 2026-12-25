import { Field, InputType } from '@nestjs/graphql';
import {
  ArrayUnique,
  IsArray,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

import { Trim, TrimToNull } from '@/common/transforms/string.transforms';
import { WorkspacePermission } from 'generated/prisma/enums';
import type { WorkspaceRole } from 'generated/prisma/client';
import {
  WORKSPACE_ROLE_DESCRIPTION_MAX_LENGTH,
  WORKSPACE_ROLE_NAME_MAX_LENGTH,
} from '@/workspace-roles/constants/workspace-role.constants';

@InputType()
export class CreateWorkspaceRoleInput {
  @Field(() => String)
  @IsNotEmpty()
  @IsString()
  @MaxLength(WORKSPACE_ROLE_NAME_MAX_LENGTH)
  @Trim()
  name: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(WORKSPACE_ROLE_DESCRIPTION_MAX_LENGTH)
  @TrimToNull()
  description?: string | null;

  /** May be empty: members can always view the workspace. */
  @Field(() => [WorkspacePermission])
  @IsArray()
  @ArrayUnique()
  @IsEnum(WorkspacePermission, { each: true })
  permissions: WorkspaceRole['permissions'];
}
