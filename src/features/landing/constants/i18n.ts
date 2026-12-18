import type { Messages } from '@/shared/i18n';

export const landingI18n: Messages = {
  ns: 'landing',
  ru: {
    nav: { label: 'Разделы сайта', features: 'Возможности', plans: 'Тарифы', help: 'Помощь' },
    open: 'Открыть Callback',
    ext: 'Добавить расширение',
    hero: 'Отклики под контролем',
    lead: 'Callback адаптирует резюме под вакансию по реальному опыту и сам следит за ответами в почте.',
    check: 'Проверить резюме бесплатно, без регистрации',
    note: 'Без регистрации. Данные хранятся в вашем браузере.',
    features: [
      {
        icon: 'doc',
        t: 'Резюме по фактам',
        s: 'Сравнивает резюме с вакансией, задаёт вопросы и переписывает только то, что у вас правда было.',
      },
      {
        icon: 'mail',
        t: 'Ответы сами',
        s: 'Читает письма работодателей и обновляет статусы. Письма никуда не отправляет.',
      },
      {
        icon: 'calendar',
        t: 'Собеседования',
        s: 'Дата, время и ссылка на встречу появляются сразу, как пришло приглашение.',
      },
    ],
    preview: 'Как выглядит Callback',
    safari:
      'В этом браузере Callback работает без расширения: статусы обновляются, только пока открыта вкладка.',
    ok: 'Понятно',
    phone:
      'На телефоне Callback работает так же, но данные хранятся отдельно от компьютера: перенести их можно резервной копией. Расширение и проверка почты в фоне доступны в Chrome на компьютере.',
    down: {
      title: 'Callback сейчас не открывается',
      text: 'Сайт недоступен. Ваши данные хранятся в браузере и никуда не делись.',
    },
    letters: {
      title: 'Письма Callback',
      from: 'Callback',
      code: 'Код входа',
      codeTitle: 'Код для входа в Callback',
      codeText: 'Код действует 10 минут. Если вы не входили, просто удалите письмо.',
      receipt: 'Чек',
      receiptTitle: 'Оплата прошла',
      receiptItem: 'Callback Pro, месяц',
      receiptText: 'Платёж 48213 от {{date}}. Отменить подписку можно в Настройках в один клик.',
      deleted: 'Данные удалены',
      deletedTitle: 'Аккаунт и данные удалены',
      deletedText:
        'Удалили аккаунт, подписку и доступ к почте. Данные в браузере удалены на этом устройстве.',
      demo: 'Так выглядят письма, которые Callback отправляет на вашу почту.',
    },
  },
  en: {
    nav: { label: 'Site sections', features: 'Features', plans: 'Plans', help: 'Help' },
    open: 'Open Callback',
    ext: 'Add extension',
    hero: 'Applications under control',
    lead: 'Callback adapts your resume to a job using only your real experience and watches your mail for replies.',
    check: 'Check your resume for free, no sign-up',
    note: 'No sign-up. Your data stays in your browser.',
    features: [
      {
        icon: 'doc',
        t: 'Resume by the facts',
        s: 'Compares your resume with the job, asks questions and rewrites only what you actually did.',
      },
      {
        icon: 'mail',
        t: 'Replies by themselves',
        s: 'Reads employer emails and updates statuses. Never sends emails.',
      },
      {
        icon: 'calendar',
        t: 'Interviews',
        s: 'Date, time and meeting link appear as soon as the invitation arrives.',
      },
    ],
    preview: 'What Callback looks like',
    safari:
      'In this browser Callback works without the extension: statuses update only while the tab is open.',
    ok: 'Got it',
    phone:
      'Callback works the same on your phone, but its data is kept apart from your computer: move it with a backup. The extension and background mail checks are in Chrome on a computer.',
    down: {
      title: 'Callback won’t open right now',
      text: 'The site is down. Your data is stored in the browser and is safe.',
    },
    letters: {
      title: 'Callback emails',
      from: 'Callback',
      code: 'Sign-in code',
      codeTitle: 'Your Callback sign-in code',
      codeText: 'The code is valid for 10 minutes. If you didn’t sign in, just delete this email.',
      receipt: 'Receipt',
      receiptTitle: 'Payment done',
      receiptItem: 'Callback Pro, monthly',
      receiptText: 'Payment 48213 on {{date}}. Cancel any time in Settings with one click.',
      deleted: 'Data deleted',
      deletedTitle: 'Account and data deleted',
      deletedText:
        'We deleted the account, subscription and mail access. Browser data is deleted on this device.',
      demo: 'This is what the emails Callback sends to you look like.',
    },
  },
};
