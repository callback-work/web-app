import type { Messages } from '@/shared/i18n';

export const searchI18n: Messages = {
  ns: 'search',
  ru: {
    title: 'Поиск и команды',
    placeholder: 'Компания, вакансия или команда',
    groups: {
      actions: 'Действия',
      pages: 'Разделы',
      companies: 'Компании',
      applications: 'Отклики',
      vacancies: 'Вакансии',
    },
    actions: {
      addVacancy: 'Добавить вакансию',
      addApplication: 'Добавить отклик',
      addResume: 'Добавить резюме',
      pause: 'Поставить поиск на паузу',
      week: 'Итоги недели',
      support: 'Написать в поддержку',
    },
    empty: {
      title: 'Ничего не нашли',
      text: 'По запросу «{{q}}» нет откликов, вакансий и команд. Можно добавить вакансию по ссылке.',
      add: 'Добавить вакансию',
    },
    hints: '↑ ↓ выбрать · Enter открыть · Esc закрыть',
    count_one: '{{count}} результат',
    count_few: '{{count}} результата',
    count_many: '{{count}} результатов',
    count_other: '{{count}} результата',
  },
  en: {
    title: 'Search and commands',
    placeholder: 'Company, job or command',
    groups: {
      actions: 'Actions',
      pages: 'Sections',
      companies: 'Companies',
      applications: 'Applications',
      vacancies: 'Jobs',
    },
    actions: {
      addVacancy: 'Add a job',
      addApplication: 'Add application',
      addResume: 'Add resume',
      pause: 'Pause the search',
      week: 'Weekly summary',
      support: 'Contact support',
    },
    empty: {
      title: 'Nothing found',
      text: 'No applications, jobs or commands match “{{q}}”. You can add a job by link.',
      add: 'Add a job',
    },
    hints: '↑ ↓ select · Enter open · Esc close',
    count_one: '{{count}} result',
    count_other: '{{count}} results',
  },
};
