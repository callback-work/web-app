import {
  createHashHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  redirect,
} from '@tanstack/react-router';
import { AppShell } from './layout/AppShell';
import { BareLayout } from './layout/BareLayout';
import { NotFound } from './layout/NotFound';
import { RouteAnnouncer } from './layout/RouteAnnouncer';
import { ROUTES } from './routes';
import { currentSpace } from '@/shared/lib/idb';
import { db } from '@/shared/api/db';
import { onboardingStore } from '@/features/onboarding/model/store';

const anySearch = (s: Record<string, unknown>) => s;
const firstRun = () =>
  currentSpace() === 'own' &&
  !onboardingStore.get().consent &&
  db.applications.length === 0 &&
  db.vacancies.length === 0 &&
  db.resumes.length === 0;

const root = createRootRoute({
  component: () => (
    <>
      <Outlet />
      <RouteAnnouncer />
    </>
  ),
  notFoundComponent: NotFound,
});
const shell = createRoute({ getParentRoute: () => root, id: 'shell', component: AppShell });
const bare = createRoute({ getParentRoute: () => root, id: 'bare', component: BareLayout });
const index = createRoute({
  getParentRoute: () => root,
  path: '/',
  beforeLoad: () => {
    redirect({ to: firstRun() ? '/start' : '/today', throw: true });
  },
});

const children = ROUTES.map((r) => {
  const parent = r.layout === 'bare' ? bare : shell;
  const route = createRoute({
    getParentRoute: () => parent,
    path: r.path,
    component: r.component,
    validateSearch: anySearch,
  });
  if (r.children?.length) {
    route.addChildren(
      r.children.map((c) =>
        createRoute({
          getParentRoute: () => route,
          path: c.path,
          component: c.component,
          validateSearch: anySearch,
        }),
      ),
    );
  }
  return { parent, route };
});

const routeTree = root.addChildren([
  index,
  shell.addChildren(children.filter((c) => c.parent === shell).map((c) => c.route)),
  bare.addChildren(children.filter((c) => c.parent === bare).map((c) => c.route)),
]);

export const router = createRouter({
  routeTree,
  history: createHashHistory(),
  defaultPreload: 'intent',
  scrollRestoration: true,
});
