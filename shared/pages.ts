import { z } from 'zod';
import { iconSchema as icon, mediaId, photo, required, text } from './schemas.ts';

/**
 * Content of the static pages. Section and field names must match `PageSections` in
 * ../energo-sys-ui/src/types/page.ts; a test saves every seeded page through these schemas.
 */

/** `/kontakti` becomes `/kontakti/`: the site answers only to addresses that end with a slash. */
const withSlash = (href: string) => href.replace(/^(\/[^?#.]*[^/?#.])(?=$|[?#])/, '$1/');
const action = z.strictObject({
  label: required(40),
  href: required(300)
    .regex(/^(\/(?!\/)|#|https:\/\/|mailto:|tel:)\S*$/, 'Shkruani një adresë si /kontakti/ ose https://…')
    .transform(withSlash),
});
export type Action = z.infer<typeof action>;

const heading = { tagline: required(40), title: required(120) };
const paragraphs = z.array(required(1500)).min(1).max(6);

const hero = z.strictObject({
  slides: z
    .array(
      z.strictObject({
        kicker: required(60),
        title: required(40),
        underlined: required(40),
        text: required(200),
        photo: mediaId,
        backdrop: photo,
      }),
    )
    .min(1)
    .max(5),
  primary: action,
  secondary: action,
});
const features = z.strictObject({
  items: z.array(z.strictObject({ icon, title: required(60), text: required(200) })).min(1).max(3),
});
const about = z.strictObject({ ...heading, paragraphs, badge: required(60), photo: mediaId, photoSmall: mediaId, action });
const plainHeading = z.strictObject(heading);
/** Optional: the site leaves out an empty text. */
const intro = z.strictObject({ text: text(600) });
const process = z.strictObject({
  steps: z.array(z.strictObject({ title: required(60), text: required(200) })).min(1).max(8),
  places: z.array(z.strictObject({ icon, label: required(30) })).min(1).max(6),
});
const why = z.strictObject({ ...heading, paragraphs, photo: mediaId, primary: action, secondary: action });
const stats = z.strictObject({ services: required(40), years: required(40), projects: required(40), clients: required(40) });
const headingAction = z.strictObject({ ...heading, action });
const team = z.strictObject({
  ...heading,
  members: z.array(z.strictObject({ name: required(80), role: required(80), photo })).min(1).max(12),
});
/** Empty until a client gives a real review: the site hides such a card, and the section while all are empty. */
const reviews = z.strictObject({
  ...heading,
  items: z.array(z.strictObject({ name: text(80), service: text(80), rating: z.number().int().min(1).max(5), quote: text(600) })).min(1).max(9),
  action,
});
const faq = z.strictObject({
  ...heading,
  text: required(300),
  action,
  items: z.array(z.strictObject({ question: required(200), answer: required(1500) })).min(1).max(20),
});
const cta = z.strictObject({ ...heading, text: required(300), photo: mediaId, action });

export const textBlockSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('heading'), text: required(200) }),
  z.strictObject({ type: z.literal('subheading'), text: required(200) }),
  z.strictObject({ type: z.literal('paragraph'), text: required(3000) }),
  z.strictObject({ type: z.literal('list'), items: z.array(z.strictObject({ title: text(120), text: required(1000) })).min(1).max(30) }),
  z.strictObject({ type: z.literal('table'), items: z.array(z.strictObject({ label: required(120), value: required(300) })).min(1).max(30) }),
]);
export type TextBlock = z.infer<typeof textBlockSchema>;

const page = <T extends z.ZodRawShape, H extends z.ZodType>(sections: T, heroId: H) =>
  z.strictObject({
    title: required(80),
    heroId,
    sections: z.strictObject(sections),
    seoTitle: required(70),
    seoDescription: required(170),
  });

export const pageSchemas = {
  // The home page has no banner: its photos belong to the slides.
  home: page(
    {
      hero, features, about, services: plainHeading, process, why, stats, projects: headingAction, team,
      offers: plainHeading, reviews, faq, blog: headingAction, cta,
    },
    z.null(),
  ),
  'rreth-nesh': page({ about, process, why, stats, offers: plainHeading, faq, cta }, photo),
  sherbimet: page({ services: plainHeading, intro, faq, cta }, photo),
  projektet: page({ gallery: headingAction, cta }, photo),
  blog: page({ listing: z.strictObject({ title: required(120) }), cta }, photo),
  kontakti: page(
    {
      cards: z.strictObject({ phone: required(40), email: required(40), address: required(40) }),
      form: z.strictObject({
        title: required(120), photo: mediaId, button: required(40), note: required(400), sentTitle: required(120), sentText: required(400),
      }),
    },
    photo,
  ),
  privatesia: page(
    { content: z.strictObject({ notice: text(400), lead: required(600), blocks: z.array(textBlockSchema).min(1).max(200) }) },
    photo,
  ),
} as const;

export type PageSlug = keyof typeof pageSchemas;
export const isPageSlug = (slug: string): slug is PageSlug => Object.hasOwn(pageSchemas, slug);

/** Every section any page can have. */
export interface SectionContent {
  hero: z.infer<typeof hero>;
  features: z.infer<typeof features>;
  about: z.infer<typeof about>;
  services: z.infer<typeof plainHeading>;
  intro: z.infer<typeof intro>;
  process: z.infer<typeof process>;
  why: z.infer<typeof why>;
  stats: z.infer<typeof stats>;
  projects: z.infer<typeof headingAction>;
  gallery: z.infer<typeof headingAction>;
  team: z.infer<typeof team>;
  offers: z.infer<typeof plainHeading>;
  reviews: z.infer<typeof reviews>;
  faq: z.infer<typeof faq>;
  blog: z.infer<typeof headingAction>;
  listing: { title: string };
  cta: z.infer<typeof cta>;
  cards: { phone: string; email: string; address: string };
  form: { title: string; photo: string; button: string; note: string; sentTitle: string; sentText: string };
  content: { notice: string; lead: string; blocks: TextBlock[] };
}
export type SectionKey = keyof SectionContent;

export interface PageInput {
  title: string;
  heroId: string | null;
  sections: Partial<SectionContent>;
  seoTitle: string;
  seoDescription: string;
}

/** The page's sections in the order the site shows them. */
export const sectionKeys = (slug: PageSlug) => Object.keys(pageSchemas[slug].shape.sections.shape) as SectionKey[];

const PHOTO_FIELDS = ['photo', 'photoSmall', 'backdrop'];

/** Field path to media id, for every photo the page uses. */
export function photosIn(value: unknown, path = 'sections'): Record<string, string | null> {
  if (typeof value !== 'object' || value === null) return {};
  return Object.assign(
    {},
    ...Object.entries(value).map(([key, item]) =>
      PHOTO_FIELDS.includes(key) ? { [`${path}.${key}`]: item as string | null } : photosIn(item, `${path}.${key}`),
    ),
  );
}
