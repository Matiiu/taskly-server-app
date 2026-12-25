import { Injectable } from '@nestjs/common';
import { PrismaService } from '@/prisma/prisma.service';
import type { Db } from '@/prisma/prisma.types';
import { User, Prisma } from 'generated/prisma/client';
import type { SafeUser } from '@/users/types/users.type';
import type { PublicUserType } from '@/users/entities/public-user.type';
import { OMIT_PASSWORD } from '@/users/constants/users.constants';
import { SortOrder } from '@/common/enums/pagination.enum';

export type CreateUserData = Pick<
  Prisma.UserCreateInput,
  | 'name'
  | 'firstSurname'
  | 'secondSurname'
  | 'documentType'
  | 'documentNumber'
  | 'email'
  | 'password'
  | 'source'
  | 'phoneNumber'
  | 'phoneCountryCode'
  | 'code'
>;

/** Profile fields a user can change. All optional: only the given ones are updated. */
export type UpdateUserData = Pick<
  Prisma.UserUpdateInput,
  | 'name'
  | 'firstSurname'
  | 'secondSurname'
  | 'documentType'
  | 'documentNumber'
  | 'email'
  | 'phoneNumber'
  | 'phoneCountryCode'
>;

type FindPageData = {
  page: number;
  limit: number;
  sortOrder: SortOrder;
};

/**
 * Reads return active users only (inactive ones belong to the future admin module).
 * Never returns the password hash: credential reads and writes live in LoginRepository.
 */
@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(data: CreateUserData, db: Db = this.prisma): Promise<SafeUser> {
    return db.user.create({
      data: {
        name: data.name,
        firstSurname: data.firstSurname,
        secondSurname: data.secondSurname,
        documentType: data.documentType,
        documentNumber: data.documentNumber,
        email: data.email,
        password: data.password,
        source: data.source,
        phoneNumber: data.phoneNumber,
        phoneCountryCode: data.phoneCountryCode,
        code: data.code,
      },
      omit: OMIT_PASSWORD,
    });
  }

  /**
   * Not `db`-aware: the batch `$transaction([...])` form is not available on a transaction client.
   */
  async findPage({
    page,
    limit,
    sortOrder,
  }: FindPageData): Promise<{ users: SafeUser[]; total: number }> {
    const where: Prisma.UserWhereInput = { active: true };

    const [users, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        skip: (page - 1) * limit,
        take: limit,
        where,
        orderBy: [{ name: sortOrder }, { firstSurname: sortOrder }, { secondSurname: sortOrder }],
        omit: OMIT_PASSWORD,
      }),
      this.prisma.user.count({ where }),
    ]);

    return { users, total };
  }

  /**
   * Public profiles whose name, surnames or code contain every word of `search`, so "ana lopez"
   * finds a name plus a surname. Never matches private data such as the email.
   * Raw SQL because Prisma can't ignore accents. `strpos` has no wildcards, unlike LIKE.
   */
  search(search: string, limit: number, db: Db = this.prisma): Promise<PublicUserType[]> {
    const profile = Prisma.sql`concat_ws(' ', "name", "firstSurname", "secondSurname", "code")`;
    const matches = search
      .split(/\s+/)
      .filter(Boolean)
      // A lone accent becomes '', which is found in every text: NULLIF makes it match nothing
      .map(
        (word) =>
          Prisma.sql`strpos(lower(unaccent(${profile})), NULLIF(lower(unaccent(${word})), '')) > 0`,
      );

    return db.$queryRaw<PublicUserType[]>`
      SELECT "id", "code", "name", "firstSurname", "secondSurname"
      FROM "User"
      WHERE "active" AND ${Prisma.join(matches, ' AND ')}
      ORDER BY "name", "firstSurname", "id"
      LIMIT ${limit}
    `;
  }

  findById(id: User['id'], db: Db = this.prisma): Promise<SafeUser | null> {
    return db.user.findUnique({ where: { id, active: true }, omit: OMIT_PASSWORD });
  }

  findByCode(code: User['code'], db: Db = this.prisma): Promise<SafeUser | null> {
    return db.user.findUnique({ where: { code, active: true }, omit: OMIT_PASSWORD });
  }

  /** True when the document belongs to a user other than `excludeId` (unique per type). */
  async isExistingDocument(
    documentType: User['documentType'],
    documentNumber: User['documentNumber'],
    excludeId?: User['id'],
    db: Db = this.prisma,
  ): Promise<boolean> {
    const owner = await db.user.findUnique({
      where: { documentType_documentNumber: { documentType, documentNumber } },
      select: { id: true },
    });
    return !!owner && owner.id !== excludeId;
  }

  async existsByCode(code: string, db: Db = this.prisma): Promise<boolean> {
    const user = await db.user.findUnique({
      where: { code },
      select: { id: true },
    });
    return user !== null;
  }

  updateCode(id: User['id'], code: User['code'], db: Db = this.prisma): Promise<SafeUser> {
    return db.user.update({ where: { id }, data: { code }, omit: OMIT_PASSWORD });
  }

  /** Soft delete: the account is kept but marked inactive until `recoveryDate`. */
  deactivate(
    id: User['id'],
    recoveryDate: NonNullable<User['recoveryDate']>,
    db: Db = this.prisma,
  ): Promise<SafeUser> {
    return db.user.update({
      where: { id },
      data: { active: false, recoveryDate },
      omit: OMIT_PASSWORD,
    });
  }

  /** An active account has no recovery deadline. */
  activate(id: User['id'], db: Db = this.prisma): Promise<SafeUser> {
    return db.user.update({
      where: { id },
      data: { active: true, recoveryDate: null },
      omit: OMIT_PASSWORD,
    });
  }

  /** Deletes the account for good: frees its email and document for a new account. */
  release(id: User['id'], db: Db = this.prisma): Promise<SafeUser> {
    return db.user.update({
      where: { id },
      data: { releasedAt: new Date() },
      omit: OMIT_PASSWORD,
    });
  }

  update(id: User['id'], data: UpdateUserData, db: Db = this.prisma): Promise<SafeUser> {
    return db.user.update({
      where: { id },
      data: {
        name: data.name,
        firstSurname: data.firstSurname,
        secondSurname: data.secondSurname,
        documentType: data.documentType,
        documentNumber: data.documentNumber,
        email: data.email,
        phoneNumber: data.phoneNumber,
        phoneCountryCode: data.phoneCountryCode,
      },
      omit: OMIT_PASSWORD,
    });
  }
}
