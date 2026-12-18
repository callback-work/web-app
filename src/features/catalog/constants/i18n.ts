import type { Messages } from '@/shared/i18n';

export const catalogI18n: Messages = {
  ns: 'catalog',
  ru: {
    screens: {
      title: 'Все экраны',
      sub: 'Экраны из карты страниц и сценариев. Состояние включается кнопкой рядом, сбросить его можно в демо-панели.',
      main: 'Открыть',
      reset: 'Сбросить состояния',
    },
    lines: {
      title: 'Строки состояния',
      text: 'Тихая строка рядом с тем, что затронуто. Одна кнопка выхода. Синяя: ждём или сообщаем. Зелёная: получилось. Янтарная: нужна проверка. Красная: не получилось. Если сбоев несколько, видна самая важная, остальные списком.',
      items: [
        {
          t: 'Нет сети. Трекер работает, новые письма придут позже.',
          a: 'Повторить',
          icon: 'wifi',
          tone: 'warning',
        },
        {
          t: 'Доступ к почте истёк. Статусы не обновляются.',
          a: 'Подтвердить доступ',
          icon: 'alert',
          tone: 'warning',
        },
        {
          t: 'Модель недоступна. Пояснения короче, адаптация подождёт.',
          a: 'Повторить',
          icon: 'info',
          tone: 'info',
        },
        {
          t: 'Сервер лицензий недоступен. Pro работает ещё 7 дней.',
          a: '',
          icon: 'card',
          tone: 'info',
        },
        {
          t: 'Время на компьютере сбилось. Даты собеседований могут быть неверными.',
          a: 'Как исправить',
          icon: 'clock',
          tone: 'warning',
        },
        {
          t: 'Хранилище браузера почти заполнено. Сохраните копию.',
          a: 'Сохранить копию',
          icon: 'download',
          tone: 'warning',
        },
        {
          t: 'Вышла новая версия Callback.',
          a: 'Обновить страницу',
          icon: 'refresh',
          tone: 'info',
        },
        { t: 'Копия сохранена.', a: 'Показать в папке', icon: 'check', tone: 'success' },
        {
          t: 'Что-то пошло не так. Код ошибки EX-311.',
          a: 'Написать в поддержку',
          icon: 'alert',
          tone: 'error',
        },
        {
          t: 'Тестовый режим Google: подтверждать доступ к почте нужно раз в неделю.',
          a: 'Подтвердить',
          icon: 'info',
          tone: 'info',
        },
      ],
      banner: 'Баннер приглашения',
    },
  },
  en: {
    screens: {
      title: 'All screens',
      sub: 'Screens from the page and scenario map. A state turns on with the button next to it, reset it in the demo panel.',
      main: 'Open',
      reset: 'Reset states',
    },
    lines: {
      title: 'Status lines',
      text: 'A quiet line next to what it concerns. One way out. Blue: waiting or informing. Green: done. Amber: please check. Red: failed. If several things fail, the most important shows, the rest as a list.',
      items: [
        {
          t: 'You’re offline. The tracker works, new emails arrive later.',
          a: 'Try again',
          icon: 'wifi',
          tone: 'warning',
        },
        {
          t: 'Mail access expired. Statuses aren’t updating.',
          a: 'Confirm access',
          icon: 'alert',
          tone: 'warning',
        },
        {
          t: 'The model is unavailable. Shorter explanations, adaptation will wait.',
          a: 'Try again',
          icon: 'info',
          tone: 'info',
        },
        {
          t: 'The license server is unavailable. Pro works for 7 more days.',
          a: '',
          icon: 'card',
          tone: 'info',
        },
        {
          t: 'The computer clock is off. Interview dates may be wrong.',
          a: 'How to fix',
          icon: 'clock',
          tone: 'warning',
        },
        {
          t: 'Browser storage is almost full. Save a backup.',
          a: 'Save backup',
          icon: 'download',
          tone: 'warning',
        },
        { t: 'A new version of Callback is out.', a: 'Reload page', icon: 'refresh', tone: 'info' },
        { t: 'Backup saved.', a: 'Show in folder', icon: 'check', tone: 'success' },
        {
          t: 'Something went wrong. Error code EX-311.',
          a: 'Contact support',
          icon: 'alert',
          tone: 'error',
        },
        {
          t: 'Google test mode: confirm mail access once a week.',
          a: 'Confirm',
          icon: 'info',
          tone: 'info',
        },
      ],
      banner: 'Invitation banner',
    },
  },
};
