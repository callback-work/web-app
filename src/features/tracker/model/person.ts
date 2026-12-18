import type { Person } from '@/shared/model/types';
import type { Application } from '../types';

export function personOf(a: Application): Person | undefined {
  if (a.person) {
    return a.person;
  }
  if (!a.contact) {
    return undefined;
  }
  const email = a.contact.match(/[^\s<>,;·]+@[^\s<>,;·]+/)?.[0];
  const [name, role] = a.contact
    .replace(email ?? '', '')
    .split(/[,·]/)
    .map((s) => s.trim())
    .filter(Boolean);
  return { name: name ?? a.contact, role, email, prefer: email ? 'email' : undefined };
}
