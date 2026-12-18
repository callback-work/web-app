import type { Messages } from '@/shared/i18n';

export const privacyI18n: Messages = {
  ns: 'privacy',
  ru: {
    stats: { title: 'Статистика для Callback', text: 'Можно отправлять анонимную статистику: какие экраны открываются и где бывают ошибки. Без резюме, писем и названий компаний.', yes: 'Отправлять', no: 'Не отправлять', on: 'Статистика включена. Спасибо!', off: 'Статистику не отправляем', stateOn: 'Сейчас: отправляем', stateOff: 'Сейчас: не отправляем' },
    data: {
      title: 'Данные', log: 'Журнал отправок', logText: 'Что уходило из браузера: {{n}} записей', backup: 'Резервная копия', backupText: 'Последняя {{date}}. Делайте раз в неделю', backupNever: 'Копий ещё не было. Делайте раз в неделю',
      save: 'Сохранить копию', place: 'Место в браузере', placeText: 'Callback занимает {{size}}', placeUnknown: 'Браузер не сообщает размер',
      notPersistent: 'Хранилище браузера не постоянное: браузер может стереть данные при нехватке места. Делайте копии чаще.', persist: 'Попросить постоянное хранилище',
      persisted: 'Браузер обещал не стирать данные Callback', persistDenied: 'Браузер не дал постоянное хранилище. Делайте копии.',
    },
    access: {
      title: 'Доступы и удаление', mail: 'Доступ к почте', mailText: '{{mailbox}}, только чтение', revoke: 'Отозвать', consent: 'Согласие на обработку данных', consentText: 'Дано {{date}}',
      export: 'Выгрузка данных аккаунта', exportText: 'Файл с тем, что хранится на сервере', exportBtn: 'Выгрузить', exported: 'Файл с данными аккаунта скачан',
      del: 'Удалить всё', delText: 'Данные, расширение, доступ к почте и аккаунт', delBtn: 'Удалить',
    },
    log: {
      title: 'Журнал отправок', sub: 'Всё, что уходило из этого браузера, и кому. Нажмите на запись, чтобы увидеть текст. Храним 90 дней (допущение)', personal: 'Здесь осталось личное', reported: 'Спасибо. Проверим правило обезличивания.',
      kind: { analyze: 'Разбор вакансии', resume: 'Разбор резюме', skills: 'Проверка навыков в резюме', adapt: 'Адаптация резюме под {{company}}', mail: 'Разбор письма от {{company}}', mailCheck: 'Проверка почты', corrections: 'Исправление распознавания, {{company}}', license: 'Проверка тарифа' },
      via: { callback: 'через сервер Callback', key: 'по вашему ключу' },
      sent: 'Что ушло', removed: 'Перед отправкой убрали: {{list}}', nothingPersonal: 'Личных данных в запросе не было.',
      what: { name: 'имя', email: 'почту', phone: 'телефон', links: 'личные ссылки' },
      empty: { title: 'Из этого браузера пока ничего не уходило', text: 'Здесь будет видно каждое обращение к модели и серверу.' },
    },
    backup: {
      title: 'Резервная копия', modes: 'Что сделать', save: 'Сохранить', restore: 'Восстановить',
      text: 'В файл попадут резюме, отклики, вакансии и настройки. Перенести данные в другой браузер можно только так.',
      password: 'Пароль на файл', passwordPh: 'Необязательно', passwordHint: 'С паролем в копию попадёт и ключ модели. Без пароля ключа в копии не будет',
      submit: 'Сохранить копию', saved: 'Копия сохранена: {{name}}',
      restoreText: 'Перед восстановлением сохраним копию текущих данных, чтобы ничего не потерять.', pick: 'Выбрать файл', drop: 'Перетащите файл копии сюда', dropHint: 'Файл .json, который сохранил Callback', broken: 'Файл повреждён или это не копия Callback.', another: 'Выбрать другую копию',
      needPassword: 'Копия защищена паролем', wrongPassword: 'Пароль не подходит', open: 'Открыть копию', restored: 'Данные восстановлены из копии от {{date}}', fresh: 'Начать без копии',
    },
    del: {
      title: 'Удалить все данные Callback?', text: 'Удалятся резюме, отклики и настройки в этом браузере, данные расширения, доступ к почте и аккаунт. Вернуть их можно только из копии.',
      pro: 'Подписка Pro активна. Деньги за остаток не вернутся.', withBackup: 'Сохранить копию и удалить', without: 'Удалить без копии',
      progress: 'Удаляем данные', progressSub: 'Не закрывайте вкладку, это займёт несколько секунд',
      steps: ['Данные в браузере', 'Фоновая проверка в расширении', 'Доступ к почте', 'Аккаунт на сервере'],
    },
    nodata: {
      title: 'В этом браузере данных Callback нет', text: 'Если вы пользовались Callback раньше, восстановите данные из файла копии. Возможно, это другой браузер или другой профиль Chrome.',
      restore: 'Восстановить из копии', fresh: 'Начать заново', support: 'Написать в поддержку', broken: 'Файл копии повреждён. Код ошибки BK-204.',
    },
  },
  en: {
    stats: { title: 'Stats for Callback', text: 'You can send anonymous stats: which screens open and where errors happen. No resumes, emails or company names.', yes: 'Send', no: 'Don’t send', on: 'Stats are on. Thank you!', off: 'We don’t send stats', stateOn: 'Now: sending', stateOff: 'Now: not sending' },
    data: {
      title: 'Data', log: 'Outgoing log', logText: 'What left the browser: {{n}} entries', backup: 'Backup', backupText: 'Last on {{date}}. Make one weekly', backupNever: 'No backups yet. Make one weekly',
      save: 'Save backup', place: 'Space in the browser', placeText: 'Callback uses {{size}}', placeUnknown: 'The browser doesn’t report the size',
      notPersistent: 'Browser storage isn’t permanent: the browser may erase data when space runs out. Back up more often.', persist: 'Ask for persistent storage',
      persisted: 'The browser promised to keep Callback data', persistDenied: 'The browser didn’t grant persistent storage. Keep backups.',
    },
    access: {
      title: 'Access and deletion', mail: 'Mail access', mailText: '{{mailbox}}, read-only', revoke: 'Revoke', consent: 'Consent to data processing', consentText: 'Given on {{date}}',
      export: 'Account data export', exportText: 'A file with what’s stored on the server', exportBtn: 'Export', exported: 'Account data file downloaded',
      del: 'Delete everything', delText: 'Data, extension, mail access and account', delBtn: 'Delete',
    },
    log: {
      title: 'Outgoing log', sub: 'Everything that left this browser, and where. Open an entry to see the text. Kept for 90 days (assumption)', personal: 'Personal data slipped through', reported: 'Thanks. We’ll check the anonymisation rule.',
      kind: { analyze: 'Job analysis', resume: 'Resume parsing', skills: 'Resume skills check', adapt: 'Resume adaptation for {{company}}', mail: 'Parsing an email from {{company}}', mailCheck: 'Mail check', corrections: 'Recognition fix, {{company}}', license: 'Plan check' },
      via: { callback: 'via the Callback server', key: 'with your key' },
      sent: 'What was sent', removed: 'Removed before sending: {{list}}', nothingPersonal: 'The request had no personal data.',
      what: { name: 'name', email: 'email', phone: 'phone', links: 'personal links' },
      empty: { title: 'Nothing has left this browser yet', text: 'Every request to the model and server will show up here.' },
    },
    backup: {
      title: 'Backup', modes: 'What to do', save: 'Save', restore: 'Restore',
      text: 'The file contains resumes, applications, jobs and settings. It’s the only way to move data to another browser.',
      password: 'File password', passwordPh: 'Optional', passwordHint: 'With a password, the model key goes into the backup too. Without one, it doesn’t',
      submit: 'Save backup', saved: 'Backup saved: {{name}}',
      restoreText: 'Before restoring we’ll back up the current data so nothing gets lost.', pick: 'Choose file', drop: 'Drop the backup file here', dropHint: 'The .json file Callback saved', broken: 'The file is damaged or it isn’t a Callback backup.', another: 'Choose another backup',
      needPassword: 'The backup is password-protected', wrongPassword: 'Wrong password', open: 'Open backup', restored: 'Data restored from the backup of {{date}}', fresh: 'Start without a backup',
    },
    del: {
      title: 'Delete all Callback data?', text: 'Resumes, applications and settings in this browser, extension data, mail access and the account will be deleted. Only a backup can bring them back.',
      pro: 'Pro is active. The remaining time isn’t refunded.', withBackup: 'Save backup and delete', without: 'Delete without backup',
      progress: 'Deleting data', progressSub: 'Keep this tab open, it takes a few seconds',
      steps: ['Data in the browser', 'Background check in the extension', 'Mail access', 'Account on the server'],
    },
    nodata: {
      title: 'No Callback data in this browser', text: 'If you used Callback before, restore your data from a backup file. Maybe this is another browser or Chrome profile.',
      restore: 'Restore from backup', fresh: 'Start over', support: 'Contact support', broken: 'The backup file is damaged. Error code BK-204.',
    },
  },
};
