import { useEffect } from 'react';

export function useReleaseScroll(open: boolean) {
  useEffect(() => {
    if (!open) {
      return () => {};
    }
    return () => {
      setTimeout(() => {
        if (!document.querySelector(':modal')) {
          delete document.documentElement.dataset.modalOpen;
        }
      }, 0);
    };
  }, [open]);
}
