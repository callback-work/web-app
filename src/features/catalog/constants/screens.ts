import type { DemoState } from '@/shared/lib/demo';
import type { MailStatus } from '@/features/mail/model/store';

export interface ScreenState {
  ru: string;
  en: string;
  to?: string;
  search?: Record<string, unknown>;
  demo?: Partial<DemoState> & { mail?: MailStatus };
}
export interface ScreenLink {
  id: string;
  ru: string;
  en: string;
  to: string;
  search?: Record<string, unknown>;
  states?: ScreenState[];
}
export interface ScreenGroup {
  ru: string;
  en: string;
  items: ScreenLink[];
}

const empty: ScreenState = { ru: 'Пусто', en: 'Empty', demo: { screen: 'empty' } };
const loading: ScreenState = { ru: 'Загрузка', en: 'Loading', demo: { screen: 'loading' } };
const error: ScreenState = { ru: 'Ошибка', en: 'Error', demo: { screen: 'error' } };
const offline: ScreenState = { ru: 'Нет сети', en: 'Offline', demo: { screen: 'offline' } };

export const SCREENS: ScreenGroup[] = [
  {
    ru: 'Вне приложения',
    en: 'Outside the app',
    items: [
      {
        id: 'W-01',
        ru: 'Лендинг и вход',
        en: 'Landing and entry',
        to: '/welcome',
        states: [{ ru: 'Сайт недоступен', en: 'Site down', search: { state: 'down' } }],
      },
      {
        id: 'W-02',
        ru: 'Страница оплаты',
        en: 'Payment page',
        to: '/pay',
        states: [{ ru: 'Оплата прошла', en: 'Paid', to: '/settings/plan', search: { paid: true } }],
      },
      { id: 'W-03', ru: 'Письма Callback', en: 'Callback emails', to: '/letters' },
    ],
  },
  {
    ru: 'Оболочка',
    en: 'Shell',
    items: [
      {
        id: 'S-01',
        ru: 'Оболочка и боковая панель',
        en: 'Shell and sidebar',
        to: '/today',
        states: [{ ru: 'Нет сети', en: 'Offline', demo: { screen: 'offline' } }],
      },
      {
        id: 'S-02',
        ru: 'Палитра команд',
        en: 'Command palette',
        to: '/today',
        search: { palette: true },
      },
      {
        id: 'S-03',
        ru: 'Значок вкладки и иконка расширения',
        en: 'Tab badge and extension icon',
        to: '/extension',
        search: { sc: 'icon' },
      },
      {
        id: 'S-04',
        ru: 'Уведомления',
        en: 'Notifications',
        to: '/extension',
        search: { sc: 'notify' },
      },
      { id: 'S-05', ru: 'Настройки', en: 'Settings', to: '/settings/mail' },
      {
        id: 'S-06',
        ru: 'Данных в этом браузере нет',
        en: 'No data in this browser',
        to: '/no-data',
      },
      { id: 'S-07', ru: 'Строки состояния', en: 'Status lines', to: '/status-lines' },
      { id: 'S-08', ru: 'Оформление', en: 'Appearance', to: '/settings/appearance' },
    ],
  },
  {
    ru: 'Первый запуск',
    en: 'First run',
    items: [
      {
        id: 'O-01',
        ru: '«С чего начнём?»',
        en: 'Where do we start',
        to: '/start',
        states: [
          { ru: 'Восстановить из копии', en: 'Restore', search: { restore: true } },
          offline,
        ],
      },
      {
        id: 'O-02',
        ru: 'Согласие на обработку данных',
        en: 'Data consent',
        to: '/start',
        search: { consent: true },
      },
      { id: 'O-03', ru: 'Режим примера', en: 'Example mode', to: '/start' },
      {
        id: 'O-04',
        ru: 'Предложение расширения',
        en: 'Extension tip',
        to: '/today',
        states: [{ ru: 'Расширения нет', en: 'No extension', demo: { extension: false } }],
      },
    ],
  },
  {
    ru: 'Почта',
    en: 'Mail',
    items: [
      { id: 'M-01', ru: 'Подключение почты', en: 'Connect mail', to: '/mail/connect' },
      {
        id: 'M-03',
        ru: 'Фоновая проверка в расширении',
        en: 'Background check',
        to: '/extension',
        search: { sc: 'background' },
        states: [{ ru: 'Доступ истёк', en: 'Expired', demo: { mail: 'expired' } }],
      },
      { id: 'M-05', ru: 'Сбор истории откликов', en: 'History collection', to: '/mail/collect' },
      { id: 'M-06', ru: '«Проверьте письма»', en: 'Check emails', to: '/mail/review' },
      {
        id: 'N-01',
        ru: 'Настройки: Почта',
        en: 'Settings: Mail',
        to: '/settings/mail',
        states: [
          { ru: 'Не подключена', en: 'Not connected', demo: { mail: 'none' } },
          { ru: 'Доступ истёк', en: 'Expired', demo: { mail: 'expired' } },
        ],
      },
    ],
  },
  {
    ru: 'Резюме и профиль',
    en: 'Resumes and profile',
    items: [
      { id: 'R-01', ru: 'Мои резюме', en: 'My resumes', to: '/resumes', states: [empty, loading] },
      {
        id: 'R-02',
        ru: 'Добавить резюме',
        en: 'Add resume',
        to: '/resumes',
        search: { add: true },
      },
      {
        id: 'R-03',
        ru: 'Разбор резюме на проверку',
        en: 'Resume parse review',
        to: '/resumes/r-main',
        states: [{ ru: 'Загрузка', en: 'Loading', search: { parsed: true } }],
      },
      {
        id: 'R-04',
        ru: 'Советы для «Умного поиска» hh',
        en: 'hh smart search tips',
        to: '/resumes',
        states: [{ ru: 'Резюме с hh нет', en: 'No hh resume', demo: { extension: false } }],
      },
      { id: 'P-01', ru: 'Профиль поиска', en: 'Search profile', to: '/settings/profile' },
      {
        id: 'P-02',
        ru: 'Настройка автопоиска hh',
        en: 'hh autosearch setup',
        to: '/profile/autosearch',
      },
    ],
  },
  {
    ru: 'Вакансии и адаптация',
    en: 'Jobs and adaptation',
    items: [
      {
        id: 'V-01',
        ru: 'Вакансии',
        en: 'Jobs',
        to: '/vacancies',
        states: [
          empty,
          loading,
          error,
          offline,
          { ru: 'Фильтр пуст', en: 'Empty filter', search: { filter: 'prep' } },
        ],
      },
      {
        id: 'V-02',
        ru: 'Добавить вакансию',
        en: 'Add a job',
        to: '/vacancies',
        search: { add: true },
        states: [
          {
            ru: 'Не вакансия',
            en: 'Not a job',
            search: { add: true, url: 'https://career.alfalab.ru/jobs' },
          },
        ],
      },
      {
        id: 'V-03',
        ru: 'Разбор вакансии',
        en: 'Job analysis',
        to: '/vacancies/v-alfa',
        states: [
          { ru: 'Модель недоступна', en: 'Model down', demo: { screen: 'offline' } },
          {
            ru: 'Нет резюме',
            en: 'No resume',
            to: '/vacancies/v-alfa',
            demo: { screen: 'normal' },
          },
        ],
      },
      {
        id: 'A-01',
        ru: 'Адаптация: вакансия',
        en: 'Adaptation: job',
        to: '/adapt/v-alfa',
        states: [
          { ru: 'Лимит', en: 'Limit', search: { state: 'limit' } },
          { ru: 'Версия уже есть', en: 'Exists', search: { state: 'exists' } },
          offline,
        ],
      },
      {
        id: 'A-02',
        ru: 'Адаптация: вопросы',
        en: 'Adaptation: questions',
        to: '/adapt/v-alfa/questions',
      },
      {
        id: 'A-03',
        ru: 'Адаптация: генерация',
        en: 'Adaptation: generation',
        to: '/adapt/v-alfa/generate',
        states: [{ ru: 'Модель не ответила', en: 'Model failed', demo: { screen: 'error' } }],
      },
      {
        id: 'A-04',
        ru: 'Пакет отклика',
        en: 'Application package',
        to: '/adapt/v-alfa/package',
        states: [{ ru: 'Вакансия закрылась', en: 'Job closed', search: { state: 'closed' } }],
      },
      {
        id: 'A-05',
        ru: 'Экспорт и «Я откликнулся»',
        en: 'Export and “I applied”',
        to: '/adapt/v-alfa/package',
        search: { export: true },
      },
    ],
  },
  {
    ru: 'Трекер',
    en: 'Tracker',
    items: [
      {
        id: 'T-01',
        ru: 'Трекер',
        en: 'Tracker',
        to: '/tracker',
        states: [
          empty,
          loading,
          { ru: 'Почта не подключена', en: 'No mail', demo: { mail: 'none' } },
        ],
      },
      { id: 'T-02', ru: 'Карточка отклика', en: 'Application card', to: '/tracker/fintech' },
      { id: 'T-03', ru: 'Смена статуса', en: 'Change status', to: '/tracker/vostok' },
      {
        id: 'T-04',
        ru: 'Добавить отклик вручную',
        en: 'Add application',
        to: '/tracker',
        search: { add: true },
      },
      {
        id: 'T-05',
        ru: 'Архив',
        en: 'Archive',
        to: '/tracker',
        search: { tab: 'archive' },
        states: [
          { ru: 'Пусто', en: 'Empty', search: { tab: 'archive' }, demo: { screen: 'empty' } },
        ],
      },
      { id: 'T-06', ru: 'Статистика', en: 'Stats', to: '/stats', states: [empty] },
    ],
  },
  {
    ru: 'Сегодня и события',
    en: 'Today and events',
    items: [
      {
        id: 'D-01',
        ru: 'Сегодня',
        en: 'Today',
        to: '/today',
        states: [loading, error, { ru: 'Первый день', en: 'First day', demo: { screen: 'empty' } }],
      },
      { id: 'D-02', ru: '«Почему?» у дела', en: 'Task “Why?”', to: '/today' },
      { id: 'D-03', ru: 'Итоги недели и план', en: 'Weekly summary', to: '/week', states: [empty] },
      {
        id: 'D-04',
        ru: 'Пауза поиска',
        en: 'Pause the search',
        to: '/today',
        search: { pause: true },
      },
      { id: 'E-01', ru: 'Черновик письма о тишине', en: 'Follow-up draft', to: '/tracker/birzha' },
      { id: 'E-02', ru: 'Баннер приглашения', en: 'Invitation banner', to: '/tracker/pixel' },
      {
        id: 'E-03',
        ru: 'Подготовка к собеседованию',
        en: 'Interview prep',
        to: '/prep/pixel',
        states: [{ ru: 'Модель недоступна', en: 'Model down', demo: { screen: 'error' } }],
      },
      {
        id: 'E-04',
        ru: '«Пригласили» и «Как прошло?»',
        en: 'Invited and How did it go',
        to: '/tracker/techno',
      },
      { id: 'E-05', ru: 'Тестовое задание', en: 'Test task', to: '/tracker/cloud' },
      { id: 'E-06', ru: 'Отказ', en: 'Rejection', to: '/tracker/city' },
      { id: 'E-07', ru: 'Оффер', en: 'Offer', to: '/tracker/lab' },
      {
        id: 'E-08',
        ru: 'Завершение поиска',
        en: 'Search complete',
        to: '/finish',
        search: { company: 'Лаборатория Т' },
      },
    ],
  },
  {
    ru: 'Оплата и модели',
    en: 'Payment and models',
    items: [
      { id: 'B-01', ru: 'Тарифы', en: 'Plans', to: '/plans', states: [offline] },
      { id: 'B-02', ru: 'Вход по коду', en: 'Code sign-in', to: '/plans', search: { login: true } },
      {
        id: 'B-03',
        ru: 'Тариф и аккаунт',
        en: 'Plan and account',
        to: '/settings/plan',
        states: [
          { ru: 'Бесплатный', en: 'Free', demo: { plan: 'free' } },
          { ru: 'Сервер лицензий', en: 'License server', demo: { screen: 'error', plan: 'pro' } },
        ],
      },
      { id: 'B-04', ru: 'Модели', en: 'Models', to: '/settings/models' },
      {
        id: 'B-05',
        ru: 'Добавить ключ',
        en: 'Add key',
        to: '/settings/models',
        search: { addKey: true },
      },
      {
        id: 'B-06',
        ru: 'Модель на компьютере',
        en: 'Local model',
        to: '/settings/models',
        search: { local: true },
      },
    ],
  },
  {
    ru: 'Данные и помощь',
    en: 'Data and help',
    items: [
      { id: 'X-01', ru: 'Данные и приватность', en: 'Data and privacy', to: '/settings/privacy' },
      {
        id: 'X-02',
        ru: 'Журнал отправок',
        en: 'Outgoing log',
        to: '/settings/privacy/log',
        states: [empty],
      },
      {
        id: 'X-03',
        ru: 'Резервная копия',
        en: 'Backup',
        to: '/settings/privacy',
        search: { backup: 'save' },
        states: [{ ru: 'Восстановить', en: 'Restore', search: { backup: 'restore' } }],
      },
      {
        id: 'X-04',
        ru: 'Удаление всего',
        en: 'Delete everything',
        to: '/settings/privacy',
        search: { delete: true },
      },
      { id: 'X-05', ru: 'Согласие на статистику', en: 'Stats consent', to: '/settings/privacy' },
      {
        id: 'H-01',
        ru: 'Помощь',
        en: 'Help',
        to: '/help',
        states: [
          { ru: 'Ничего не нашлось', en: 'Nothing found', search: { q: 'перенос на телефон' } },
        ],
      },
      {
        id: 'H-02',
        ru: 'Написать в поддержку',
        en: 'Contact support',
        to: '/help',
        search: { support: true },
        states: [
          { ru: 'Нет сети', en: 'Offline', search: { support: true }, demo: { screen: 'offline' } },
        ],
      },
      {
        id: 'H-03',
        ru: 'О программе и новая версия',
        en: 'About and new version',
        to: '/settings/about',
        states: [
          { ru: 'Новая версия', en: 'New version', demo: { newVersion: true } },
          { ru: 'Обновите расширение', en: 'Update extension', demo: { extension: false } },
        ],
      },
      {
        id: 'N-02',
        ru: 'Настройки: уведомления',
        en: 'Settings: notifications',
        to: '/settings/notifications',
      },
    ],
  },
  {
    ru: 'Расширение',
    en: 'Extension',
    items: [
      {
        id: 'EXT-01',
        ru: 'Карточка вакансии',
        en: 'Job card',
        to: '/extension',
        search: { sc: 'vacancy' },
        states: [
          { ru: 'Не вакансия', en: 'Not a job', search: { sc: 'notVacancy' } },
          { ru: 'Уже сохранена', en: 'Saved', search: { sc: 'saved' } },
        ],
      },
      {
        id: 'EXT-02',
        ru: 'Захват резюме с hh',
        en: 'hh resume capture',
        to: '/extension',
        search: { sc: 'resume' },
        states: [{ ru: 'Скрыто', en: 'Hidden', search: { sc: 'hidden' } }],
      },
      {
        id: 'EXT-03',
        ru: 'Помощник вставки в поля hh',
        en: 'hh field helper',
        to: '/extension',
        search: { sc: 'insert' },
      },
      {
        id: 'EXT-04',
        ru: 'Подсветка свежих вакансий',
        en: 'Fresh job marks',
        to: '/extension',
        search: { sc: 'marks' },
      },
      {
        id: 'EXT-05',
        ru: 'Захват страницы откликов hh',
        en: 'hh applications sync',
        to: '/extension',
        search: { sc: 'sync' },
      },
      {
        id: 'EXT-06',
        ru: 'Состояния расширения',
        en: 'Extension states',
        to: '/extension',
        search: { sc: 'states' },
      },
    ],
  },
];
