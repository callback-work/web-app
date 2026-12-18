import type { Messages } from '@/shared/i18n';

export const helpI18n: Messages = {
  ns: 'help',
  ru: {
    title: 'Помощь',
    support: 'Написать в поддержку',
    search: 'Поиск по ответам',
    faq: 'Частые вопросы',
    items: [
      {
        q: 'Почему статус не обновился?',
        s: 'Почта, фоновая проверка и письма картинкой',
        a: 'Расширение проверяет почту каждые 15 минут, пока открыт Chrome, а статусы обновляются, когда открыта вкладка Callback. Если Callback не уверен в письме, оно ждёт в «Письмах на проверку»: ссылка есть на «Сегодня» и в настройках почты. Если письмо пришло картинкой или с другой почты, статус не поменяется сам. Поменяйте его в карточке отклика: «Сменить статус».',
      },
      {
        q: 'Как перенести данные в другой браузер',
        s: 'Только через резервную копию',
        a: 'Данные хранятся в браузере. Сохраните копию в Настройках, раздел «Данные и приватность», и откройте её в новом браузере.',
      },
      {
        q: 'Что Callback отправляет модели',
        s: 'Текст резюме и вакансии, без контактов',
        a: 'Модели уходит текст резюме и вакансии без почты, телефона и ссылок. Каждая отправка видна в «Журнале отправок».',
      },
      {
        q: 'Как отменить подписку',
        s: 'Настройки, Тариф и аккаунт',
        a: 'В Настройках, раздел «Тариф и аккаунт», кнопка «Отменить подписку». Pro работает до конца оплаченного периода.',
      },
      {
        q: 'Callback выдумал опыт?',
        s: 'Как вернуть правку и сообщить нам',
        a: 'Каждая правка в пакете показывает, откуда она. Нажмите «Вернуть как было» и напишите нам: мы проверим, как правка появилась.',
      },
      {
        q: 'Как разрешить уведомления',
        s: 'Настройки сайта в браузере',
        a: 'Нажмите на значок замка в адресной строке, выберите «Уведомления» и «Разрешить». Потом обновите страницу.',
      },
      {
        q: 'Как скрыть резюме на hh',
        s: 'Если поиск закончен',
        a: 'На hh откройте резюме, «Видимость резюме», и выберите «Не видно никому». Callback это не меняет.',
      },
    ],
    nothing: { title: 'Ничего не нашлось', text: 'Напишите нам, вопрос уже подставлен в письмо.' },
    form: {
      title: 'Написать в поддержку',
      topic: 'Тема',
      topics: { pay: 'Оплата', mail: 'Почта и статусы', cv: 'Резюме и адаптация', other: 'Другое' },
      what: 'Что случилось',
      email: 'Почта для ответа',
      report: 'Приложить технический отчёт',
      reportText: 'В отчёте нет резюме и писем, его можно прочитать до отправки.',
      payment: 'Номер платежа 48213 уже подставлен.',
      send: 'Отправить',
      sendLater: 'Отправить, когда будет сеть',
      sent: 'Отправили. Ответим на {{email}}',
      offline: 'Нет сети. Сообщение уйдёт, когда сеть вернётся. Черновик сохранён.',
      queued: 'Сообщение в очереди, уйдёт, когда появится сеть',
      required: 'Опишите, что случилось',
    },
    about: {
      title: 'О программе',
      version: 'Версия {{v}}',
      versionText: 'От {{date}}',
      update: 'Вышла версия {{v}}',
      updateText: 'Скачалась в фоне. Применится после обновления страницы',
      reload: 'Обновить страницу',
      news: 'Что нового',
      newsText: 'Сопроводительные письма короче, быстрее разбор вакансий',
      read: 'Читать',
      docText: {
        offer:
          'Условия использования Callback и подписки Pro. Полный текст публикуется на сайте вместе с запуском оплаты.',
        policy:
          'Данные хранятся в этом браузере. На сервер уходит только текст резюме и вакансии для модели, без почты, телефона и ссылок: это видно в журнале «Данные и приватность».',
        licenses:
          'Callback собран на открытых библиотеках: React, TanStack Router и Query, i18next, VegaUI и Lucide. Их лицензии MIT и ISC разрешают такое использование.',
      },
      docs: 'Документы',
      offer: 'Оферта',
      policy: 'Политика конфиденциальности',
      licenses: 'Лицензии',
      licensesText: 'Открытые библиотеки: React, TanStack, i18next, VegaUI',
      extOld:
        'Новая версия не работает со старым расширением. Всё, кроме фоновой проверки, работает.',
      extUpdate: 'Обновить расширение',
      screens: 'Все экраны прототипа',
      screensText: 'Список экранов из карты с состояниями',
    },
  },
  en: {
    title: 'Help',
    support: 'Contact support',
    search: 'Search answers',
    faq: 'Frequent questions',
    items: [
      {
        q: 'Why didn’t the status update?',
        s: 'Mail, background check and image emails',
        a: 'The extension checks mail every 15 minutes while Chrome is open, and statuses update when a Callback tab is open. If Callback isn’t sure about an email, it waits in “Emails to check”: there’s a link on Today and in mail settings. If the email was an image or went to another mailbox, the status won’t change by itself. Change it in the application card: “Change status”.',
      },
      {
        q: 'How to move data to another browser',
        s: 'Only via a backup',
        a: 'Data lives in the browser. Save a backup in Settings, “Data and privacy”, then open it in the new browser.',
      },
      {
        q: 'What Callback sends to the model',
        s: 'Resume and job text, without contacts',
        a: 'The model gets the resume and job text without email, phone or links. Every request is listed in the “Outgoing log”.',
      },
      {
        q: 'How to cancel the subscription',
        s: 'Settings, Plan and account',
        a: 'In Settings, “Plan and account”, the “Cancel subscription” button. Pro works until the end of the paid period.',
      },
      {
        q: 'Did Callback make up experience?',
        s: 'How to revert an edit and tell us',
        a: 'Every edit in the package shows its source. Click “Revert” and write to us: we’ll check how the edit appeared.',
      },
      {
        q: 'How to allow notifications',
        s: 'Site settings in the browser',
        a: 'Click the lock icon in the address bar, choose “Notifications” and “Allow”. Then reload the page.',
      },
      {
        q: 'How to hide your resume on hh',
        s: 'If the search is over',
        a: 'On hh open the resume, “Visibility”, and choose “Visible to no one”. Callback doesn’t change this.',
      },
    ],
    nothing: {
      title: 'Nothing found',
      text: 'Write to us, your question is already in the message.',
    },
    form: {
      title: 'Contact support',
      topic: 'Topic',
      topics: {
        pay: 'Payment',
        mail: 'Mail and statuses',
        cv: 'Resume and adaptation',
        other: 'Other',
      },
      what: 'What happened',
      email: 'Reply-to email',
      report: 'Attach a technical report',
      reportText: 'The report has no resumes or emails, you can read it before sending.',
      payment: 'Payment number 48213 is already filled in.',
      send: 'Send',
      sendLater: 'Send when online',
      sent: 'Sent. We’ll reply to {{email}}',
      offline: 'You’re offline. The message goes out when you’re back. Draft saved.',
      queued: 'Message queued, it goes out when you’re online',
      required: 'Describe what happened',
    },
    about: {
      title: 'About',
      version: 'Version {{v}}',
      versionText: 'From {{date}}',
      update: 'Version {{v}} is out',
      updateText: 'Downloaded in the background. Applies after a reload',
      reload: 'Reload page',
      news: 'What’s new',
      newsText: 'Shorter cover letters, faster job analysis',
      read: 'Read',
      docText: {
        offer:
          'Terms of using Callback and the Pro plan. The full text is published on the site together with the launch of payments.',
        policy:
          'Data stays in this browser. Only resume and job text goes to the model, without email, phone or links: you can see it in the Data and privacy log.',
        licenses:
          'Callback is built on open-source libraries: React, TanStack Router and Query, i18next, VegaUI and Lucide. Their MIT and ISC licenses allow this use.',
      },
      docs: 'Documents',
      offer: 'Terms of service',
      policy: 'Privacy policy',
      licenses: 'Licenses',
      licensesText: 'Open source: React, TanStack, i18next, VegaUI',
      extOld:
        'The new version doesn’t work with the old extension. Everything except the background check works.',
      extUpdate: 'Update extension',
      screens: 'All prototype screens',
      screensText: 'Screens from the map with their states',
    },
  },
};
