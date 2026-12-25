import { buildSafeUser } from '@/common/testing/users/factories/users.factory';
import { toUserSnapshot } from '@/users/utils/user-snapshot.util';

describe('toUserSnapshot', () => {
  it('keeps only the data the user can change', () => {
    const user = buildSafeUser();

    // Exact match: ids, `source`, the role or the password must never get in
    expect(toUserSnapshot(user)).toEqual({
      name: user.name,
      firstSurname: user.firstSurname,
      secondSurname: user.secondSurname,
      documentType: user.documentType,
      documentNumber: user.documentNumber,
      code: user.code,
      email: user.email,
      phoneNumber: user.phoneNumber,
      phoneCountryCode: user.phoneCountryCode,
    });
  });
});
