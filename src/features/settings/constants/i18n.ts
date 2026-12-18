import type { Messages } from '@/shared/i18n';

export const settingsI18n: Messages = {
  ns: 'settings',
  ru: {
    title: 'Настройки',
    nav: { label: 'Разделы настроек', mail: 'Почта', profile: 'Профиль поиска', sources: 'Источники', notifications: 'Уведомления', models: 'Модели', plan: 'Тариф и аккаунт', privacy: 'Данные и приватность', appearance: 'Оформление', language: 'Язык и формат', about: 'О программе' },
    language: {
      title: 'Язык и формат', label: 'Язык интерфейса', ru: 'Русский', en: 'English',
      preview: 'Как будут выглядеть даты и числа', date: 'Дата', time: 'Время', money: 'Деньги', number: 'Число', relative: 'Относительно',
    },
    appearance: {
      title: 'Тема', light: 'Светлая', dark: 'Тёмная', system: 'Как в системе',
      hint: { light: 'Светлая тема включена по умолчанию.', dark: 'Тёмная тема удобнее вечером и при слабом свете.' },
      now: { light: 'светлая', dark: 'тёмная' },
      systemNow: 'Сейчас {{theme}}. Тема поменяется вместе с настройкой устройства.',
    },
  },
  en: {
    title: 'Settings',
    nav: { label: 'Settings sections', mail: 'Mail', profile: 'Search profile', sources: 'Sources', notifications: 'Notifications', models: 'Models', plan: 'Plan and account', privacy: 'Data and privacy', appearance: 'Appearance', language: 'Language and format', about: 'About' },
    language: {
      title: 'Language and format', label: 'Interface language', ru: 'Русский', en: 'English',
      preview: 'How dates and numbers will look', date: 'Date', time: 'Time', money: 'Money', number: 'Number', relative: 'Relative',
    },
    appearance: {
      title: 'Theme', light: 'Light', dark: 'Dark', system: 'Match system',
      hint: { light: 'Light is the default theme.', dark: 'Dark is easier on the eyes in the evening and in dim light.' },
      now: { light: 'light', dark: 'dark' },
      systemNow: 'Currently {{theme}}. The theme changes along with your device setting.',
    },
  },
};
