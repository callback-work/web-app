import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from '@tanstack/react-router';
import '@/app/i18n';
import { Toasts } from '@/shared/ui';
import { router } from '@/app/router';
import { initTheme } from '@/features/settings';
import { onDbChange } from '@/shared/api/db';
import { startBridge } from '@/features/extension/model/bridge';
import { startReminders } from '@/features/notifications';

initTheme();

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30_000, refetchOnWindowFocus: false } },
});
onDbChange(() => {
  void queryClient.invalidateQueries();
});
startBridge(queryClient);
startReminders();

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('No #root element');
}
createRoot(rootElement).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <Toasts />
    </QueryClientProvider>
  </StrictMode>,
);
