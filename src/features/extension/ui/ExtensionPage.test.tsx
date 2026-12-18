import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { renderApp } from '@/test/app';
import { demoStore, DEMO_DEFAULTS } from '@/shared/lib/demo';
import { mailStore } from '@/features/mail/model/store';
import { stubPopover } from '@/features/mail/test/popover';
import { markPresent, presenceStore } from '../model/presence';

const browser = () => screen.getByLabelText('Расширение Callback', { selector: '.cb-browser' });
const open = async (sc?: string) => {
  const app = await renderApp(sc ? `/extension?sc=${sc}` : '/extension');
  await screen.findByRole('heading', { level: 1, name: 'Расширение Callback' });
  return app;
};

beforeEach(() => {
  stubPopover();
  presenceStore.set({ seen: false, features: [] });
  demoStore.set(DEMO_DEFAULTS);
  mailStore.set({ status: 'none', address: '', lastCheck: '', history: 'none' });
});

describe('ExtensionPage', () => {
  it('shows install steps and the vacancy card by default', async () => {
    await open();
    expect(screen.getByRole('region', { name: 'Установка' })).toBeInTheDocument();
    expect(screen.getByText('Нажмите «Загрузить распакованное»')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Что показать' })).toHaveTextContent(
      'Карточка вакансии',
    );
    expect(within(browser()).getByText('hh.ru/vacancy/104223871')).toBeInTheDocument();
    expect(within(browser()).getByText('Junior Data Analyst')).toBeInTheDocument();
    expect(within(browser()).getByText(/^Облачные системы · Москва · /)).toBeInTheDocument();
    expect(within(browser()).getByText('Совпадают SQL, Python и Excel')).toBeInTheDocument();
  });

  it('tells which extension version is installed', async () => {
    markPresent('2.3.0', ['vacancy', 'mail']);
    await open();
    expect(screen.getByText('Расширение установлено, версия 2.3.0.')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Установка' })).not.toBeInTheDocument();
  });

  it('tells when the extension is switched on in the demo panel', async () => {
    demoStore.set({ ...DEMO_DEFAULTS, extension: true });
    await open();
    expect(screen.getByText('Расширение включено в демо-панели.')).toBeInTheDocument();
  });

  it('switches scenarios through the select', async () => {
    const { user, router } = await open();
    await user.click(screen.getByRole('combobox', { name: 'Что показать' }));
    await user.click(screen.getByRole('option', { hidden: true, name: 'Это не вакансия' }));
    await waitFor(() =>
      expect({ ...router.state.location.search }).toStrictEqual({ sc: 'notVacancy' }),
    );
    await expect(within(browser()).findByText('Здесь нет вакансии')).resolves.toBeInTheDocument();
    expect(within(browser()).getByText('hh.ru/search/vacancy?text=аналитик')).toBeInTheDocument();
  });

  it('falls back to the vacancy card for an unknown scenario', async () => {
    await open('nope');
    expect(screen.getByRole('combobox', { name: 'Что показать' })).toHaveTextContent(
      'Карточка вакансии',
    );
  });

  it.each([
    ['habr', 'career.habr.com/vacancies/1000145678', /^Облачные системы · Москва · /],
    ['site', 'jobs.alfalab.ru/junior-data-analyst', /^Alfalab · Москва · /],
  ])('shows the capture card for %s', async (sc, url, company) => {
    await open(sc);
    expect(within(browser()).getByText(url)).toBeInTheDocument();
    expect(within(browser()).getByText(company)).toBeInTheDocument();
  });

  it('answers a send of an already known page', async () => {
    const { user } = await open();
    await user.click(within(browser()).getByRole('button', { name: 'Отправить в Callback' }));
    await expect(
      screen.findByText('Эта вакансия уже в Callback, оценка 79.'),
    ).resolves.toBeInTheDocument();
  });

  it('shows a saved vacancy with a link to it', async () => {
    await open('saved');
    expect(
      within(browser()).getByText('Эта вакансия уже в Callback, оценка 86.'),
    ).toBeInTheDocument();
    expect(within(browser()).getByRole('link', { name: 'Открыть' })).toHaveAttribute(
      'href',
      '/#/vacancies/v-alfa',
    );
  });

  it('sends a resume to the resumes screen', async () => {
    const { user, router } = await open('resume');
    expect(within(browser()).getByText('Резюме «Junior аналитик данных»')).toBeInTheDocument();
    await user.click(within(browser()).getByRole('button', { name: 'Отправить в Callback' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/resumes/r-main'));
    expect({ ...router.state.location.search }).toStrictEqual({ parsed: true });
    await expect(screen.findByText('Резюме передано')).resolves.toBeInTheDocument();
  });

  it('explains a hidden resume', async () => {
    await open('hidden');
    expect(within(browser()).getByText('Резюме скрыто на hh')).toBeInTheDocument();
    expect(within(browser()).getByRole('link', { name: 'Скачать файлом' })).toHaveAttribute(
      'href',
      'https://hh.ru/applicant/resumes',
    );
  });

  it('asks to prepare a package before inserting texts', async () => {
    const { user } = await open('insert');
    expect(
      within(browser()).getByText('Отклик на вакансию Junior Data Analyst'),
    ).toBeInTheDocument();
    expect(within(browser()).getByText(/Пакета для Альфа Лаб пока нет/)).toBeInTheDocument();
    expect(within(browser()).getByRole('link', { name: 'Подготовить пакет' })).toHaveAttribute(
      'href',
      '/#/adapt/v-alfa',
    );
    expect(within(browser()).queryByRole('button', { name: 'Вставить' })).not.toBeInTheDocument();
    const cover = within(browser()).getByRole('textbox', { name: 'Сопроводительное письмо' });
    await user.type(cover, 'Здравствуйте');
    expect(cover).toHaveValue('Здравствуйте');
  });

  it('marks vacancies in the hh list', async () => {
    await open('marks');
    expect(within(browser()).getByText('86 из 100')).toBeInTheDocument();
    expect(within(browser()).getByText('81 из 100')).toBeInTheDocument();
    expect(within(browser()).getAllByText('Свежая')).toHaveLength(2);
    expect(within(browser()).getByText('Менеджер по продажам')).toBeInTheDocument();
  });

  it('syncs hh applications on Pro and offers plans on Free', async () => {
    const { user, unmount } = await open('sync');
    expect(within(browser()).getByText('Сверка с откликами на hh')).toBeInTheDocument();
    await user.click(within(browser()).getByRole('button', { name: 'Отправить в Callback' }));
    await expect(
      screen.findByText('Отклики сверены: 3 новых, 1 обновлён'),
    ).resolves.toBeInTheDocument();
    unmount();
    demoStore.set({ ...DEMO_DEFAULTS, plan: 'free' });
    await open('sync');
    expect(within(browser()).getByText('Сверка откликов с hh работает в Pro')).toBeInTheDocument();
    expect(
      within(browser()).queryByRole('button', { name: 'Отправить в Callback' }),
    ).not.toBeInTheDocument();
  });

  it('lists the extension states', async () => {
    await open('states');
    for (const title of [
      'Вкладка Callback не открыта',
      'Расширение не связано',
      'Расширение устарело',
      'Нет доступа к сайту',
      'Проверка на hh',
      'Другой профиль Chrome',
    ]) {
      expect(within(browser()).getByText(title)).toBeInTheDocument();
    }
    expect(within(browser()).getByRole('link', { name: 'Открыть Callback' })).toHaveAttribute(
      'href',
      '/#/today',
    );
  });

  it('shows background mail checks', async () => {
    const { user } = await open('background');
    expect(within(browser()).getByText('Проверок ещё не было')).toBeInTheDocument();
    const toggle = within(browser()).getByRole('switch', { name: /Проверять почту в фоне/ });
    expect(toggle).toBeChecked();
    await user.click(toggle);
    expect(toggle).not.toBeChecked();
  });

  it('shows the last check time and an expired mailbox', async () => {
    mailStore.set({
      status: 'connected',
      address: 'test.person@gmail.com',
      lastCheck: '2026-12-18T09:30:00.000Z',
      history: 'done',
    });
    const { unmount } = await open('background');
    expect(
      within(browser()).getByText(/^Последняя проверка в .+\. Новых писем нет$/),
    ).toBeInTheDocument();
    unmount();
    mailStore.set({
      status: 'expired',
      address: 'test.person@gmail.com',
      lastCheck: '',
      history: 'done',
    });
    await open('background');
    expect(
      within(browser()).getByText('Доступ к Gmail истёк. Статусы не обновляются'),
    ).toBeInTheDocument();
    expect(within(browser()).getByRole('link', { name: 'Подтвердить доступ' })).toHaveAttribute(
      'href',
      '/#/mail/connect',
    );
  });

  it('opens Callback and the tracker from the icon menu', async () => {
    mailStore.set({
      status: 'connected',
      address: 'test.person@gmail.com',
      lastCheck: '2026-12-18T09:30:00.000Z',
      history: 'done',
    });
    const { user, router } = await open('icon');
    expect(within(browser()).getByText(/^Последняя проверка почты в /)).toBeInTheDocument();
    await user.click(within(browser()).getByRole('button', { name: 'Отметить звонок' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/tracker'));
  });

  it('opens Today from the icon menu', async () => {
    const { user, router } = await open('icon');
    expect(within(browser()).queryByText(/Последняя проверка почты/)).not.toBeInTheDocument();
    await user.click(within(browser()).getByRole('button', { name: /Открыть Callback/ }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/today'));
  });

  it('sends a real notification when allowed', async () => {
    const sent: unknown[] = [];
    function notice(this: unknown, title: string, opts: unknown) {
      sent.push([title, opts]);
    }
    const Notice = Object.assign(notice, {
      permission: 'default',
      requestPermission: vi.fn<() => Promise<NotificationPermission>>(async () => 'granted'),
    });
    vi.stubGlobal('Notification', Notice);
    const { user } = await open('notify');
    expect(within(browser()).getByText('Приглашение на собеседование')).toBeInTheDocument();
    Notice.permission = 'granted';
    await user.click(
      within(browser()).getByRole('button', { name: 'Прислать настоящее уведомление' }),
    );
    await waitFor(() =>
      expect(sent).toStrictEqual([
        [
          'Приглашение на собеседование',
          { body: 'Студия Пиксель, среда в 15:00', tag: 'callback' },
        ],
      ]),
    );
    expect(Notice.requestPermission).toHaveBeenCalledWith();
  });

  it('warns when notifications are blocked', async () => {
    vi.stubGlobal(
      'Notification',
      Object.assign(() => {}, {
        permission: 'denied',
        requestPermission: async () => 'denied',
      }),
    );
    await open('notify');
    expect(
      within(browser()).getByText(
        'Уведомления запрещены в браузере. О приглашениях узнаете только в Callback.',
      ),
    ).toBeInTheDocument();
  });
});
