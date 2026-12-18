import type { Messages } from '@/shared/i18n';

export const notificationsI18n: Messages = {
  ns: 'notifications',
  ru: {
    title: 'Уведомления',
    types: { fresh: 'Свежие вакансии', freshText: 'Утром, если появились подходящие под профиль. Пакет к ним уже готов', silence: 'Тишина после отклика', silenceText: 'Когда компания молчит {{days}}. Черновик напоминания готов',
      invite: 'Приглашения на собеседование', inviteText: 'Сразу, как пришло письмо', deadlines: 'Сроки и собеседования', deadlinesText: 'За день до срока тестового или оффера, за 2 часа до собеседования', rejects: 'Отказы', rejectsText: 'Тихо, без звука. Видно в «Сегодня»', week: 'Итоги недели', weekText: 'В пятницу в 18:00' },
    quiet: 'Тихие часы', from: 'С', to: 'До', quietText: 'В эти часы уведомления не приходят. Всё дождётся вас в «Сегодня»', quietNow: 'Сейчас тихие часы, до {{to}} уведомлений не будет',
    silence: { title: 'Когда напоминать о себе', label: 'Без ответа', text: 'Через столько дней молчания отклик поднимется в «Сегодня» с черновиком письма. Срок — наше допущение: подберите свой' },
    denied: 'Уведомления запрещены в настройках браузера.', how: 'Как разрешить',
    unsupported: 'Этот браузер не умеет показывать уведомления. О приглашениях узнаете в Callback.',
    off: 'Уведомления браузера выключены.', enable: 'Включить',
    test: 'Прислать пробное', testTitle: 'Приглашение на собеседование', testBody: 'Студия Пиксель, среда в 15:00. Это пробное уведомление Callback.',
    testSent: 'Пробное уведомление отправлено', testFailed: 'Браузер не показал уведомление. Проверьте разрешение.',
    ask: {
      title: 'Включить уведомления?', text: 'Callback сообщит о приглашении на собеседование и сроках, даже когда вкладка закрыта.',
      note: 'Дальше браузер спросит разрешение. Типы и тихие часы можно поменять в Настройках.', submit: 'Включить уведомления', later: 'Не сейчас',
      granted: 'Уведомления включены', denied: 'Браузер не разрешил уведомления. Спросим снова через 2 недели.',
    },
    noExt: 'Уведомления приходят, только пока открыта вкладка Callback. С расширением они придут и без неё, пока открыт Chrome.', addExt: 'Добавить расширение',
    remind: {
      test: 'Завтра срок тестового задания', offer: 'Завтра последний день ответить на оффер', interview: 'Собеседование в {{time}}',
      silence: '{{company}} молчит {{days}}', silenceBody: 'Черновик напоминания готов в Callback.',
      week: 'Итоги недели', weekBody: 'Что получилось за неделю и что дальше — в Callback.',
    },
  },
  en: {
    title: 'Notifications',
    types: { fresh: 'Fresh jobs', freshText: 'In the morning, if new ones fit your profile. Their package is ready', silence: 'Silence after applying', silenceText: 'When a company stays silent for {{days}}. A reminder draft is ready',
      invite: 'Interview invitations', inviteText: 'As soon as the email arrives', deadlines: 'Deadlines and interviews', deadlinesText: 'A day before a test task or offer is due, 2 hours before an interview', rejects: 'Rejections', rejectsText: 'Quietly, no sound. Visible in Today', week: 'Weekly summary', weekText: 'Friday at 18:00' },
    quiet: 'Quiet hours', from: 'From', to: 'To', quietText: 'No notifications in these hours. Everything waits for you in Today', quietNow: 'Quiet hours now, no notifications until {{to}}',
    silence: { title: 'When to follow up', label: 'Without a reply', text: 'After this many days of silence the application comes back to Today with a letter draft. The period is our assumption: pick yours' },
    denied: 'Notifications are blocked in the browser settings.', how: 'How to allow',
    unsupported: 'This browser can’t show notifications. You’ll see invitations in Callback.',
    off: 'Browser notifications are off.', enable: 'Turn on',
    test: 'Send a test', testTitle: 'Interview invitation', testBody: 'Студия Пиксель, Wednesday at 15:00. This is a Callback test notification.',
    testSent: 'Test notification sent', testFailed: 'The browser didn’t show it. Check the permission.',
    ask: {
      title: 'Turn on notifications?', text: 'Callback tells you about interview invitations and deadlines, even when the tab is closed.',
      note: 'Next, the browser asks for permission. You can change types and quiet hours in Settings.', submit: 'Turn on notifications', later: 'Not now',
      granted: 'Notifications are on', denied: 'The browser didn’t allow notifications. We’ll ask again in 2 weeks.',
    },
    noExt: 'Notifications arrive only while the Callback tab is open. With the extension they come without it too, while Chrome is open.', addExt: 'Add extension',
    remind: {
      test: 'Test task due tomorrow', offer: 'Tomorrow is the last day to answer the offer', interview: 'Interview at {{time}}',
      silence: '{{company}} silent for {{days}}', silenceBody: 'A reminder draft is ready in Callback.',
      week: 'Week in review', weekBody: 'What the week brought and what’s next, in Callback.',
    },
  },
};
