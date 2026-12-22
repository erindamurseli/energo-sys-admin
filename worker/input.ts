import type { z } from 'zod';
import { fieldErrors } from '../shared/schemas.ts';
import type { AppContext } from './env.ts';
import { ApiFailure, invalid, notFound } from './errors.ts';

function parse<T extends z.ZodType>(schema: T, value: unknown): z.output<T> {
  const result = schema.safeParse(value);
  if (!result.success) throw invalid(fieldErrors(result.error));
  return result.data;
}

export async function readJson<T extends z.ZodType>(c: AppContext, schema: T): Promise<z.output<T>> {
  if (!c.req.header('content-type')?.startsWith('application/json')) {
    throw new ApiFailure(415, 'unsupported', 'Kërkesa duhet të jetë JSON.');
  }
  const body = await c.req.json().catch(() => {
    throw new ApiFailure(400, 'bad_json', 'Kërkesa nuk u lexua dot.');
  });
  return parse(schema, body);
}

export const readQuery = <T extends z.ZodType>(c: AppContext, schema: T) => parse(schema, c.req.query());

export function readId(c: AppContext): number {
  const id = Number(c.req.param('id'));
  if (!Number.isSafeInteger(id) || id < 1) throw notFound();
  return id;
}
