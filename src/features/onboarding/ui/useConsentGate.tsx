import { useState } from 'react';
import type { ReactNode } from 'react';
import { useOnboarding } from '../model/store';
import { ConsentDialog } from './ConsentDialog';

export function useConsentGate(): { gate: (action: () => void) => void; dialog: ReactNode } {
  const consent = useOnboarding((s) => s.consent);
  const [pending, setPending] = useState<(() => void) | null>(null);
  const gate = (action: () => void) => (consent ? action() : setPending(() => action));
  const dialog = (
    <ConsentDialog
      open={pending !== null}
      onClose={() => setPending(null)}
      onAccept={() => {
        const a = pending;
        setPending(null);
        a?.();
      }}
    />
  );
  return { gate, dialog };
}
