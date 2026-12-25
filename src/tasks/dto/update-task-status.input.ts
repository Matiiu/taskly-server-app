import { Field, InputType, ID } from '@nestjs/graphql';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, ValidateIf } from 'class-validator';
import type { Status } from 'generated/prisma/client';

@InputType()
export class UpdateTaskStatusInput {
  /** An existing status of the task's workspace. Takes precedence over `name`. */
  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsString()
  @Transform(({ value }: { value?: string }) => value?.trim())
  id?: Status['id'];

  /** Used when there is no `id`. Reuses the status with this name, or creates it. */
  @Field(() => String, { nullable: true })
  @ValidateIf(({ id }: UpdateTaskStatusInput) => !id)
  @IsNotEmpty()
  @IsString()
  @Transform(({ value }: { value?: string }) => value?.trim())
  name?: Status['name'];
}
