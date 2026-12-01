export type Role = 'admin' | 'client';

export interface User {
  email: string;
  name: string;
  role: Role;
}

export interface ProjectFile {
  kind: 'file' | 'link';
  id: string;
  name: string;
  added: string;
  size?: number;
  url?: string;
}

export interface Project {
  id: string;
  name: string;
  location: string | null;
  latestUpdate: { text: string; date: string } | null;
  files: ProjectFile[];
}
