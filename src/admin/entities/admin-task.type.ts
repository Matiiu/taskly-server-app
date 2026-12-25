import { Field, ID, ObjectType } from '@nestjs/graphql';

import { TaskCategoryType } from '@/tasks/entities/task-category.type';
import { TaskStatusType } from '@/tasks/entities/task-status.type';
import { PublicUserType } from '@/users/entities/public-user.type';
import type { Task, Workspace } from 'generated/prisma/client';

/** The workspace of a task. When it is inactive, users can't see the task even if it is active. */
@ObjectType()
export class AdminTaskWorkspaceType implements Partial<Workspace> {
  @Field(() => ID)
  id: string;

  @Field(() => String)
  name: string;

  @Field(() => Boolean)
  active: boolean;
}

@ObjectType()
export class AdminTaskType implements Partial<Task> {
  @Field(() => ID)
  id: string;

  @Field(() => String)
  title: string;

  @Field(() => String)
  code: string;

  @Field(() => String, { nullable: true })
  description: string | null;

  @Field(() => Date, { nullable: true })
  dueDate: Date | null;

  @Field(() => Boolean)
  active: boolean;

  @Field(() => Date)
  createdAt: Date;

  @Field(() => Date)
  updatedAt: Date;

  @Field(() => TaskStatusType, { nullable: true })
  status: TaskStatusType | null;

  @Field(() => TaskCategoryType, { nullable: true })
  category: TaskCategoryType | null;

  @Field(() => AdminTaskWorkspaceType)
  workspace: AdminTaskWorkspaceType;

  @Field(() => PublicUserType)
  createdBy: PublicUserType;

  @Field(() => [PublicUserType])
  assignees: PublicUserType[];
}
