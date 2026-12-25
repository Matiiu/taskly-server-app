import { Prisma } from 'generated/prisma/client';

/**
 * SQL condition: `text` contains every word of `search`, ignoring case and accents.
 * Raw SQL because Prisma can't ignore accents. `strpos` has no wildcards, unlike LIKE.
 */
export function containsEveryWord(text: Prisma.Sql, search: string): Prisma.Sql {
  const matches = search
    .split(/\s+/)
    .filter(Boolean)
    // A lone accent becomes '', which is found in every text: NULLIF makes it match nothing
    .map(
      (word) =>
        Prisma.sql`strpos(lower(unaccent(${text})), NULLIF(lower(unaccent(${word})), '')) > 0`,
    );

  return Prisma.join(matches, ' AND ');
}
