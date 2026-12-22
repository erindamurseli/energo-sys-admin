import { z } from 'zod';
import { required } from './schemas.ts';

export const ROLES = ['admin', 'editor'] as const;
export type Role = (typeof ROLES)[number];

export const PASSWORD_MIN = 12;
const password = z
  .string()
  .min(PASSWORD_MIN, `Fjalëkalimi duhet të ketë të paktën ${PASSWORD_MIN} shenja.`)
  .max(128, 'Fjalëkalimi mund të ketë deri në 128 shenja.');
const email = z.string().trim().toLowerCase().max(120).pipe(z.email('Email-i nuk është i vlefshëm.'));

export const loginSchema = z.strictObject({
  email: z.string().trim().toLowerCase().min(1, 'Shkruani email-in.').max(120),
  password: z.string().min(1, 'Shkruani fjalëkalimin.').max(128),
});
export const ownPasswordSchema = z.strictObject({
  current: z.string().min(1, 'Shkruani fjalëkalimin e tanishëm.').max(128),
  password,
});

export const userCreateSchema = z.strictObject({ name: required(80), email, role: z.enum(ROLES), password });
/** `password` is sent only to replace the person's current one. */
export const userUpdateSchema = z.strictObject({
  name: required(80),
  email,
  role: z.enum(ROLES),
  isActive: z.boolean(),
  password: password.optional(),
});
