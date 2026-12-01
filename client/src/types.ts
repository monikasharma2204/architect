export type Role = 'architect' | 'contractor';

export interface User {
  email: string;
  name: string;
  picture: string | null;
  role: Role;
}

export interface Site {
  id: string;
  name: string;
}

export interface Section {
  id: string;
  name: string;
}

export interface DrawingFile {
  id: string;
  name: string;
  modified: string;
  size: number;
  status: string;
  mimeType?: string;
}

export interface Permission {
  id: string;
  emailAddress: string;
  role: string;
  type: string;
  displayName?: string;
}

export interface Assignment {
  site: Site;
  section: Section;
  link: string;
}
