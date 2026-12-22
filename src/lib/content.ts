import { useOutletContext } from 'react-router';
import type { ContentKind } from './types.ts';

/** Wording and addresses that differ between projects and articles. */
export const contentKinds = {
  projects: { base: '/projektet', site: '/projektet', one: 'projekti', search: 'Kërko projekt', add: 'Shto projekt', none: 'Nuk ka asnjë projekt këtu.', categoryType: 'project' },
  posts: { base: '/blogu', site: '/blog', one: 'artikulli', search: 'Kërko artikull', add: 'Shto artikull', none: 'Nuk ka asnjë artikull këtu.', categoryType: 'blog' },
} as const satisfies Record<ContentKind, object>;

export function useSiteAddress(kind: ContentKind) {
  const { siteUrl } = useOutletContext<{ siteUrl: string }>();
  return (slug: string) => `${siteUrl}${contentKinds[kind].site}/${slug}/`;
}

export const trashQuestion = (title: string) => ({
  title: 'Ta zhvendosim në kosh?',
  text: `“${title}” hiqet nga faqja dhe kalon në kosh. Mund ta riktheni më vonë si draft.`,
  confirm: 'Zhvendos në kosh',
});
