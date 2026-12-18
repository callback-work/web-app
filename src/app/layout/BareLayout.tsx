import { Outlet } from '@tanstack/react-router';
import { DemoPanel } from '../demo/DemoPanel';

/** Pages outside the app shell: landing, payment page, letters, extension demo, first run. */
export function BareLayout() {
  return (
    <div className="cb-bare">
      <main id="content" tabIndex={-1} style={{ outline: 'none' }}><Outlet /></main>
      {import.meta.env.DEV && <DemoPanel />}
    </div>
  );
}
