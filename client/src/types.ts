export type Role = 'admin' | 'contractor';

export interface User {
  email: string;
  name: string;
  role: Role;
}

export interface DriveStatus {
  connected: boolean;
  email: string | null;
  demo: boolean;
}

export interface Site {
  id: string;
  name: string;
}

export interface SiteWithCount extends Site {
  sectionCount: number;
}

export interface Section {
  id: string;
  siteId: string;
  name: string;
  description: string;
  createdAt: string;
  trashedAt: string | null;
  fileCount?: number;
}

export interface FileVersion {
  n: number;
  name: string;
  size: number;
  mimeType: string;
  uploadedAt: string;
  uploadedBy: string;
}

export interface ManagedFile {
  id: string;
  sectionId: string;
  name: string;
  revision: number;
  size: number;
  mimeType: string;
  uploadedAt: string;
  uploadedBy: string;
  createdAt: string;
  trashedAt: string | null;
}

export interface FileWithHistory extends ManagedFile {
  versions: FileVersion[];
  lastReplacedAt: string | null;
}

export interface TrashedFile extends FileWithHistory {
  site: Site | null;
  sectionName: string;
}

export interface TrashedSection extends Section {
  site: Site | null;
  fileCount: number;
}

export interface Assignment {
  site: Site;
  section: { id: string; name: string; description: string };
}

export interface OverviewAdmin {
  role: 'admin';
  sites: SiteWithCount[];
  trashCount: number;
}

export interface OverviewContractor {
  role: 'contractor';
  assignments: Assignment[];
}

export type Overview = OverviewAdmin | OverviewContractor;

export interface SectionDetail {
  site: Site;
  section: Section;
  files: ManagedFile[];
  canManage: boolean;
  access?: string[];
}
