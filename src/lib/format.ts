/** `2027-01-15` → `15.01.2027`. Works on the text, so the time zone cannot shift the day. */
export const formatDate = (date: string) => date.slice(0, 10).split('-').reverse().join('.');

export function formatDateTime(timestamp: string) {
  const date = new Date(timestamp);
  const two = (value: number) => String(value).padStart(2, '0');
  return `${two(date.getDate())}.${two(date.getMonth() + 1)}.${date.getFullYear()}, ${two(date.getHours())}:${two(date.getMinutes())}`;
}

export const slugify = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 80)
    .replace(/^-|-$/g, '');

/** The website sends `/sherbimet/<slug>/` on to the short address of a main service. */
export const servicePath = ({ slug, parentSlug }: { slug: string; parentSlug: string | null }) => (parentSlug ? `/${slug}/` : `/sherbimet/${slug}/`);

export const thumbnail = (mediaId: string) => `/api/media/${mediaId}/thumb`;
