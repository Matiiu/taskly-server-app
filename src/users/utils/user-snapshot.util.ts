import type { UserSnapshot } from '@/common/types/audit-payload.types';
import type { SafeUser } from '@/users/types/users.type';

export function toUserSnapshot(user: SafeUser): UserSnapshot {
  return {
    name: user.name,
    firstSurname: user.firstSurname,
    secondSurname: user.secondSurname,
    documentType: user.documentType,
    documentNumber: user.documentNumber,
    code: user.code,
    email: user.email,
    phoneNumber: user.phoneNumber,
    phoneCountryCode: user.phoneCountryCode,
  };
}
