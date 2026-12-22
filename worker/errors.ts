import type { ContentfulStatusCode } from 'hono/utils/http-status';

/** An expected failure. `message` is shown to the user, in Albanian. */
export class ApiFailure extends Error {
  constructor(
    readonly status: ContentfulStatusCode,
    readonly code: string,
    message: string,
    readonly fields?: Record<string, string>,
  ) {
    super(message);
  }
}

export const notFound = () => new ApiFailure(404, 'not_found', 'Nuk u gjet.');
export const invalid = (fields: Record<string, string>) =>
  new ApiFailure(422, 'invalid', 'Kontrolloni fushat e shënuara.', fields);
export const conflict = () =>
  new ApiFailure(409, 'conflict', 'Dikush tjetër e ka ndryshuar ndërkohë. Rifreskoni faqen para se ta ruani përsëri.');

/** Turns constraint errors into messages; anything else stays an unexpected error. */
export function fromDatabase(error: unknown): unknown {
  const message = error instanceof Error ? error.message : '';
  if (message.includes('malformed JSON')) return conflict();
  if (message.includes('UNIQUE constraint failed') && message.includes('slug')) {
    return invalid({ slug: 'Kjo adresë përdoret tashmë, ndoshta nga një artikull në kosh.' });
  }
  if (message.includes('UNIQUE constraint failed: users.email')) {
    return invalid({ email: 'Ky email përdoret nga një përdorues tjetër.' });
  }
  if (message.includes('FOREIGN KEY constraint failed')) {
    return new ApiFailure(409, 'in_use', 'Ky element përdoret diku ose nuk ekziston më.');
  }
  return error;
}
