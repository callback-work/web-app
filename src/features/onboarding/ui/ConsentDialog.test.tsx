import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@/app/i18n';
import { useConsentGate } from './useConsentGate';
import { ExtensionTip } from './ExtensionTip';
import { SampleBar } from './SampleBar';
import { onboardingStore } from '../model/store';
import { setDemo } from '@/shared/lib/demo';

function Gated({ run }: { run: () => void }) {
  const { gate, dialog } = useConsentGate();
  return (
    <>
      <button type="button" onClick={() => gate(run)}>
        Действие
      </button>
      {dialog}
    </>
  );
}

describe('useConsentGate', () => {
  it('runs the action only after consent and then without asking', async () => {
    onboardingStore.set({ consent: false, extTip: 'show' });
    const run = vi.fn<() => void>();
    render(<Gated run={run} />);
    await userEvent.click(screen.getByRole('button', { name: 'Действие' }));
    const dialog = await screen.findByRole('dialog', { name: 'Перед началом' });
    expect(run).not.toHaveBeenCalled();
    expect(within(dialog).getByRole('link', { name: 'Полный текст согласия' })).toHaveAttribute(
      'href',
      '#/help',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Принимаю и продолжаю' }));
    expect(run).toHaveBeenCalledOnce();
    expect(onboardingStore.get().consent).toBe(true);
    await userEvent.click(screen.getByRole('button', { name: 'Действие' }));
    expect(run).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('dialog', { name: 'Перед началом' })).not.toBeInTheDocument();
  });

  it('drops the action when the dialog is dismissed', async () => {
    onboardingStore.set({ consent: false, extTip: 'show' });
    const run = vi.fn<() => void>();
    render(<Gated run={run} />);
    await userEvent.click(screen.getByRole('button', { name: 'Действие' }));
    await userEvent.click(
      within(await screen.findByRole('dialog', { name: 'Перед началом' })).getByRole('button', {
        name: 'Не сейчас',
      }),
    );
    expect(run).not.toHaveBeenCalled();
    expect(onboardingStore.get().consent).toBe(false);
  });
});

describe('ExtensionTip', () => {
  it('explains that extensions do not work outside Chrome and can be dismissed', async () => {
    onboardingStore.set({ consent: false, extTip: 'show' });
    render(<ExtensionTip />);
    expect(screen.getByText('Расширение недоступно')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Понятно' }));
    expect(onboardingStore.get().extTip).toBe('dismissed');
    expect(screen.queryByText('Расширение недоступно')).not.toBeInTheDocument();
  });

  it('hides when the extension is installed', () => {
    onboardingStore.set({ consent: false, extTip: 'show' });
    setDemo({ extension: true });
    render(<ExtensionTip />);
    expect(screen.queryByText('Расширение недоступно')).not.toBeInTheDocument();
    setDemo({ extension: false });
  });
});

describe('SampleBar', () => {
  it('renders nothing in the own space', () => {
    const { container } = render(<SampleBar />);
    expect(container).toBeEmptyDOMElement();
  });
});
