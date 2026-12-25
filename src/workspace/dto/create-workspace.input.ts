import { Field, InputType } from '@nestjs/graphql';
import { IsNotEmpty, IsOptional, IsString, Matches } from 'class-validator';

import { Trim, TrimToNull, TrimUpperCase } from '@/common/transforms/string.transforms';
import {
  TASK_PREFIX_MESSAGE,
  TASK_PREFIX_PATTERN,
} from '@/workspace/constants/workspace.constants';

@InputType()
export class CreateWorkspaceInput {
  @Field(() => String)
  @IsNotEmpty()
  @IsString()
  @Trim()
  name: string;

  /** Starts the code of every task in the workspace, e.g. `HOME` in `HOME-12`. */
  @Field(() => String)
  @Matches(TASK_PREFIX_PATTERN, { message: TASK_PREFIX_MESSAGE })
  @TrimUpperCase()
  taskPrefix: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @TrimToNull()
  description?: string | null;
}
