export const resourceSections = [
  'Overview',
  'Infrastructure',
  'OS & Software',
  'Docker Manager',
  'Docker Credentials',
  'Docker Catalog',
  'Application Settings',
  'Environment Variables',
  'Domains & TLS',
  'Security',
  'SSH Access',
  'Terminal',
  'Backups & Snapshots',
  'Monitoring',
  'Logs',
  'Activity',
] as const;
export type ResourceSection = (typeof resourceSections)[number];
