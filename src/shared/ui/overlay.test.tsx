import { afterEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@/app/i18n';
import { DotsMenu, Modal, PopoverPanel, Toasts } from './overlay';
import { toast, toastQueue } from './toast';

afterEach(() => {
  act(() => {
    for (const x of toastQueue.toasts) {
      toastQueue.close(x.key);
    }
  });
});

const noop = () => {};

function Harness({ alert, onClose = noop }: { alert?: boolean; onClose?: () => void }) {
  const [open, setOpen] = useState(true);
  return (
    <Modal
      open={open}
      onClose={() => {
        onClose();
        setOpen(false);
      }}
      title="Окно"
      sub="Подзаголовок"
      alert={alert}
      footer={
        <button type="button" onClick={() => setOpen(false)}>
          Готово
        </button>
      }
    >
      <p>Содержимое</p>
    </Modal>
  );
}

describe('Modal', () => {
  it('renders a labelled dialog with body and footer', () => {
    render(<Harness />);
    const d = screen.getByRole('dialog', { name: 'Окно' });
    expect(d).toHaveAccessibleDescription('Подзаголовок');
    expect(screen.getByText('Содержимое')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Готово' })).toBeInTheDocument();
  });

  it('closes with the close button', async () => {
    const onClose = vi.fn<() => void>();
    render(<Harness onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Закрыть' }));
    expect(onClose).toHaveBeenCalledWith();
    await waitFor(() => expect(screen.queryByText('Содержимое')).not.toBeInTheDocument());
  });

  it('is an alert dialog without a close button', () => {
    render(<Harness alert />);
    expect(screen.getByRole('alertdialog', { name: 'Окно' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Закрыть' })).not.toBeInTheDocument();
  });

  it('renders nothing when closed', () => {
    render(
      <Modal open={false} onClose={() => {}} title="Скрыто">
        <p>нет</p>
      </Modal>,
    );
    expect(screen.queryByText('нет')).not.toBeInTheDocument();
  });
});

describe('DotsMenu', () => {
  it('opens and runs the picked action', async () => {
    const edit = vi.fn<() => void>();
    const del = vi.fn<() => void>();
    render(
      <DotsMenu
        label="Ещё"
        items={[
          { label: 'Изменить', onSelect: edit, icon: 'doc' },
          { label: 'Удалить', onSelect: del, danger: true },
        ]}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Ещё' }));
    expect(screen.getByRole('menu', { hidden: true })).toHaveAttribute('aria-label', 'Ещё');
    await userEvent.click(screen.getByText('Удалить'));
    expect(del).toHaveBeenCalledOnce();
    expect(edit).not.toHaveBeenCalled();
  });
});

describe('PopoverPanel', () => {
  it('wires its trigger to a labelled panel', () => {
    render(
      <PopoverPanel label="Фильтр" trigger={<button type="button">Открыть</button>}>
        <p>Внутри</p>
      </PopoverPanel>,
    );
    const panel = screen.getByRole('dialog', { hidden: true });
    expect(panel).toHaveAttribute('aria-label', 'Фильтр');
    expect(screen.getByRole('button', { name: 'Открыть' })).toHaveAttribute(
      'popovertarget',
      panel.id,
    );
  });
});

describe('toast', () => {
  it('splits a long sentence into title and detail', () => {
    const add = vi.spyOn(toastQueue, 'add');
    toast('Сохранено. Копия лежит в загрузках');
    expect(add).toHaveBeenLastCalledWith(
      { text: 'Сохранено', detail: 'Копия лежит в загрузках' },
      { timeout: 5000 },
    );
    toast('Коротко');
    expect(add).toHaveBeenLastCalledWith({ text: 'Коротко' }, { timeout: 5000 });
    toast('Текст. Ещё', { detail: 'Своё' });
    expect(add).toHaveBeenLastCalledWith({ text: 'Текст. Ещё', detail: 'Своё' }, { timeout: 5000 });
  });

  it('picks timeouts by tone and action', () => {
    const add = vi.spyOn(toastQueue, 'add');
    toast('Ошибка', { tone: 'error' });
    expect(add.mock.lastCall![1]).toStrictEqual({ timeout: undefined });
    toast('Ждём', { tone: 'loading' });
    expect(add.mock.lastCall![1]).toStrictEqual({ timeout: undefined });
    toast('С кнопкой', { action: { label: 'Отменить', onClick: () => {} } });
    expect(add.mock.lastCall![1]).toStrictEqual({ timeout: 8000 });
    toast('Своё время', { timeout: 100 });
    expect(add.mock.lastCall![1]).toStrictEqual({ timeout: 100 });
  });

  it('shows toasts in the region and runs actions', async () => {
    const undo = vi.fn<(v?: unknown) => void>();
    render(<Toasts />);
    act(() => {
      toast('Удалено', { action: { label: 'Вернуть', onClick: undo } });
    });
    const region = await screen.findByRole('region', { hidden: true });
    expect(region).toHaveAttribute('aria-label', 'Уведомления');
    expect(region).toHaveTextContent('Удалено');
    await userEvent.click(screen.getByText('Вернуть'));
    expect(undo).toHaveBeenCalledWith(expect.anything());
    await waitFor(() => expect(screen.queryByText('Удалено')).not.toBeInTheDocument());
  });

  it('closes a toast with its close button', async () => {
    render(<Toasts />);
    act(() => {
      toast('Готово. Всё сохранено', { tone: 'success' });
    });
    await expect(screen.findByText('Готово')).resolves.toBeInTheDocument();
    expect(screen.getByText('Всё сохранено')).toBeInTheDocument();
    await userEvent.click(screen.getByLabelText('Закрыть'));
    await waitFor(() => expect(screen.queryByText('Готово')).not.toBeInTheDocument());
  });
});
