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

/** The app itself. Loaded by main.tsx once the local data is open. */
initTheme();

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30_000, refetchOnWindowFocus: false } },
});
// Another tab of Callback changed the data: what is on screen is asked again.
onDbChange(() => void queryClient.invalidateQueries());
// The extension hands jobs over through this page (F-42).
startBridge(queryClient);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <Toasts />
    </QueryClientProvider>
  </StrictMode>,
);
