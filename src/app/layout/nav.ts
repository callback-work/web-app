import type { IconName } from '@/shared/ui';

export interface NavItem { id: string; to: string; icon: IconName; /** Path prefixes that make this item current. */ match: string[] }

export const MAIN_NAV: NavItem[] = [
  { id: 'today', to: '/today', icon: 'today', match: ['/today', '/week', '/prep', '/finish'] },
  { id: 'vacancies', to: '/vacancies', icon: 'vacancies', match: ['/vacancies', '/adapt'] },
  { id: 'tracker', to: '/tracker', icon: 'tracker', match: ['/tracker'] },
  { id: 'targets', to: '/targets', icon: 'star', match: ['/targets'] },
  { id: 'resumes', to: '/resumes', icon: 'resumes', match: ['/resumes', '/profile'] },
  { id: 'memory', to: '/memory', icon: 'memory', match: ['/memory'] },
  { id: 'stats', to: '/stats', icon: 'stats', match: ['/stats'] },
];

export const FOOT_NAV: NavItem[] = [
  { id: 'settings', to: '/settings/mail', icon: 'settings', match: ['/settings', '/mail', '/plans'] },
  { id: 'help', to: '/help', icon: 'help', match: ['/help'] },
];

export const isCurrent = (item: NavItem, path: string) => item.match.some((m) => path === m || path.startsWith(`${m}/`));
