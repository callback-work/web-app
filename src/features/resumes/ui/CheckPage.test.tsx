import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderApp } from '@/test/app';

describe('CheckPage', () => {
  it('checks pasted resume text in the browser and explains each finding', async () => {
    const fetch = vi.fn<() => Promise<Response>>();
    vi.stubGlobal('fetch', fetch);
    const { user } = await renderApp('/check');
    await expect(
      screen.findByRole('heading', { name: 'Что спросят по вашему резюме' }),
    ).resolves.toBeInTheDocument();
    const run = screen.getByRole('button', { name: 'Проверить' });
    expect(run).toBeDisabled();
    await user.click(screen.getByLabelText('Текст резюме'));
    await user.paste(
      'Увеличил выручку на 20%\nКоммуникабельный\nПисал запросы\nНавыки: SQL, Tableau',
    );
    await user.click(run);
    await expect(screen.findByRole('heading', { name: '4 места' })).resolves.toBeInTheDocument();
    expect(screen.getByText('Цифра')).toBeInTheDocument();
    expect(screen.getByText('Сильный глагол')).toBeInTheDocument();
    expect(screen.getByText('Общие слова')).toBeInTheDocument();
    expect(screen.getAllByText('Навык не назван')).toHaveLength(2);
    expect(screen.getByText(/Спросят, как считали «20%»/)).toBeInTheDocument();
    expect(screen.getByText('20%', { selector: 'mark' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Открыть Callback' })).toHaveAttribute(
      'href',
      expect.stringContaining('/start'),
    );
    expect(fetch).not.toHaveBeenCalled();
  });

  it('says when there is nothing to prepare and resets on edit', async () => {
    const { user } = await renderApp('/check');
    await user.click(await screen.findByLabelText('Текст резюме'));
    await user.paste('Писал запросы к базе\nНавыки: запросы');
    await user.click(screen.getByRole('button', { name: 'Проверить' }));
    await expect(
      screen.findByText(/Цифр без объяснения, громких формулировок и навыков без примера не нашли/),
    ).resolves.toBeInTheDocument();
    await user.type(screen.getByLabelText('Текст резюме'), '!');
    expect(screen.queryByText(/не нашли/)).not.toBeInTheDocument();
  });
});
