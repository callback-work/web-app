import { describe, it, expect, beforeEach } from 'vitest';
import { screen, within, waitFor } from '@testing-library/react';
import { db } from '@/shared/api/db';
import { setDemo } from '@/shared/lib/demo';
import type { Application } from '@/shared/model/types';
import {
  daysAgo,
  goTo,
  inDays,
  openAt,
  resetData,
  section,
  seedApps,
} from '@/features/tracker/testkit';
import { setTestChecks } from '../model/testTask';

async function openHelp(patch: Partial<Application>) {
  const r = await openAt('/tracker');
  const [a] = await seedApps([
    {
      company: 'Облако',
      title: 'Стажёр-аналитик',
      source: 'habr',
      status: 'sent',
      sentAt: daysAgo(5),
      patch: { status: 'test_task', next: { kind: 'test' }, ...patch },
    },
  ]);
  await r.client.invalidateQueries();
  await goTo(r, `/test/${a.id}`);
  await screen.findByRole('heading', { level: 1, name: 'Тестовое задание' });
  return { ...r, id: a.id };
}

beforeEach(async () => {
  setDemo({ plan: 'pro' });
  await resetData();
});

describe('TestHelpPage', () => {
  it('shows not found for an unknown application', async () => {
    await openAt('/test/nope');
    await expect(screen.findByText('Отклик не найден')).resolves.toBeInTheDocument();
  });

  it('is a Pro feature', async () => {
    setDemo({ plan: 'free' });
    await openHelp({});
    expect(screen.getByText('Это в Pro')).toBeInTheDocument();
  });

  it('estimates the brief, plans days and suggests questions', async () => {
    await openHelp({
      testTask: { due: inDays(3), brief: 'SQL-запросы к базе заказов и короткий вывод в Excel' },
    });
    const size = section('Объём');
    expect(within(size).getByText('На вечер')).toBeInTheDocument();
    expect(within(size).getByText('Около 4 ч')).toBeInTheDocument();
    expect(within(size).getByText('SQL-запросы к базе заказов')).toBeInTheDocument();
    expect(within(size).getByText('Таблица')).toBeInTheDocument();
    const ask = within(section('Спросить до начала'));
    expect(ask.getByRole('checkbox', { name: /Где взять данные/ })).toBeChecked();
    expect(ask.getByRole('checkbox', { name: /Можно ли сократить объём/ })).not.toBeChecked();
    expect(
      ask.getByText('В задании есть данные, но не сказано, где их взять.'),
    ).toBeInTheDocument();
    const plan = section('План по дням');
    expect(
      within(plan)
        .getAllByRole('listitem')
        .filter((li) => li.querySelector('ul')),
    ).toHaveLength(2);
    expect(within(plan).getByText('Прочитать задание и выписать, что сдать')).toBeInTheDocument();
  });

  it('writes the questions letter with the picked items', async () => {
    const { user } = await openHelp({ testTask: { due: inDays(3), brief: 'Сделать макет' } });
    const ask = section('Спросить до начала');
    await user.click(within(ask).getByRole('checkbox', { name: /Что важнее при оценке/ }));
    await user.click(within(ask).getByRole('button', { name: 'Написать письмо' }));
    const dialog = await screen.findByRole('dialog', { name: 'Вопросы по тестовому' });
    const body = (within(dialog).getByLabelText('Письмо') as HTMLTextAreaElement).value;
    expect(body).toContain('«Стажёр-аналитик»');
    expect(body).toContain('— В каком виде прислать результат: файл, ссылка или репозиторий?');
    expect(body).not.toContain('Что важнее при оценке');
  });

  it('saves an edited brief and shows an empty estimate without text', async () => {
    const { user, id } = await openHelp({ testTask: { due: '', brief: '' } });
    expect(
      within(section('Объём')).getByText(
        'Вставьте текст задания, и здесь появится оценка по частям.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Срока нет, поэтому план без дат. Спросите срок в письме.'),
    ).toBeInTheDocument();
    await user.type(
      screen.getByLabelText('Текст задания'),
      'Дашборд по продажам; презентация для команды',
    );
    expect(within(section('Объём')).getByText('На рабочий день')).toBeInTheDocument();
    await user.click(within(section('Задание')).getByRole('button', { name: 'Сохранить' }));
    await expect(screen.findByText('Задание сохранено')).resolves.toBeInTheDocument();
    await waitFor(() =>
      expect(db.applications.find((a) => a.id === id)!.testTask!.brief).toBe(
        'Дашборд по продажам; презентация для команды',
      ),
    );
  });

  it('tracks the pre-send checklist and opens the submit letter', async () => {
    const { user, id } = await openHelp({ testTask: { due: inDays(3), brief: 'Сделать макет' } });
    const check = section('Проверка перед отправкой');
    expect(within(check).getByText('0 из 6')).toBeInTheDocument();
    await user.click(within(check).getByRole('checkbox', { name: /Вывод в начале/ }));
    await user.click(within(check).getByRole('checkbox', { name: 'Готово: Сделать макет' }));
    expect(within(check).getByText('2 из 6')).toBeInTheDocument();
    expect(within(check).getByText('Не отмечено: 4')).toBeInTheDocument();
    setTestChecks(id, []);
    await user.click(within(check).getByRole('button', { name: 'Отправить тестовое' }));
    const dialog = await screen.findByRole('dialog', { name: 'Отправить решение' });
    expect((within(dialog).getByLabelText('Письмо') as HTMLTextAreaElement).value).toContain(
      'на позицию Стажёр-аналитик',
    );
  });
});
