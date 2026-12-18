import type { Messages } from '@/shared/i18n';

export const mailSetupI18n: Messages = {
  ns: 'mailSetup',
  ru: {
    step: 'Шаг {{n}} из {{total}}',
    back: 'Назад',
    next: 'Продолжить',
    later: 'Позже',
    ready: 'Готово',
    intro: {
      title: 'Почта в Callback',
      text: 'Callback сам отметит в трекере ответы работодателей: приглашения, тестовые задания, офферы и отказы.',
      points: [
        'Почту читает помощник на этом компьютере. Письма не уходят на сервер Callback',
        'Только чтение: Callback ничего не отправит, не удалит и не отметит прочитанным',
        'Пароль хранится в системном хранилище паролей, а не в Callback',
        'Из писем о работе Callback сохраняет компанию, статус и одну фразу',
      ],
      need: 'Понадобится около 5 минут',
      needList: [
        'Расширение Callback для Chrome',
        'Помощник для почты',
        'Пароль приложения от почты',
      ],
      start: 'Начать',
      sample: 'В примере почта не подключается. Выйдите из примера, чтобы подключить свою почту.',
      connected: 'Почта {{address}} уже подключена.',
      settings: 'Настройки почты',
      notCollected: 'Почта {{address}} подключена, но письма за 3 месяца ещё не разобраны.',
      collect: 'Собрать отклики',
    },
    extension: {
      title: 'Расширение Callback',
      text: 'Расширение передаёт запросы Callback помощнику и проверяет почту, пока открыт Chrome.',
      update:
        'Расширение установлено, но эта версия не умеет работать с почтой. Обновите его: на странице chrome://extensions нажмите «Обновить».',
      waiting: 'Ждём расширение. Как только оно появится, шаг отметится сам.',
      done: 'Расширение подключено, версия {{version}}',
    },
    helper: {
      title: 'Помощник для почты',
      text: 'Небольшая программа, которая читает почту прямо на этом компьютере. Ставится один раз, без прав администратора.',
      mac: [
        { t: 'Откройте Терминал', s: 'Нажмите ⌘ и Пробел, наберите «Терминал» и нажмите Return.' },
        { t: 'Вставьте команду', s: 'Скопируйте её кнопкой ниже и вставьте в окно Терминала.' },
        {
          t: 'Нажмите Return',
          s: 'Через несколько секунд появится сообщение, что помощник установлен.',
        },
        { t: 'Вернитесь сюда', s: 'Callback найдёт помощника сам.' },
      ],
      linux: [
        { t: 'Откройте терминал', s: 'Обычно это Ctrl, Alt и T.' },
        { t: 'Вставьте команду', s: 'Скопируйте её кнопкой ниже и вставьте в терминал.' },
        {
          t: 'Нажмите Enter',
          s: 'Через несколько секунд появится сообщение, что помощник установлен.',
        },
        { t: 'Вернитесь сюда', s: 'Callback найдёт помощника сам.' },
      ],
      windows: [
        { t: 'Скачайте помощника', s: 'Кнопка ниже скачает callback-mail.exe.' },
        {
          t: 'Откройте скачанный файл',
          s: 'Если Windows покажет «Система Windows защитила ваш компьютер», нажмите «Подробнее», затем «Выполнить в любом случае».',
        },
        {
          t: 'Нажмите Enter в окне помощника',
          s: 'Окно закроется, помощник останется установленным.',
        },
        { t: 'Вернитесь сюда', s: 'Callback найдёт помощника сам.' },
      ],
      copy: 'Скопировать команду',
      command: 'Команда',
      download: 'Скачать для Windows',
      waiting: 'Ждём помощника. Как только он установится, шаг отметится сам.',
      broken: 'Помощник установлен, но не отвечает. Выполните установку ещё раз.',
      done: 'Помощник установлен, версия {{version}}',
    },
    address: {
      title: 'Адрес почты',
      text: 'Укажите почту, на которую приходят ответы работодателей.',
      label: 'Адрес почты',
    },
    password: {
      title: 'Пароль приложения',
      text: 'Обычный пароль почты программам не подходит. Нужен отдельный пароль приложения: так программа получит доступ только к почте, и его можно отозвать в любой момент.',
      titlePlain: 'Пароль от почты',
      textPlain:
        'Рамблер пускает программы по обычному паролю, если в настройках включён доступ из почтовых программ.',
      label: 'Пароль приложения',
      labelPlain: 'Пароль от почты',
      connect: 'Подключить',
      connecting: 'Проверяем вход',
      open: 'Открыть',
      steps: {
        gmail: [
          {
            t: 'Включите двухэтапную проверку',
            s: 'Без неё Google не создаёт пароли приложений. Если она уже включена, пропустите шаг.',
            link: 'Безопасность аккаунта',
          },
          {
            t: 'Создайте пароль приложения',
            s: 'Назовите его «Callback» и нажмите «Создать».',
            link: 'Пароли приложений',
          },
          { t: 'Скопируйте пароль', s: '16 букв из жёлтого окна. Пробелы вводить не обязательно.' },
        ],
        yandex: [
          {
            t: 'Включите доступ по IMAP',
            s: 'Отметьте «С сервера imap.yandex.ru по протоколу IMAP» и «Пароли приложений и OAuth-токены».',
            link: 'Почтовые программы',
          },
          {
            t: 'Создайте пароль приложения',
            s: 'Тип «Почта», название «Callback».',
            link: 'Пароли приложений',
          },
          { t: 'Скопируйте пароль', s: 'Он показывается один раз.' },
        ],
        mailru: [
          {
            t: 'Откройте пароли для внешних приложений',
            s: 'Нажмите «Добавить» и назовите пароль «Callback».',
            link: 'Пароли приложений',
          },
          {
            t: 'Выберите доступ «IMAP/SMTP»',
            s: 'Callback только читает почту, но Mail.ru выдаёт эти права вместе.',
          },
          { t: 'Скопируйте пароль', s: 'Он показывается один раз.' },
        ],
        icloud: [
          {
            t: 'Откройте аккаунт Apple',
            s: 'Раздел «Вход и безопасность», пункт «Пароли приложений».',
            link: 'Аккаунт Apple',
          },
          { t: 'Создайте пароль', s: 'Назовите его «Callback».' },
          { t: 'Скопируйте пароль', s: 'Вида xxxx-xxxx-xxxx-xxxx.' },
        ],
        rambler: [
          {
            t: 'Включите доступ из почтовых программ',
            s: 'Настройки Рамблер Почты, раздел «Программы».',
            link: 'Настройки программ',
          },
          {
            t: 'Введите пароль от почты',
            s: 'Он проверяется на сервере Рамблера и хранится только на этом компьютере.',
          },
        ],
        yahoo: [
          {
            t: 'Откройте безопасность аккаунта',
            s: 'Пункт «Создать пароль приложения».',
            link: 'Пароли приложений',
          },
          { t: 'Создайте пароль', s: 'Назовите его «Callback».' },
          { t: 'Скопируйте пароль', s: 'Он показывается один раз.' },
        ],
        other: [
          {
            t: 'Найдите сервер IMAP',
            s: 'Он указан в справке вашей почты, например imap.company.ru.',
          },
          {
            t: 'Создайте пароль приложения',
            s: 'Если почта не поддерживает такие пароли, подойдёт обычный.',
          },
        ],
      },
    },
    done: {
      title: 'Почта подключена',
      text: 'Сейчас Callback прочитает письма за 3 месяца и разложит отклики по статусам. Дальше расширение будет проверять почту каждые 15 минут.',
      collect: 'Собрать отклики',
      later: 'Позже',
      laterHint:
        'Собрать отклики можно и позже: на экране «Сегодня» или в настройках почты. Пока письма не разобраны, расширение не проверяет почту.',
    },
  },
  en: {
    step: 'Step {{n}} of {{total}}',
    back: 'Back',
    next: 'Continue',
    later: 'Later',
    ready: 'Done',
    intro: {
      title: 'Mail in Callback',
      text: 'Callback marks employers’ replies in the tracker itself: invitations, test tasks, offers and rejections.',
      points: [
        'A helper on this computer reads the mail. Emails don’t go to a Callback server',
        'Read-only: Callback won’t send, delete or mark anything as read',
        'The password is kept in the system’s password store, not in Callback',
        'From job emails Callback keeps the company, status and one sentence',
      ],
      need: 'Takes about 5 minutes',
      needList: [
        'The Callback extension for Chrome',
        'The mail helper',
        'An app password for your mail',
      ],
      start: 'Start',
      sample: 'Mail can’t be connected in the example. Leave the example to connect your own mail.',
      connected: '{{address}} is already connected.',
      settings: 'Mail settings',
      notCollected: '{{address}} is connected, but the last 3 months aren’t read yet.',
      collect: 'Collect applications',
    },
    extension: {
      title: 'Callback extension',
      text: 'The extension passes Callback’s requests to the helper and checks mail while Chrome is open.',
      update:
        'The extension is installed, but this version can’t work with mail. Update it: on chrome://extensions press “Update”.',
      waiting: 'Waiting for the extension. Once it appears, this step checks itself off.',
      done: 'Extension connected, version {{version}}',
    },
    helper: {
      title: 'Mail helper',
      text: 'A small program that reads mail right on this computer. Installed once, no admin rights needed.',
      mac: [
        { t: 'Open Terminal', s: 'Press ⌘ and Space, type “Terminal” and press Return.' },
        { t: 'Paste the command', s: 'Copy it with the button below and paste it into Terminal.' },
        { t: 'Press Return', s: 'In a few seconds a message says the helper is installed.' },
        { t: 'Come back here', s: 'Callback finds the helper by itself.' },
      ],
      linux: [
        { t: 'Open a terminal', s: 'Usually Ctrl, Alt and T.' },
        {
          t: 'Paste the command',
          s: 'Copy it with the button below and paste it into the terminal.',
        },
        { t: 'Press Enter', s: 'In a few seconds a message says the helper is installed.' },
        { t: 'Come back here', s: 'Callback finds the helper by itself.' },
      ],
      windows: [
        { t: 'Download the helper', s: 'The button below downloads callback-mail.exe.' },
        {
          t: 'Open the downloaded file',
          s: 'If Windows says “Windows protected your PC”, choose “More info”, then “Run anyway”.',
        },
        {
          t: 'Press Enter in the helper’s window',
          s: 'The window closes, the helper stays installed.',
        },
        { t: 'Come back here', s: 'Callback finds the helper by itself.' },
      ],
      copy: 'Copy command',
      command: 'Command',
      download: 'Download for Windows',
      waiting: 'Waiting for the helper. Once it’s installed, this step checks itself off.',
      broken: 'The helper is installed but doesn’t answer. Install it again.',
      done: 'Helper installed, version {{version}}',
    },
    address: {
      title: 'Email address',
      text: 'The mailbox where employers’ replies arrive.',
      label: 'Email address',
    },
    password: {
      title: 'App password',
      text: 'Programs can’t use your usual mail password. They need a separate app password: it gives access to mail only and can be revoked at any time.',
      titlePlain: 'Mail password',
      textPlain:
        'Rambler lets programs in with the usual password once access from email programs is on.',
      label: 'App password',
      labelPlain: 'Mail password',
      connect: 'Connect',
      connecting: 'Checking sign-in',
      open: 'Open',
      steps: {
        gmail: [
          {
            t: 'Turn on 2-Step Verification',
            s: 'Google creates app passwords only with it. Skip this if it’s already on.',
            link: 'Account security',
          },
          {
            t: 'Create an app password',
            s: 'Name it “Callback” and press “Create”.',
            link: 'App passwords',
          },
          { t: 'Copy the password', s: '16 letters from the yellow box. Spaces are optional.' },
        ],
        yandex: [
          {
            t: 'Turn on IMAP access',
            s: 'Tick “From the imap.yandex.ru server via IMAP” and “App passwords and OAuth tokens”.',
            link: 'Email clients',
          },
          {
            t: 'Create an app password',
            s: 'Type “Mail”, name “Callback”.',
            link: 'App passwords',
          },
          { t: 'Copy the password', s: 'It’s shown only once.' },
        ],
        mailru: [
          {
            t: 'Open passwords for external apps',
            s: 'Press “Add” and name it “Callback”.',
            link: 'App passwords',
          },
          {
            t: 'Choose “IMAP/SMTP” access',
            s: 'Callback only reads mail, but Mail.ru grants these together.',
          },
          { t: 'Copy the password', s: 'It’s shown only once.' },
        ],
        icloud: [
          {
            t: 'Open your Apple Account',
            s: '“Sign-In and Security”, then “App-Specific Passwords”.',
            link: 'Apple Account',
          },
          { t: 'Create a password', s: 'Name it “Callback”.' },
          { t: 'Copy the password', s: 'It looks like xxxx-xxxx-xxxx-xxxx.' },
        ],
        rambler: [
          {
            t: 'Turn on access from email programs',
            s: 'Rambler Mail settings, “Programs”.',
            link: 'Program settings',
          },
          {
            t: 'Enter your mail password',
            s: 'Rambler’s server checks it, and it’s kept only on this computer.',
          },
        ],
        yahoo: [
          { t: 'Open account security', s: '“Generate app password”.', link: 'App passwords' },
          { t: 'Create a password', s: 'Name it “Callback”.' },
          { t: 'Copy the password', s: 'It’s shown only once.' },
        ],
        other: [
          {
            t: 'Find the IMAP server',
            s: 'Your mail’s help pages name it, for example imap.company.com.',
          },
          {
            t: 'Create an app password',
            s: 'If your mail has no app passwords, the usual one works.',
          },
        ],
      },
    },
    done: {
      title: 'Mail connected',
      text: 'Callback now reads the last 3 months of mail and sorts your applications by status. After that the extension checks mail every 15 minutes.',
      collect: 'Collect applications',
      later: 'Later',
      laterHint:
        'You can collect them later: on Today or in mail settings. Until then the extension doesn’t check mail.',
    },
  },
};
