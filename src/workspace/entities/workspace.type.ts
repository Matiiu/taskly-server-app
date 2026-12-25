import { Field, ID, ObjectType } from '@nestjs/graphql';

import type { Workspace } from 'generated/prisma/client';
import { WorkspaceRelation } from '@/workspace/enums/workspace-relation.enums';

@ObjectType()
export class WorkspaceType implements Partial<Workspace> {
  @Field(() => ID)
  id: string;

  @Field(() => String)
  name: string;

  @Field(() => String)
  code: string;

  @Field(() => String)
  taskPrefix: string;

  @Field(() => String, { nullable: true })
  description: string | null;

  @Field(() => Boolean)
  isDefault: boolean;

  /** How the current user relates to the workspace: CREATED (owner), ASSIGNED (member), or both. */
  @Field(() => [WorkspaceRelation])
  relations: WorkspaceRelation[];
}
