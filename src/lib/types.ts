import type { ICONS, LIST_STATUSES, PostInput, ProjectInput, Status } from '../../shared/schemas.ts';
import type { Role } from '../../shared/users.ts';

export type Icon = (typeof ICONS)[number];
export type ListStatus = (typeof LIST_STATUSES)[number];

/** Projects and articles share their lists, trash and publish box. */
export type ContentKind = 'projects' | 'posts';

export interface ContentItem {
  id: number;
  slug: string;
  title: string;
  status: Status;
  coverId: string | null;
  category: string | null;
  publishedOn: string | null;
  updatedAt: string;
}

export interface ContentPage {
  items: ContentItem[];
  counts: Record<ListStatus, number>;
  total: number;
  page: number;
  pageSize: number;
}

export type Saved<T> = T & { id: number; version: number; updatedAt: string; deletedAt: string | null };
export type SavedProject = Saved<ProjectInput>;
export type SavedPost = Saved<PostInput>;

export interface Category {
  id: number;
  type: 'project' | 'blog';
  slug: string;
  name: string;
  description: string;
  count: number;
}

export interface Tag {
  id: number;
  slug: string;
  name: string;
  count: number;
}

export interface ServiceSummary {
  slug: string;
  /** The main service this page belongs to; `null` for a main service. */
  parentSlug: string | null;
  title: string;
  menuText: string;
  photoId: string;
  updatedAt: string;
}

export interface UsePlace {
  type: 'project' | 'post' | 'service' | 'page';
  id: string;
  title: string;
}

/** What a deleted service would affect. */
export interface ServiceUsage {
  usedBy: UsePlace[];
  linkedFrom: UsePlace[];
}

export interface PageSummary {
  slug: string;
  path: string;
  title: string;
  /** `draft` = saved changes that visitors do not see yet. */
  status: Status;
  updatedAt: string;
}

export interface MediaItem {
  id: string;
  fileName: string;
  width: number;
  height: number;
  alt: string;
  widths: number[];
  createdAt: string;
  /** Added in the panel, so it can be deleted there. */
  uploaded: boolean;
}

export interface MediaDetails extends MediaItem {
  usedIn: { type: 'project' | 'post' | 'service' | 'page'; id: string; title: string }[];
}

export interface Lead {
  id: number;
  status: 'new' | 'in_progress' | 'closed';
  name: string;
  email: string;
  phone: string | null;
  service: string | null;
  message: string;
  note: string;
  createdAt: string;
}

export interface Dashboard {
  counts: { projects: number; posts: number; newLeads: number; draftProjects: number; drafts: number };
  recentLeads: Lead[];
}

export interface Me {
  id: number;
  name: string;
  email: string;
  role: Role;
  siteUrl: string;
}

export interface UserAccount {
  id: number;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}
