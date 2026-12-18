import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, screen, within, waitFor } from '@testing-library/react';
import { openAt, resetData, section } from '@/features/tracker/testkit';
import { notifyPrefs, setNotifyPrefs } from '../model/prefs';
import { stubNotification } from '../model/fakeNotification';

const DEFAULTS = notifyPrefs.get();

async function openSettings() {
  const r = await openAt('/settings/notifications');
  await screen.findByRole('heading', { name: 'Уведомления' });
  return r;
}

beforeEach(async () => {
  notifyPrefs.set(DEFAULTS);
  await resetData();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('NotificationsSettings', () => {
  it('asks for permission and sends a test notification', async () => {
    const { shown } = stubNotification('default', 'granted');
    const { user } = await openSettings();
    expect(screen.getByText('Уведомления браузера выключены.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Прислать пробное' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Включить' }));
    const dialog = await screen.findByRole('dialog', { name: 'Включить уведомления?' });
    await user.click(within(dialog).getByRole('button', { name: 'Включить уведомления' }));
    await expect(screen.findByText('Уведомления включены')).resolves.toBeInTheDocument();
    expect(screen.queryByText('Уведомления браузера выключены.')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Прислать пробное' }));
    await expect(screen.findByText('Пробное уведомление отправлено')).resolves.toBeInTheDocument();
    expect(shown[0]).toMatchObject({
      title: 'Приглашение на собеседование',
      body: 'Студия Пиксель, среда в 15:00. Это пробное уведомление Callback.',
    });
  });

  it('tells when the browser refuses', async () => {
    stubNotification('default', 'denied');
    const { user } = await openSettings();
    await user.click(screen.getByRole('button', { name: 'Включить' }));
    await user.click(
      within(await screen.findByRole('dialog', { name: 'Включить уведомления?' })).getByRole(
        'button',
        { name: 'Включить уведомления' },
      ),
    );
    await expect(screen.findByText('Браузер не разрешил уведомления')).resolves.toBeInTheDocument();
    await expect(
      screen.findByText('Уведомления запрещены в настройках браузера.'),
    ).resolves.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Как разрешить' })).toHaveAttribute('href', '/#/help');
  });

  it('can postpone the permission question', async () => {
    const { Notification } = stubNotification('default', 'granted');
    const { user } = await openSettings();
    await user.click(screen.getByRole('button', { name: 'Включить' }));
    await user.click(
      within(await screen.findByRole('dialog', { name: 'Включить уведомления?' })).getByRole(
        'button',
        { name: 'Не сейчас' },
      ),
    );
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Включить уведомления?' }),
      ).not.toBeInTheDocument(),
    );
    expect(Notification.requestPermission).not.toHaveBeenCalled();
  });

  it('explains unsupported browsers and the missing extension', async () => {
    vi.stubGlobal('Notification', undefined);
    await openSettings();
    expect(
      screen.getByText(
        'Этот браузер не умеет показывать уведомления. О приглашениях узнаете в Callback.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/^Уведомления приходят, только пока открыта вкладка Callback/),
    ).toBeInTheDocument();
  });

  it('toggles notification types', async () => {
    stubNotification('granted');
    const { user } = await openSettings();
    const card = section('Уведомления');
    const rejects = within(card).getByRole('switch', { name: 'Отказы' });
    expect(rejects).not.toBeChecked();
    expect(
      within(card).getByRole('switch', { name: 'Приглашения на собеседование' }),
    ).toBeChecked();
    await user.click(rejects);
    await user.click(within(card).getByRole('switch', { name: 'Итоги недели' }));
    expect(notifyPrefs.get()).toMatchObject({ rejects: true, week: false, invite: true });
    expect(rejects).toBeChecked();
    expect(
      within(card).getByText('Когда компания молчит 7 дней. Черновик напоминания готов'),
    ).toBeInTheDocument();
  });

  it('reflects the silence period from settings', async () => {
    stubNotification('granted');
    await openSettings();
    const card = section('Когда напоминать о себе');
    expect(within(card).getByRole('combobox', { name: 'Без ответа' })).toHaveTextContent('7 дней');
    expect(
      within(card)
        .getAllByRole('option', { hidden: true })
        .map((o) => o.textContent),
    ).toStrictEqual(['5 дней', '7 дней', '10 дней', '14 дней']);
    act(() => setNotifyPrefs({ silenceDays: 14 }));
    expect(within(card).getByRole('combobox', { name: 'Без ответа' })).toHaveTextContent('14 дней');
    expect(
      within(section('Уведомления')).getByText(
        'Когда компания молчит 14 дней. Черновик напоминания готов',
      ),
    ).toBeInTheDocument();
  });

  it('shows when quiet hours are on', async () => {
    stubNotification('granted');
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 18, 23, 30));
    await openSettings();
    expect(
      within(section('Тихие часы')).getByText('Сейчас тихие часы, до 09:00 уведомлений не будет'),
    ).toBeInTheDocument();
    expect(within(section('Тихие часы')).getByLabelText('С')).toHaveValue('22:00');
    expect(within(section('Тихие часы')).getByLabelText('До')).toHaveValue('09:00');
  });

  it('shows the regular quiet hours text in the daytime', async () => {
    stubNotification('granted');
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 18, 12));
    await openSettings();
    expect(
      within(section('Тихие часы')).getByText(
        'В эти часы уведомления не приходят. Всё дождётся вас в «Сегодня»',
      ),
    ).toBeInTheDocument();
  });
});
