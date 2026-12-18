import type { Application, Resume, Vacancy } from '@/shared/model/types';
import { at } from '@/shared/lib/intl';
import type { OutEntry } from '@/features/privacy/model/outbox';

const ago = (days: number, h = 12, m = 0) => at(-days, h, m);

export function seedApplications(): Application[] {
  const a = (
    p: Partial<Application> & Pick<Application, 'id' | 'company' | 'title' | 'status'>,
  ): Application => ({
    city: 'Москва',
    source: 'hh',
    archived: false,
    history: [{ status: 'sent', at: ago(10), source: 'manual' }],
    ...p,
  });
  return [
    a({
      id: 'fintech',
      company: 'Финтех Плюс',
      title: 'Junior Product Analyst',
      status: 'invited',
      contact: 'Анна, HR',
      history: [
        { status: 'sent', at: ago(9, 11, 20), source: 'manual' },
        { status: 'viewed', at: ago(6, 16, 5), source: 'mail' },
        {
          status: 'invited',
          at: ago(0, 9, 40),
          source: 'mail',
          quote: 'Будем рады пообщаться. Удобно 9 или 10 декабря?',
        },
      ],
      next: { kind: 'choose_time', due: at(0, 20) },
      interview: { options: [at(5, 11), at(6, 15)], contact: 'Анна' },
      vacancyId: 'v-fintech',
    }),
    a({
      id: 'cloud',
      company: 'Облачные системы',
      title: 'Стажёр-аналитик',
      status: 'test_task',
      source: 'habr',
      history: [
        { status: 'sent', at: ago(8), source: 'manual' },
        {
          status: 'test_task',
          at: ago(2, 14),
          source: 'mail',
          quote: 'Пришлите решение до 7 декабря',
        },
      ],
      next: { kind: 'test', due: at(3, 23, 59) },
      testTask: {
        due: at(3, 23, 59),
        brief: 'SQL-запросы к базе заказов и короткий вывод в Excel',
      },
    }),
    a({
      id: 'vostok',
      company: 'Медиагруппа Восход',
      title: 'Junior Frontend',
      status: 'viewed',
      needsReview: true,
      history: [
        { status: 'sent', at: ago(11), source: 'manual' },
        {
          status: 'viewed',
          at: ago(1, 18),
          source: 'mail',
          quote: 'К сожалению, сейчас мы не готовы…',
        },
      ],
      next: { kind: 'confirm_reject' },
    }),
    a({
      id: 'pixel',
      company: 'Студия Пиксель',
      title: 'Junior UX-исследователь',
      status: 'interview',
      contact: 'Ольга',
      history: [
        { status: 'sent', at: ago(14), source: 'extension' },
        { status: 'viewed', at: ago(10), source: 'mail' },
        { status: 'invited', at: ago(3), source: 'mail' },
        { status: 'interview', at: ago(2), source: 'mail', quote: 'Ждём вас в среду в 15:00' },
      ],
      next: { kind: 'prepare', due: at(5, 15) },
      interview: { at: at(5, 15), link: 'https://telemost.yandex.ru/j/000000', contact: 'Ольга' },
    }),
    a({
      id: 'birzha',
      company: 'Биржа идей',
      title: 'Junior Product Manager',
      status: 'sent',
      history: [{ status: 'sent', at: ago(12), source: 'manual' }],
      next: { kind: 'remind' },
    }),
    a({
      id: 'techno',
      company: 'ТехноСклад',
      title: 'Аналитик данных, стажировка',
      status: 'viewed',
      history: [
        { status: 'sent', at: ago(4), source: 'manual' },
        { status: 'viewed', at: ago(1, 18, 40), source: 'mail', confidence: 0.72 },
      ],
      next: { kind: 'wait' },
    }),
    a({
      id: 'agro',
      company: 'Агро Цифра',
      title: 'Junior BI-аналитик',
      status: 'sent',
      source: 'site',
      history: [{ status: 'sent', at: ago(3), source: 'manual' }],
      next: { kind: 'wait' },
    }),
    a({
      id: 'north',
      company: 'Северный код',
      title: 'Junior QA-инженер',
      status: 'sent',
      history: [{ status: 'sent', at: ago(6), source: 'manual' }],
      next: { kind: 'wait' },
    }),
    a({
      id: 'tasks',
      company: 'Мир задач',
      title: 'Junior аналитик',
      status: 'sent',
      source: 'telegram',
      history: [{ status: 'sent', at: ago(1), source: 'manual' }],
      next: { kind: 'wait' },
    }),
    a({
      id: 'vostok-old',
      company: 'Медиагруппа Восход',
      title: 'Junior Frontend',
      status: 'rejected',
      archived: true,
      archiveNote: '«Пока мы не готовы двигаться дальше по этой позиции»',
      history: [
        { status: 'sent', at: ago(20), source: 'manual' },
        { status: 'rejected', at: ago(1), source: 'mail' },
      ],
    }),
    a({
      id: 'lab',
      company: 'Лаборатория Т',
      title: 'Стажёр-аналитик',
      status: 'offer',
      archived: true,
      archiveNote: 'Вы отказались: выбрали другую стажировку',
      history: [
        { status: 'sent', at: ago(30), source: 'manual' },
        { status: 'offer', at: ago(7), source: 'mail' },
      ],
    }),
    a({
      id: 'city',
      company: 'Город Сервис',
      title: 'Junior Product Analyst',
      status: 'rejected',
      archived: true,
      archiveNote: 'Без объяснения причин',
      history: [
        { status: 'sent', at: ago(25), source: 'manual' },
        { status: 'rejected', at: ago(12), source: 'mail' },
      ],
    }),
    a({
      id: 'bank',
      company: 'Новый банк',
      title: 'Аналитик, стажировка',
      status: 'rejected',
      archived: true,
      archiveNote: 'После тестового задания',
      history: [
        { status: 'sent', at: ago(35), source: 'manual' },
        { status: 'test_task', at: ago(28), source: 'mail' },
        { status: 'rejected', at: ago(19), source: 'mail' },
      ],
    }),
    a({
      id: 'retail',
      company: 'Ритейл Медиа',
      title: 'Junior Data Analyst',
      status: 'closed',
      archived: true,
      archiveNote: 'Компания сняла вакансию',
      history: [
        { status: 'sent', at: ago(40), source: 'manual' },
        { status: 'closed', at: ago(22), source: 'manual' },
      ],
    }),
    a({
      id: 'delta',
      company: 'Дельта Код',
      title: 'Junior QA-инженер',
      status: 'rejected',
      archived: true,
      archiveNote: 'Без объяснения причин',
      history: [
        { status: 'sent', at: ago(45), source: 'manual' },
        { status: 'rejected', at: ago(28), source: 'mail' },
      ],
    }),
  ];
}

export function seedVacancies(): Vacancy[] {
  return [
    {
      id: 'v-alfa',
      company: 'Альфа Лаб',
      title: 'Junior Data Analyst',
      city: 'Москва',
      format: 'hybrid',
      salaryFrom: 90_000,
      source: 'hh',
      url: 'https://hh.ru/vacancy/000001',
      score: 86,
      savedAt: ago(0, 10),
      postedAt: ago(0, 9, 40),
      saved: true,
      matched: ['SQL', 'Python', 'Excel', 'Power BI', 'Отчёты для бизнеса'],
      gaps: [
        { text: 'A/B тесты' },
        { text: 'Tableau' },
        { text: 'SQL на продвинутом уровне: оконные функции' },
      ],
      requirements: [
        'SQL на продвинутом уровне',
        'Python: pandas',
        'Опыт A/B тестов',
        'Power BI или Tableau',
      ],
      duties: [
        'Готовить отчёты для команд продукта',
        'Считать эксперименты',
        'Искать точки роста в данных',
      ],
    },
    {
      id: 'v-fintech',
      company: 'Финтех Плюс',
      title: 'Junior Product Analyst',
      city: 'Москва',
      format: 'office',
      salaryFrom: 80_000,
      salaryTo: 110_000,
      source: 'hh',
      score: 78,
      savedAt: ago(10),
      postedAt: ago(12),
      applicationId: 'fintech',
      matched: ['SQL', 'Excel', 'Продуктовые метрики'],
      gaps: [{ text: 'Amplitude' }],
      requirements: ['SQL', 'Продуктовые метрики', 'Amplitude'],
      duties: ['Считать воронки', 'Готовить дашборды'],
    },
    {
      id: 'v-delta',
      company: 'Дельта Код',
      title: 'Аналитик данных',
      city: 'Санкт-Петербург',
      format: 'remote',
      salaryFrom: 70_000,
      source: 'habr',
      score: 64,
      savedAt: ago(2),
      postedAt: ago(3),
      matched: ['SQL', 'Python'],
      gaps: [{ text: 'Стаж от 1 года', critical: true }, { text: 'ClickHouse' }],
      requirements: ['Стаж от 1 года', 'SQL', 'ClickHouse'],
      duties: ['Поддерживать витрины данных'],
    },
    {
      id: 'v-north',
      company: 'Северный код',
      title: 'Junior BI-аналитик',
      city: 'Москва',
      format: 'hybrid',
      salaryTo: 95_000,
      source: 'site',
      score: 71,
      savedAt: ago(4),
      postedAt: ago(5),
      saved: true,
      matched: ['Power BI', 'Excel', 'SQL'],
      gaps: [{ text: 'DAX' }],
      requirements: ['Power BI', 'DAX', 'SQL'],
      duties: ['Строить отчёты в Power BI'],
    },
    {
      id: 'v-ozero',
      company: 'Озеро данных',
      title: 'Стажёр-аналитик',
      city: 'Казань',
      format: 'remote',
      source: 'telegram',
      score: 58,
      savedAt: ago(6),
      postedAt: ago(9),
      closed: true,
      matched: ['Excel'],
      gaps: [{ text: 'Python' }, { text: 'Статистика' }],
      requirements: ['Python', 'Статистика', 'Excel'],
      duties: ['Помогать с исследованиями'],
    },
  ];
}

export function seedResumes(): Resume[] {
  return [
    {
      id: 'r-main',
      title: 'Аналитик данных',
      fileName: 'Резюме_Додонов.pdf',
      updatedAt: ago(3),
      main: true,
      name: 'Вячеслав Додонов',
      role: 'Junior аналитик данных',
      city: 'Москва',
      email: 'v.dodonov@mail.ru',
      experience: [
        {
          company: 'Ритейл Медиа',
          role: 'Аналитик-стажёр',
          from: '2025-06-01',
          to: '2025-08-31',
          bullets: [
            'Писал запросы к базе',
            'Собирал еженедельные отчёты в Power BI для отдела закупок',
          ],
        },
        {
          company: 'Учебный проект',
          role: 'Аналитик',
          from: '2025-02-01',
          to: '2025-05-31',
          bullets: ['Считал A/B тест для лендинга: 2 группы по 5 000 человек'],
        },
      ],
      skills: ['SQL', 'Python', 'pandas', 'Power BI', 'Excel', 'Статистика'],
      education: 'НИУ ВШЭ, прикладная математика, 2026',
      doubts: [
        'Даты стажировки: «лето 2025» прочитали как с июня по август',
        'Телефон в необычном формате',
      ],
    },
    {
      id: 'r-product',
      title: 'Продуктовый аналитик',
      fileName: 'CV_product.docx',
      updatedAt: ago(15),
      main: false,
      name: 'Вячеслав Додонов',
      role: 'Junior Product Analyst',
      city: 'Москва',
      email: 'v.dodonov@mail.ru',
      experience: [
        {
          company: 'Ритейл Медиа',
          role: 'Аналитик-стажёр',
          from: '2025-06-01',
          to: '2025-08-31',
          bullets: ['Считал воронку заказов'],
        },
      ],
      skills: ['SQL', 'Amplitude', 'Excel'],
      education: 'НИУ ВШЭ, прикладная математика, 2026',
      doubts: [],
    },
  ];
}

const DAY = 86_400_000;
const msAgo = (ms: number) => new Date(Date.now() - ms).toISOString();

const OUTBOX: OutEntry[] = [
  {
    id: 's1',
    at: msAgo(2 * 3_600_000),
    kind: 'adapt',
    to: { name: 'Anthropic', model: 'Claude Haiku 5.5', via: 'callback' },
    removed: ['name', 'email', 'phone'],
    vars: { company: 'Альфа Лаб' },
    sent: 'Резюме: Аналитик данных. Опыт: Сбор и визуализация метрик продукта в Power BI… Навыки: SQL, Python, Power BI. Вакансия Альфа Лаб: Junior Data Analyst…',
  },
  {
    id: 's3',
    at: msAgo(DAY + 4 * 3_600_000),
    kind: 'analyze',
    to: { name: 'Anthropic', model: 'Claude Haiku 5.5', via: 'callback' },
    removed: [],
    vars: { company: 'Северный код' },
    sent: 'Вакансия Северный код: Аналитик данных. Требования: SQL, Python, A/B-тесты…',
  },
  {
    id: 's4',
    at: msAgo(DAY + 9 * 3_600_000),
    kind: 'license',
    to: { name: 'Callback' },
    removed: [],
    sent: 'Идентификатор лицензии и тариф. Без данных поиска',
  },
];

const REVIEW = [
  {
    id: 'r1',
    company: 'Медиагруппа Восход',
    role: '',
    from: 'hr@mg-voskhod.ru',
    subject: 'Ваш отклик',
    date: msAgo(DAY),
    quote:
      '«Спасибо за интерес к компании. К сожалению, на данный момент мы не готовы пригласить вас на следующий этап»',
    status: 'rejected',
  },
  {
    id: 'r2',
    company: 'Агро Цифра',
    role: '',
    from: 'jobs@agro-cifra.ru',
    subject: 'Резюме получено',
    date: msAgo(2 * DAY),
    quote: '«Ваше резюме передано руководителю отдела. Мы вернёмся с ответом в течение недели»',
    status: 'viewed',
  },
  {
    id: 'r3',
    company: 'Северный код',
    role: '',
    from: 'no-reply@hh.ru',
    subject: 'Приглашение на интервью',
    date: msAgo(3 * 3_600_000),
    quote: '«Работодатель приглашает вас на интервью в среду. Подтвердите удобное время»',
    status: 'invited',
  },
];

export function seedStored(): Array<[string, unknown]> {
  return [
    [
      'profile',
      {
        roles: ['Аналитик данных', 'Продуктовый аналитик'],
        level: 'junior',
        cities: 'Москва',
        salary: 80_000,
        format: 'hybrid',
        pace: 'normal',
        stop: '',
        employers: ['Ритейл Медиа'],
        hideEmployers: true,
      },
    ],
    [
      'mail',
      {
        status: 'connected',
        address: 'v.dodonov@gmail.com',
        connectedAt: msAgo(16 * DAY),
        lastCheck: msAgo(40 * 60_000),
      },
    ],
    ['mail-review', { items: REVIEW }],
    ['outbox', { list: OUTBOX }],
  ];
}
