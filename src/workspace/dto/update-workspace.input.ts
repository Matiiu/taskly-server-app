import { InputType, PartialType } from '@nestjs/graphql';

import { CreateWorkspaceInput } from '@/workspace/dto/create-workspace.input';

// Fields can be left out, but an explicit null for a required one is still rejected
@InputType()
export class UpdateWorkspaceInput extends PartialType(CreateWorkspaceInput, {
  skipNullProperties: false,
}) {}
