import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from '@tanstack/react-router';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@/app/i18n';
import { Toasts } from '@/shared/ui';

export async function renderApp(path: string) {
  window.location.hash = `#${path}`;
  const { openData } = await import('@/app/data');
  await openData();
  const { router } = await import('@/app/router');
  const { onDbChange } = await import('@/shared/api/db');
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  onDbChange(() => {
    void client.invalidateQueries();
  });
  const user = userEvent.setup();
  const view = render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
      <Toasts />
    </QueryClientProvider>,
  );
  await router.load();
  return { ...view, router, client, user };
}
