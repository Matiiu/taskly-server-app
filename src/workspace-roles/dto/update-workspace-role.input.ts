import { InputType, PartialType } from '@nestjs/graphql';

import { CreateWorkspaceRoleInput } from '@/workspace-roles/dto/create-workspace-role.input';

// Fields can be left out, but an explicit null for a required one is still rejected
@InputType()
export class UpdateWorkspaceRoleInput extends PartialType(CreateWorkspaceRoleInput, {
  skipNullProperties: false,
}) {}
