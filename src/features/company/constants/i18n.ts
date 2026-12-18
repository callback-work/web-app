import type { Messages } from '@/shared/i18n';

export const companyI18n: Messages = {
  ns: 'company',
  ru: {
    notFound: '{{company}}: ничего нет', notFoundText: 'В Callback нет ни вакансий, ни откликов, ни цели с этой компанией.', toVacancies: 'К вакансиям',
    sub: { target: 'В целях: {{tier}}', plain: 'Всё, что было с компанией' },
    menu: 'Ещё: {{company}}', open: 'Карточка компании',
    sum: {
      title: 'Коротко',
      nothing: 'Пока ничего не было: ни откликов, ни вакансий.',
      notYet_one: 'Вы ещё не откликались. В Callback {{count}} их вакансия.', notYet_few: 'Вы ещё не откликались. В Callback {{count}} их вакансии.', notYet_many: 'Вы ещё не откликались. В Callback {{count}} их вакансий.', notYet_other: 'Вы ещё не откликались. В Callback {{count}} их вакансии.',
      applied_one: 'Откликались {{count}} раз', applied_few: 'Откликались {{count}} раза', applied_many: 'Откликались {{count}} раз', applied_other: 'Откликались {{count}} раза',
      answered: ', ответили {{n}} из {{of}}, в среднем за {{days}}', answeredOne: ', ответили {{n}} из {{of}}, через {{days}}', silent: ', ответа пока не было',
      furthest: 'Дальше всего дошли до этапа «{{stage}}»', offer: ', есть оффер', reject: ', потом отказ', going: ', отклик ещё в работе',
      asked: 'На собеседовании спрашивали: {{list}}.',
    },
    kpi: { applied: 'Откликов', answered: 'Ответили', wait: 'Ответ обычно через', furthest: 'Дальше всего', of: '{{n}} из {{of}}' },
    history: {
      title: 'История', empty: 'Пока ничего не было.', all_one: 'Показать всё: {{count}}', all_other: 'Показать всё: {{count}}', less: 'Свернуть',
      debrief: 'Разбор собеседования: {{how}}', target: 'Добавили в цели: {{tier}}', message: 'Написали: {{name}}', reply: 'Ответ: {{name}}',
    },
    asks: {
      title: 'Что они просят',
      missing_one: '{{count}} требование не подтверждено ни резюме, ни карьерной памятью.', missing_few: '{{count}} требования не подтверждены ни резюме, ни карьерной памятью.', missing_many: '{{count}} требований не подтверждены ни резюме, ни карьерной памятью.', missing_other: '{{count}} требования не подтверждены ни резюме, ни карьерной памятью.',
      allBacked: 'Всё, что они просят, подтверждено вашими фактами.', toMemory: 'Рассказать об опыте',
    },
    target: {
      title: 'Цель', text: 'Добавьте компанию в цели, и здесь появятся люди внутри, личные сообщения и напоминание о следующем шаге.',
      add: 'Добавить в цели', added: 'Компания в целях', pro: 'Цели в Pro',
    },
    where: {
      title: 'Вакансии и отклики', job: '{{source}} · совпадение {{score}}%', app: 'Ваш отклик', archived: 'Ваш отклик, в архиве',
      none: 'Сейчас в Callback нет ни их вакансий, ни ваших откликов.', careers: 'Страница вакансий или канал',
    },
  },
  en: {
    notFound: '{{company}}: nothing here', notFoundText: 'Callback has no jobs, applications or target with this company.', toVacancies: 'To jobs',
    sub: { target: 'Target: {{tier}}', plain: 'Everything that happened with the company' },
    menu: 'More: {{company}}', open: 'Company card',
    sum: {
      title: 'In short',
      nothing: 'Nothing yet: no applications, no jobs.',
      notYet_one: 'You haven’t applied yet. Callback has {{count}} job from them.', notYet_other: 'You haven’t applied yet. Callback has {{count}} jobs from them.',
      applied_one: 'Applied {{count}} time', applied_other: 'Applied {{count}} times',
      answered: ', {{n}} of {{of}} answered, in {{days}} on average', answeredOne: ', {{n}} of {{of}} answered, after {{days}}', silent: ', no answer yet',
      furthest: 'Got as far as “{{stage}}”', offer: ', with an offer', reject: ', then a rejection', going: ', still in progress',
      asked: 'At the interview they asked: {{list}}.',
    },
    kpi: { applied: 'Applications', answered: 'Answered', wait: 'Usually answer in', furthest: 'Furthest stage', of: '{{n}} of {{of}}' },
    history: {
      title: 'History', empty: 'Nothing yet.', all_one: 'Show all: {{count}}', all_other: 'Show all: {{count}}', less: 'Show less',
      debrief: 'Interview debrief: {{how}}', target: 'Added to targets: {{tier}}', message: 'Wrote to {{name}}', reply: 'Reply from {{name}}',
    },
    asks: {
      title: 'What they ask for',
      missing_one: '{{count}} requirement isn’t backed by your resume or career memory.', missing_other: '{{count}} requirements aren’t backed by your resume or career memory.',
      allBacked: 'Everything they ask for is backed by your facts.', toMemory: 'Tell about your experience',
    },
    target: {
      title: 'Target', text: 'Add the company to targets to see people inside, personal messages and a next-step reminder here.',
      add: 'Add to targets', added: 'Company added to targets', pro: 'Targets are in Pro',
    },
    where: {
      title: 'Jobs and applications', job: '{{source}} · {{score}}% match', app: 'Your application', archived: 'Your application, archived',
      none: 'Callback has no jobs from them and no applications of yours now.', careers: 'Careers page or channel',
    },
  },
};
