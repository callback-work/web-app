import type { Messages } from '@/shared/i18n';

export const onboardingI18n: Messages = {
  ns: 'onboarding',
  ru: {
    start: {
      title: 'С чего начнём?',
      mail: {
        title: 'Собрать отклики из почты',
        text: 'Callback найдёт отклики за 3 месяца и разложит их по статусам. Займёт пару минут.',
        tag: 'Рекомендуем',
        action: 'Подключить почту',
      },
      resume: {
        title: 'Адаптировать резюме',
        text: 'Добавьте резюме и вакансию, ответьте на пару вопросов и получите версию под эту вакансию.',
        action: 'Добавить резюме',
      },
      sample: 'Посмотреть на примере',
      restore: {
        title: 'Есть резервная копия?',
        text: 'В этом браузере данных Callback нет. Если раньше вы работали в другом браузере, восстановите их из файла копии.',
        action: 'Восстановить из копии',
      },
      offline: 'Нет сети. Почту подключим, когда сеть вернётся. Резюме и пример доступны.',
    },
    consent: {
      title: 'Перед началом',
      sub: 'Согласие на обработку персональных данных',
      points: [
        'Резюме, отклики и письма хранятся в вашем браузере, а не на нашем сервере',
        'Для адаптации текст резюме и вакансии отправляется модели ИИ. Контакты не отправляются',
        'Из писем сохраняются только компания, статус и дата собеседования',
      ],
      full: 'Полный текст согласия',
      accept: 'Принимаю и продолжаю',
      sample: 'Посмотреть на примере',
    },
    sample: { plaque: 'Это пример. Данные вымышленные', own: 'Начать со своими данными' },
    ext: {
      title: 'Добавьте расширение Callback',
      text: 'Вакансию с hh, Хабр Карьеры, SuperJob, LinkedIn, Indeed, из Telegram или с сайта компании можно сохранить одной кнопкой. Расширение сразу покажет примерную оценку по вашему резюме.',
      add: 'Добавить расширение',
      later: 'Не сейчас',
      noTitle: 'Расширение недоступно',
      noText:
        'В этом браузере расширения Chrome не работают. Вакансии можно добавлять в Callback ссылкой или текстом.',
      ok: 'Понятно',
    },
  },
  en: {
    start: {
      title: 'Where do we start?',
      mail: {
        title: 'Collect applications from mail',
        text: 'Callback finds 3 months of applications and sorts them by status. Takes a couple of minutes.',
        tag: 'Recommended',
        action: 'Connect mail',
      },
      resume: {
        title: 'Adapt a resume',
        text: 'Add a resume and a job, answer a couple of questions and get a version for that job.',
        action: 'Add resume',
      },
      sample: 'See an example',
      restore: {
        title: 'Have a backup?',
        text: 'There’s no Callback data in this browser. If you used another browser before, restore from a backup file.',
        action: 'Restore from backup',
      },
      offline: 'You’re offline. We’ll connect mail when you’re back. Resume and the example work.',
    },
    consent: {
      title: 'Before we start',
      sub: 'Consent to personal data processing',
      points: [
        'Resumes, applications and emails are stored in your browser, not on our server',
        'For adaptation, resume and job text is sent to an AI model. Contacts are not sent',
        'From emails we keep only the company, status and interview date',
      ],
      full: 'Full consent text',
      accept: 'Accept and continue',
      sample: 'See an example',
    },
    sample: { plaque: 'This is an example. The data is made up', own: 'Start with my data' },
    ext: {
      title: 'Add the Callback extension',
      text: 'Save a job from hh, Habr Career, SuperJob, LinkedIn, Indeed, Telegram or a company site with one click. The extension shows a rough score against your resume right away.',
      add: 'Add extension',
      later: 'Not now',
      noTitle: 'Extension unavailable',
      noText:
        'Chrome extensions don’t work in this browser. You can add jobs to Callback by link or text.',
      ok: 'Got it',
    },
  },
};
