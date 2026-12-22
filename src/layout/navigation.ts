import { FileText, FolderKanban, Images, Inbox, LayoutDashboard, PanelsTopLeft, Settings, UsersRound, Wrench, type LucideIcon } from 'lucide-react';
import { sq } from '../i18n/sq.ts';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  adminOnly?: boolean;
  children?: { to: string; label: string }[];
}

export const navigation: NavItem[] = [
  { to: '/', label: sq.nav.dashboard, icon: LayoutDashboard },
  { to: '/faqet', label: sq.nav.pages, icon: PanelsTopLeft },
  {
    to: '/projektet',
    label: sq.nav.projects,
    icon: FolderKanban,
    children: [
      { to: '/projektet', label: sq.nav.allProjects },
      { to: '/projektet/shto', label: sq.nav.addNew },
      { to: '/projektet/kategorite', label: sq.nav.categories },
    ],
  },
  {
    to: '/blogu',
    label: sq.nav.posts,
    icon: FileText,
    children: [
      { to: '/blogu', label: sq.nav.allPosts },
      { to: '/blogu/shto', label: sq.nav.addNew },
      { to: '/blogu/kategorite', label: sq.nav.categories },
      { to: '/blogu/etiketat', label: sq.nav.tags },
    ],
  },
  { to: '/sherbimet', label: sq.nav.services, icon: Wrench },
  { to: '/kerkesat', label: sq.nav.leads, icon: Inbox },
  { to: '/media', label: sq.nav.media, icon: Images },
  { to: '/cilesimet', label: sq.nav.settings, icon: Settings, adminOnly: true },
  { to: '/perdoruesit', label: sq.nav.users, icon: UsersRound, adminOnly: true },
];
