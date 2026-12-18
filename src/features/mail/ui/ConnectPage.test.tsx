import { describe, it, expect, afterEach, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { renderApp } from '@/test/app';
import { onboardingStore } from '@/features/onboarding/model/store';
import { presenceStore } from '@/features/extension/model/presence';
import { mailStore } from '../model/store';
import { HELPER_RELEASES } from '../model/download';
import { fakeExtension } from '../test/fakeExtension';
import type { FakeExtension } from '../test/fakeExtension';

const ADDRESS = 'test.person@gmail.com';
const PASSWORD = 'app-password-test';
const ready = { ok: true, version: '0.4.0', accounts: [] };
let ext: FakeExtension | null = null;

const heading = async (name: string) => screen.findByRole('heading', { level: 1, name });
const button = (name: string | RegExp) => screen.getByRole('button', { name });

beforeEach(() => {
  onboardingStore.set({ consent: true, extTip: 'show' });
  mailStore.set({ status: 'none', address: '', lastCheck: '', history: 'none' });
});

afterEach(() => {
  ext?.stop();
  ext = null;
  presenceStore.set({ seen: false, features: [] });
});

describe('ConnectPage', () => {
  it('asks for consent before starting', async () => {
    onboardingStore.set({ consent: false, extTip: 'show' });
    const { user } = await renderApp('/mail/connect');
    await heading('Почта в Callback');
    expect(screen.getByText('Понадобится около 5 минут')).toBeInTheDocument();
    await user.click(button('Начать'));
    await user.click(await screen.findByRole('button', { name: 'Принимаю и продолжаю' }));
    await heading('Расширение Callback');
    expect(onboardingStore.get().consent).toBe(true);
  });

  it('waits for the extension, then moves on when it appears', async () => {
    const { user } = await renderApp('/mail/connect');
    await user.click(await screen.findByRole('button', { name: 'Начать' }));
    await heading('Расширение Callback');
    expect(screen.getByText('Шаг 1 из 4')).toBeInTheDocument();
    expect(screen.getByText('Откройте chrome://extensions')).toBeInTheDocument();
    expect(screen.getByText(/Ждём расширение/)).toBeInTheDocument();
    expect(button('Продолжить')).toBeDisabled();
    ext = fakeExtension({ ping: () => ({ error: 'noHelper' }) });
    await expect(
      screen.findByText('Расширение подключено, версия 2.0.0'),
    ).resolves.toBeInTheDocument();
    await user.click(button('Продолжить'));
    await heading('Помощник для почты');
    await user.click(button('Назад'));
    await heading('Расширение Callback');
    await user.click(button('Назад'));
    await heading('Почта в Callback');
  });

  it('asks to update an extension without mail support', async () => {
    ext = fakeExtension({}, ['vacancy'], '1.0.0');
    const { user } = await renderApp('/mail/connect');
    await user.click(await screen.findByRole('button', { name: 'Начать' }));
    await expect(
      screen.findByText(/эта версия не умеет работать с почтой/),
    ).resolves.toBeInTheDocument();
    expect(button('Продолжить')).toBeDisabled();
  });

  it('shows install steps for the helper and notices when it is installed', async () => {
    ext = fakeExtension({ ping: () => ({ error: 'noHelper' }) });
    const { user, client } = await renderApp('/mail/connect');
    await user.click(await screen.findByRole('button', { name: 'Начать' }));
    await heading('Помощник для почты');
    expect(screen.getByText('Шаг 2 из 4')).toBeInTheDocument();
    await expect(screen.findByText('Откройте терминал')).resolves.toBeInTheDocument();
    expect(screen.getByLabelText('Команда')).toHaveValue(
      `cd "$(mktemp -d)" && curl -fsSL ${HELPER_RELEASES}callback-mail-linux-amd64.tar.gz | tar -xz && ./callback-mail install`,
    );
    expect(button('Скопировать команду')).toBeInTheDocument();
    expect(button('Продолжить')).toBeDisabled();
    ext.handle('ping', () => ready);
    await client.refetchQueries({ queryKey: ['mail-helper'] });
    await expect(
      screen.findByText('Помощник установлен, версия 0.4.0'),
    ).resolves.toBeInTheDocument();
    await user.click(button('Продолжить'));
    await heading('Адрес почты');
  });

  it('warns when the helper is installed but broken', async () => {
    ext = fakeExtension({ ping: () => ({ error: 'helper' }) });
    const { user } = await renderApp('/mail/connect');
    await user.click(await screen.findByRole('button', { name: 'Начать' }));
    await expect(
      screen.findByText('Помощник установлен, но не отвечает. Выполните установку ещё раз.'),
    ).resolves.toBeInTheDocument();
  });

  it('goes straight to the address when extension and helper are ready', async () => {
    ext = fakeExtension({ ping: () => ready });
    const { user, client } = await renderApp('/mail/connect');
    await waitFor(() => expect(client.getQueryData(['mail-helper'])).toStrictEqual(ready));
    await user.click(screen.getByRole('button', { name: 'Начать' }));
    await heading('Адрес почты');
    expect(screen.getByText('Шаг 3 из 4')).toBeInTheDocument();
  });

  it('checks the address and explains unsupported providers', async () => {
    ext = fakeExtension({ ping: () => ready });
    const { user, client } = await renderApp('/mail/connect');
    await waitFor(() => expect(client.getQueryData(['mail-helper'])).toStrictEqual(ready));
    await user.click(screen.getByRole('button', { name: 'Начать' }));
    const field = await screen.findByLabelText('Адрес почты');
    await user.type(field, 'test.person@');
    expect(screen.getByText('Похоже, в адресе опечатка')).toBeInTheDocument();
    expect(button('Продолжить')).toBeDisabled();
    await user.type(field, 'outlook.com');
    expect(
      screen.getByText(/Outlook и Hotmail не пускают программы по паролю/),
    ).toBeInTheDocument();
    expect(button('Продолжить')).toBeDisabled();
    await user.clear(field);
    await user.type(field, 'test.person@company.example');
    expect(
      screen.getByText('Эту почту Callback не знает. Укажите её сервер IMAP.'),
    ).toBeInTheDocument();
    expect(button('Продолжить')).toBeEnabled();
    await user.click(button('Назад'));
    await heading('Помощник для почты');
  });

  it('shows the server answer when login fails, then connects', async () => {
    ext = fakeExtension({
      ping: () => ready,
      login: () => ({ error: 'auth', detail: 'Invalid credentials (Failure)' }),
    });
    const { user, client, router } = await renderApp('/mail/connect');
    await waitFor(() => expect(client.getQueryData(['mail-helper'])).toStrictEqual(ready));
    await user.click(screen.getByRole('button', { name: 'Начать' }));
    await user.type(await screen.findByLabelText('Адрес почты'), `${ADDRESS}{Enter}`);
    await heading('Пароль приложения');
    expect(screen.getByText('Шаг 4 из 4')).toBeInTheDocument();
    expect(screen.getByText('Включите двухэтапную проверку')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Безопасность аккаунта' })).toHaveAttribute(
      'href',
      'https://myaccount.google.com/signinoptions/twosv',
    );
    expect(screen.getByRole('link', { name: 'Пароли приложений' })).toHaveAttribute(
      'href',
      'https://myaccount.google.com/apppasswords',
    );
    expect(screen.getByLabelText('Адрес почты')).toHaveValue(ADDRESS);
    expect(button('Подключить')).toBeDisabled();
    await user.type(screen.getByLabelText('Пароль приложения'), 'abcd efgh ijkl mnop');
    await user.click(button('Подключить'));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(
      'Почта не приняла адрес или пароль. Нужен пароль приложения, и в почте должен быть включён доступ по IMAP. Ответ сервера: «Invalid credentials (Failure)»',
    );
    expect(ext.calls.find((c) => c.type === 'login')).toMatchObject({
      address: ADDRESS,
      password: 'abcdefghijklmnop',
    });
    expect(mailStore.get().status).toBe('none');
    await user.type(screen.getByLabelText('Пароль приложения'), 'q');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    ext.handle('login', (req) => ({ ok: true, address: req.address, host: 'imap.gmail.com' }));
    await user.click(button('Подключить'));
    await heading('Почта подключена');
    expect(mailStore.get()).toMatchObject({
      status: 'connected',
      address: ADDRESS,
      history: 'none',
    });
    await user.click(screen.getByRole('link', { name: 'Позже' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/today'));
  });

  it('keeps the password as typed for Rambler and opens collecting from the done step', async () => {
    ext = fakeExtension({
      ping: () => ready,
      login: (req) => ({ ok: true, address: req.address, host: 'imap.rambler.ru' }),
    });
    const { user, client, router } = await renderApp('/mail/connect');
    await waitFor(() => expect(client.getQueryData(['mail-helper'])).toStrictEqual(ready));
    await user.click(screen.getByRole('button', { name: 'Начать' }));
    await user.type(await screen.findByLabelText('Адрес почты'), 'test.person@rambler.ru{Enter}');
    await heading('Пароль от почты');
    await user.type(screen.getByLabelText('Пароль от почты'), 'pass word');
    await user.click(button('Подключить'));
    await heading('Почта подключена');
    expect(ext.calls.find((c) => c.type === 'login')).toMatchObject({ password: 'pass word' });
    expect(ext.calls.find((c) => c.type === 'login')).not.toHaveProperty('host');
    ext.handle('fetch', async () => new Promise(() => {}));
    await user.click(button('Собрать отклики'));
    await waitFor(() => expect(router.state.location.pathname).toBe('/mail/collect'));
  });

  it('needs the IMAP server for an unknown provider', async () => {
    ext = fakeExtension({
      ping: () => ready,
      login: (req) => ({ ok: true, address: req.address, host: req.host }),
    });
    const { user, client } = await renderApp('/mail/connect');
    await waitFor(() => expect(client.getQueryData(['mail-helper'])).toStrictEqual(ready));
    await user.click(screen.getByRole('button', { name: 'Начать' }));
    await user.type(
      await screen.findByLabelText('Адрес почты'),
      'test.person@company.example{Enter}',
    );
    await heading('Пароль приложения');
    expect(screen.getByText('Найдите сервер IMAP')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Пароль приложения'), PASSWORD);
    expect(button('Подключить')).toBeDisabled();
    await user.type(screen.getByLabelText('Сервер IMAP'), ' imap.company.example ');
    await user.click(button('Подключить'));
    await heading('Почта подключена');
    expect(ext.calls.find((c) => c.type === 'login')).toMatchObject({
      password: PASSWORD,
      host: 'imap.company.example',
    });
  });

  it('shows the error alone when the server sent no detail', async () => {
    ext = fakeExtension({ ping: () => ready, login: () => ({ error: 'connect' }) });
    const { user, client } = await renderApp('/mail/connect');
    await waitFor(() => expect(client.getQueryData(['mail-helper'])).toStrictEqual(ready));
    await user.click(screen.getByRole('button', { name: 'Начать' }));
    await user.type(await screen.findByLabelText('Адрес почты'), `${ADDRESS}{Enter}`);
    await user.type(await screen.findByLabelText('Пароль приложения'), PASSWORD);
    await user.click(button('Подключить'));
    await expect(screen.findByRole('alert')).resolves.toHaveTextContent(
      'Не получилось связаться с почтовым сервером. Проверьте интернет и адрес сервера.',
    );
    expect(screen.getByRole('alert')).not.toHaveTextContent('Ответ сервера');
  });

  it('tells when mail is already connected', async () => {
    mailStore.set({ status: 'connected', address: ADDRESS, lastCheck: '', history: 'done' });
    await renderApp('/mail/connect');
    await expect(
      screen.findByText(`Почта ${ADDRESS} уже подключена.`),
    ).resolves.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Настройки почты' })).toBeInTheDocument();
  });

  it('offers to collect when history is not read yet and prefills the address', async () => {
    mailStore.set({ status: 'connected', address: ADDRESS, lastCheck: '', history: 'partial' });
    ext = fakeExtension({ ping: () => ready });
    const { user, client } = await renderApp('/mail/connect');
    await expect(
      screen.findByText(`Почта ${ADDRESS} подключена, но письма за 3 месяца ещё не разобраны.`),
    ).resolves.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Собрать отклики' })).toBeInTheDocument();
    await waitFor(() => expect(client.getQueryData(['mail-helper'])).toStrictEqual(ready));
    await user.click(screen.getByRole('button', { name: 'Начать' }));
    await expect(screen.findByLabelText('Адрес почты')).resolves.toHaveValue(ADDRESS);
  });
});
