import type { PublicUserType } from '@/users/entities/public-user.type';

/** Keeps only what other users may see, whatever else the given user carries. */
export function toPublicUserType({
  id,
  code,
  name,
  firstSurname,
  secondSurname,
}: PublicUserType): PublicUserType {
  return { id, code, name, firstSurname, secondSurname };
}
