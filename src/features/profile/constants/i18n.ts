import type { Messages } from '@/shared/i18n';

export const profileI18n: Messages = {
  ns: 'profile',
  ru: {
    title: 'Что вы ищете', sub: 'Заполнили по резюме. Поправьте, если нужно', settingsTitle: 'Профиль поиска',
    roles: 'Роль, до двух', addRole: 'Добавить роль', rolePh: 'Например, BI-аналитик', removeRole: 'Убрать роль {{role}}', maxRoles: 'Можно выбрать до двух ролей',
    cities: 'Города', citiesHint: 'Удалённую работу показываем всегда', salary: 'Зарплата от', salaryHint: 'На руки, в месяц',
    level: 'Уровень', levels: { junior: 'Junior', middle: 'Middle', senior: 'Senior', any: 'Любой' },
    salaryTo: 'До', salaryToHint: 'Необязательно. Поможет в переговорах', salaryToLow: 'Верхняя граница меньше нижней',
    stop: 'Не предлагать', stopPh: 'Например, продажи, Рога и копыта', stopHint: 'Компании или слова в названии, через запятую',
    employers: { title: 'Не показывать моих работодателей', text: 'Взяли из резюме. Вакансии этих компаний не попадут в подборку', none: 'В резюме нет компаний, которые стоит скрывать', remove: 'Показывать вакансии {{company}}' },
    until: 'Найти работу до', untilHint: 'Необязательно. По сроку считаем темп и итоги недели',
    format: 'Формат', formats: { office: 'Офис', hybrid: 'Гибрид', remote: 'Удалённо', any: 'Любой' },
    pace: 'Темп, откликов в неделю', paces: { calm: 'Спокойно, {{n}}', normal: 'Обычно, {{n}}', hard: 'Много, {{n}}' },
    later: 'Позже', saved: 'Профиль поиска сохранён',
    autosearch: {
      title: 'Свежие вакансии первым', text: 'Настройте автопоиск hh, и новые вакансии будут приходить в Callback сами, с оценкой совпадения.',
      steps: [
        { t: 'Откройте поиск на hh', s: 'Запрос уже собран из профиля: {{query}}' },
        { t: 'Нажмите «Сохранить поиск» и включите письма', s: 'Частота «Сразу», адрес той почты, что подключена к Callback' },
        { t: 'Вернитесь сюда и нажмите «Готово»', s: 'Первое письмо обычно приходит в течение часа' },
      ],
      open: 'Открыть поиск на hh', done: 'Готово', noHh: 'Не пользуюсь hh',
      wait: 'Ждём первое письмо автопоиска hh. Обычно оно приходит в течение часа.', none: 'Писем автопоиска hh нет уже 2 дня. Возможно, письма выключены.', hhSettings: 'Открыть настройки hh',
      skipped: 'Хорошо. Вакансии можно добавлять ссылкой или через расширение.',
    },
  },
  en: {
    title: 'What are you looking for', sub: 'Filled in from your resume. Adjust if needed', settingsTitle: 'Search profile',
    roles: 'Role, up to two', addRole: 'Add role', rolePh: 'For example, BI analyst', removeRole: 'Remove role {{role}}', maxRoles: 'Up to two roles',
    cities: 'Cities', citiesHint: 'Remote jobs are always shown', salary: 'Salary from', salaryHint: 'Net, per month',
    level: 'Level', levels: { junior: 'Junior', middle: 'Middle', senior: 'Senior', any: 'Any' },
    salaryTo: 'Up to', salaryToHint: 'Optional. Helps in negotiation', salaryToLow: 'The upper bound is below the lower one',
    stop: 'Don’t offer', stopPh: 'For example, sales, Acme', stopHint: 'Companies or words in the title, comma-separated',
    employers: { title: 'Hide my employers', text: 'Taken from your resume. Jobs from these companies won’t be offered', none: 'Your resume has no companies worth hiding', remove: 'Show jobs from {{company}}' },
    until: 'Find a job by', untilHint: 'Optional. The deadline sets the pace and the weekly summary',
    format: 'Format', formats: { office: 'Office', hybrid: 'Hybrid', remote: 'Remote', any: 'Any' },
    pace: 'Pace, applications per week', paces: { calm: 'Calm, {{n}}', normal: 'Normal, {{n}}', hard: 'Lots, {{n}}' },
    later: 'Later', saved: 'Search profile saved',
    autosearch: {
      title: 'Fresh jobs first', text: 'Set up hh autosearch and new jobs arrive in Callback by themselves, with a match score.',
      steps: [
        { t: 'Open search on hh', s: 'The query is built from your profile: {{query}}' },
        { t: 'Click “Save search” and turn on emails', s: 'Frequency “Immediately”, to the mailbox connected to Callback' },
        { t: 'Come back and click “Done”', s: 'The first email usually arrives within an hour' },
      ],
      open: 'Open search on hh', done: 'Done', noHh: 'I don’t use hh',
      wait: 'Waiting for the first hh autosearch email. It usually arrives within an hour.', none: 'No hh autosearch emails for 2 days. Emails may be turned off.', hhSettings: 'Open hh settings',
      skipped: 'OK. Add jobs by link or with the extension.',
    },
  },
};
