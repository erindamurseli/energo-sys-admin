import { z } from 'zod';
import { MAX_FILE_TEXT, UPLOAD_WIDTHS } from './photo-sizes.ts';

/** Validation shared by the panel (instant messages) and the API (the actual gate). */

const messages: Partial<Record<z.core.$ZodIssue['code'], string>> = {
  invalid_type: 'Vlerë e pavlefshme.',
  invalid_value: 'Zgjidhni një nga vlerat e lejuara.',
  too_big: 'Vlera është më e gjatë se sa lejohet.',
  too_small: 'Kjo fushë është e detyrueshme.',
  unrecognized_keys: 'Fushë e panjohur.',
};
z.config({ customError: (issue) => messages[issue.code as z.core.$ZodIssue['code']] ?? 'Vlerë e pavlefshme.' });

export const text = (max: number) => z.string().trim().max(max);
export const required = (max: number) => text(max).min(1);
/** Empty means "not confirmed" and is stored as NULL. */
const optional = (max: number) =>
  text(max)
    .nullable()
    .transform((value) => value || null);

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const slugSchema = required(80).regex(SLUG, 'Përdorni vetëm shkronja të vogla pa theks, numra dhe viza.');
export const mediaId = z.string().max(100).regex(SLUG, 'Zgjidhni një foto.');
export const photo = mediaId.nullable();
const id = z.number().int().positive();
const paragraphs = z.array(required(3000)).max(20);

export const STATUSES = ['draft', 'published'] as const;
export type Status = (typeof STATUSES)[number];

const seo = { seoTitle: optional(70), seoDescription: optional(170) };

/** Fields a draft may leave empty but a published item may not. */
function requireWhenPublished<T extends { status: Status }>(fields: (keyof T & string)[]) {
  return (value: T, context: z.RefinementCtx) => {
    if (value.status !== 'published') return;
    for (const field of fields) {
      const content = value[field];
      if (content === null || content === '' || (Array.isArray(content) && content.length === 0)) {
        context.addIssue({ code: 'custom', path: [field], message: 'Kjo fushë duhet plotësuar para publikimit.' });
      }
    }
  };
}

export const projectSchema = z
  .strictObject({
    slug: slugSchema,
    status: z.enum(STATUSES),
    title: required(120),
    categoryId: id.nullable(),
    serviceSlug: slugSchema.nullable(),
    summary: text(300),
    client: optional(120),
    location: optional(120),
    year: optional(20),
    coverId: photo,
    overview: paragraphs,
    challenge: z.strictObject({ text: paragraphs, photo }),
    solution: z.strictObject({ text: paragraphs, points: z.array(required(200)).max(20), photo }),
    steps: z.array(z.strictObject({ title: required(120), text: required(600) })).max(12),
    specs: z.array(z.strictObject({ label: required(120), value: optional(200) })).max(30),
    gallery: z.array(mediaId).max(30),
    ...seo,
  })
  .superRefine(requireWhenPublished(['categoryId', 'serviceSlug', 'summary', 'coverId', 'overview']));
export type ProjectInput = z.infer<typeof projectSchema>;

/** Same blocks as `ArticleBlock` on the site, with photos as media ids. */
export const articleBlockSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('paragraph'), text: required(3000) }),
  z.strictObject({ type: z.literal('heading'), text: required(200) }),
  z.strictObject({ type: z.literal('list'), items: z.array(required(500)).min(1).max(30) }),
  z.strictObject({ type: z.literal('tip'), text: required(1000) }),
  z.strictObject({ type: z.literal('photos'), photos: z.array(mediaId).min(1).max(6) }),
]);
export type ArticleBlock = z.infer<typeof articleBlockSchema>;

export const postSchema = z
  .strictObject({
    slug: slugSchema,
    status: z.enum(STATUSES),
    title: required(120),
    categoryId: id.nullable(),
    serviceSlug: slugSchema.nullable(),
    summary: text(200),
    description: text(300),
    publishedOn: z.iso.date('Data nuk është e vlefshme.').nullable(),
    author: optional(120),
    coverId: photo,
    body: z.array(articleBlockSchema).max(200),
    tagIds: z.array(id).max(20),
    ...seo,
  })
  .superRefine(requireWhenPublished(['categoryId', 'serviceSlug', 'summary', 'description', 'coverId', 'body']));
export type PostInput = z.infer<typeof postSchema>;

export const ICONS = [
  'chevron', 'calendar', 'clock', 'plan', 'panel', 'home', 'shield', 'tools', 'eye', 'building', 'shop',
  'factory', 'certificate', 'mail', 'pin', 'phone', 'facebook', 'user', 'plus', 'check', 'arrow',
] as const;
export const iconSchema = z.enum(ICONS);
const icon = iconSchema;

export const serviceSchema = z.strictObject({
  title: required(120),
  label: required(40),
  icon,
  menuText: required(80),
  description: required(300),
  items: z.array(required(80)).min(1).max(6),
  photoId: mediaId,
  page: z.strictObject({
    overviewTitle: required(160),
    lead: required(600),
    overview: paragraphs.min(1),
    signs: z.array(required(200)).max(12),
    scopeTitle: required(160),
    scope: z.array(z.strictObject({ title: required(120), text: required(400) })).max(12),
    highlights: z.array(z.strictObject({ icon, title: required(120), text: required(400), photo: mediaId })).max(6),
    steps: z.array(z.strictObject({ title: required(120), text: required(400) })).max(12),
    propertiesTitle: required(160),
    properties: z.array(z.strictObject({ icon, title: required(120), text: required(400) })).max(12),
    faqs: z.array(z.strictObject({ question: required(200), answer: required(1500) })).max(20),
  }),
  seoTitle: required(70),
  seoDescription: required(170),
});
export type ServiceInput = z.infer<typeof serviceSchema>;

/** Sent with every update: the version the editor opened. */
export const versionSchema = z.number().int().positive();

export const CATEGORY_TYPES = ['project', 'blog'] as const;
export const categorySchema = z.strictObject({
  type: z.enum(CATEGORY_TYPES),
  slug: slugSchema,
  name: required(80),
  description: text(170),
});
/** The slug is part of public addresses, so it is fixed after creation. */
export const categoryUpdateSchema = categorySchema.pick({ name: true, description: true });
export const tagSchema = z.strictObject({ slug: slugSchema, name: required(60) });
export const tagUpdateSchema = tagSchema.pick({ name: true });

export const orderSchema = z.strictObject({ ids: z.array(id).min(1).max(1000) });

export const LEAD_STATUSES = ['new', 'in_progress', 'closed'] as const;
export const leadUpdateSchema = z
  .strictObject({ status: z.enum(LEAD_STATUSES), note: text(2000) })
  .partial()
  .refine((value) => Object.keys(value).length > 0);

export const mediaUpdateSchema = z.strictObject({ alt: required(200) });
/** A photo that the browser has already resized (src/lib/photo.ts). `data` is base64. */
export const mediaUploadSchema = mediaUpdateSchema.extend({
  fileName: required(200),
  width: z.number().int().min(1).max(30_000),
  height: z.number().int().min(1).max(30_000),
  transparent: z.boolean(),
  files: z
    .array(
      z.strictObject({
        name: z.string().max(20),
        type: z.enum(['image/webp', 'image/jpeg', 'image/png']),
        data: z.string().max(MAX_FILE_TEXT).regex(/^[A-Za-z0-9+/]+={0,2}$/),
      }),
    )
    .max(UPLOAD_WIDTHS.length + 1),
});
export type MediaUpload = z.output<typeof mediaUploadSchema>;

const link = optional(300).refine((value) => value === null || /^https:\/\/[^\s]+$/.test(value), 'Linku duhet të fillojë me https://');
export const settingsSchema = z.strictObject({
  phone: optional(40),
  email: z.email('Email-i nuk është i vlefshëm.').max(120),
  address: optional(200),
  hours: optional(120),
  emergency: optional(120),
  years_experience: optional(20),
  projects_completed: optional(20),
  clients: optional(20),
  facebook: link,
  instagram: link,
  linkedin: link,
});
export type Settings = z.infer<typeof settingsSchema>;
/** Only the changed keys are sent, so two editors do not undo each other. */
export const settingsUpdateSchema = settingsSchema.partial().refine((value) => Object.keys(value).length > 0);

const page = z.coerce.number().int().min(1).max(10_000).default(1);
const search = z.string().trim().max(100).default('');
export const LIST_STATUSES = ['all', 'published', 'draft', 'trash'] as const;
export const contentListQuery = z.object({
  search,
  page,
  status: z.enum(LIST_STATUSES).default('all'),
  category: z.coerce.number().int().positive().optional(),
});
export type ContentListQuery = z.infer<typeof contentListQuery>;
export const leadListQuery = z.object({ search, page, status: z.enum(['all', ...LEAD_STATUSES]).default('all') });
export const mediaListQuery = z.object({ search, page });
export const categoryListQuery = z.object({ type: z.enum(CATEGORY_TYPES).optional() });

/** Field paths look like `steps.0.title`. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) fields[issue.path.join('.') || '_'] ??= issue.message;
  return fields;
}

export interface ApiError {
  error: { code: string; message: string; fields?: Record<string, string> };
}

/** `moveTo`: the service that takes over the projects and articles of the deleted one. */
export const serviceDeleteSchema = z.strictObject({ moveTo: slugSchema.nullable() });
