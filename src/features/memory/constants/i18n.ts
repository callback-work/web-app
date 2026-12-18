import type { Messages } from '@/shared/i18n';

export const memoryI18n: Messages = {
  ns: 'memory',
  ru: {
    title: 'Карьерная память',
    sub_one: '{{count}} факт о вашем опыте', sub_few: '{{count}} факта о вашем опыте', sub_many: '{{count}} фактов о вашем опыте', sub_other: '{{count}} факта о вашем опыте',
    source: { all: 'Все', resume: 'Резюме', answer: 'Ответы', interview: 'Собеседования', own: 'Свои' },
    from: { resume: 'Резюме: {{origin}}', answer: 'Ответ при адаптации: {{origin}}', interview: 'Спрашивали на собеседовании: {{origin}}', own: 'Вы рассказали' },
    voice: 'голосом',
    remove: 'Удалить факт', removed: 'Факт удалён',
    skills: {
      title: 'Чем подтверждены навыки',
      text: 'Навыки, для которых есть хотя бы один факт. Из них Callback собирает резюме и подсказки к собеседованию.',
      bare: 'Просят в вакансиях, но фактов нет. Если опыт был, расскажите о нём здесь:',
    },
    list: {
      title: 'Факты', filter: 'Источник',
      empty: { all: 'Фактов пока нет', resume: 'В резюме нет строк опыта', answer: 'Ответов при адаптации пока нет', interview: 'Разборов собеседований пока нет', own: 'Вы ещё ничего не добавили' },
    },
    add: {
      title: 'Рассказать об опыте', label: 'Что было', ph: 'Например: настроил ежедневный отчёт по продажам в SQL, отдел перестал собирать его вручную',
      hint: 'Задача, что сделали вы, что получилось. Цифры только те, что можете объяснить.',
      listening: 'Слушаю…', proves: 'Подтверждает:', save: 'Сохранить факт', saved: 'Факт сохранён в карьерной памяти',
      voice: 'Рассказать голосом', stop: 'Остановить',
      noVoice: 'Этот браузер не распознаёт речь. Голосовой ввод работает в Chrome и Safari.',
      denied: 'Нет доступа к микрофону. Разрешите его в настройках сайта в браузере.', voiceError: 'Не удалось распознать речь. Попробуйте ещё раз.',
    },
  },
  en: {
    title: 'Career memory',
    sub_one: '{{count}} fact about your experience', sub_other: '{{count}} facts about your experience',
    source: { all: 'All', resume: 'Resume', answer: 'Answers', interview: 'Interviews', own: 'Yours' },
    from: { resume: 'Resume: {{origin}}', answer: 'Answer while tailoring: {{origin}}', interview: 'Asked at the interview: {{origin}}', own: 'You told us' },
    voice: 'by voice',
    remove: 'Delete fact', removed: 'Fact deleted',
    skills: {
      title: 'What backs your skills',
      text: 'Skills with at least one fact. Callback builds resumes and interview hints from these.',
      bare: 'Jobs ask for these, but there are no facts. If you have the experience, tell us here:',
    },
    list: {
      title: 'Facts', filter: 'Source',
      empty: { all: 'No facts yet', resume: 'Your resume has no experience lines', answer: 'No answers from tailoring yet', interview: 'No interview debriefs yet', own: 'You haven’t added anything yet' },
    },
    add: {
      title: 'Tell us about your experience', label: 'What happened', ph: 'For example: set up a daily sales report in SQL, the team stopped compiling it by hand',
      hint: 'The task, what you did, what came of it. Only numbers you can explain.',
      listening: 'Listening…', proves: 'Backs:', save: 'Save fact', saved: 'Fact saved to career memory',
      voice: 'Tell by voice', stop: 'Stop',
      noVoice: 'This browser doesn’t recognise speech. Voice input works in Chrome and Safari.',
      denied: 'No microphone access. Allow it in the browser’s site settings.', voiceError: 'Couldn’t recognise speech. Try again.',
    },
  },
};
