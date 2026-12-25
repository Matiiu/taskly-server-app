import { Field, InputType, ID } from '@nestjs/graphql';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, ValidateIf } from 'class-validator';

import type { Category } from 'generated/prisma/client';

@InputType()
export class UpdateTaskCategoryInput {
  /** An existing category of the task's workspace. Takes precedence over `name`. */
  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsString()
  @Transform(({ value }: { value?: string }) => value?.trim())
  id?: Category['id'];

  /** Used when there is no `id`. Reuses the category with this name, or creates it. */
  @Field(() => String, { nullable: true })
  @ValidateIf(({ id }: UpdateTaskCategoryInput) => !id)
  @IsNotEmpty()
  @IsString()
  @Transform(({ value }: { value?: string }) => value?.trim())
  name?: Category['name'];
}
