import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@/app/i18n';
import {
  CheckRows,
  Chips,
  ComboField,
  DateInput,
  Field,
  FileDrop,
  NumberInput,
  PasswordInput,
  RadioRows,
  Segmented,
  SelectField,
  SwitchRow,
  TabList,
  TabPanel,
  Tabs,
  TagEditor,
  TextAreaField,
} from './form';

function Controlled<V>({
  initial,
  children,
}: {
  initial: V;
  children: (v: V, set: (v: V) => void) => ReactNode;
}) {
  const [value, setValue] = useState(initial);
  return (
    <>
      {children(value, setValue)}
      <output data-testid="value">{JSON.stringify(value)}</output>
    </>
  );
}
const toggle = (el: HTMLElement, open: boolean) => {
  if (Object.hasOwn(el.dataset, 'popoverOpen') === open) {
    return;
  }
  el.toggleAttribute('data-popover-open', open);
  el.dispatchEvent(
    Object.assign(new Event('toggle'), {
      oldState: open ? 'closed' : 'open',
      newState: open ? 'open' : 'closed',
    }),
  );
};

const matches = Element.prototype.matches;

beforeEach(() => {
  vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, sel: string) {
    return matches.call(this, sel.replaceAll(':popover-open', '[data-popover-open]'));
  });
  vi.spyOn(HTMLElement.prototype, 'showPopover').mockImplementation(function (this: HTMLElement) {
    toggle(this, true);
  });
  vi.spyOn(HTMLElement.prototype, 'hidePopover').mockImplementation(function (this: HTMLElement) {
    toggle(this, false);
  });
  vi.spyOn(HTMLElement.prototype, 'togglePopover').mockImplementation(function (
    this: HTMLElement,
    force?: unknown,
  ) {
    const open = typeof force === 'boolean' ? force : !Object.hasOwn(this.dataset, 'popoverOpen');
    toggle(this, open);
    return open;
  });
});

const value = () => JSON.parse(screen.getByTestId('value').textContent);

describe('Field', () => {
  it('links label, hint and error', () => {
    const { rerender } = render(<Field label="Имя" hint="Как в паспорте" defaultValue="" />);
    const input = screen.getByLabelText('Имя');
    expect(input).toHaveAccessibleDescription('Как в паспорте');
    expect(input).not.toHaveAttribute('aria-invalid');
    rerender(<Field label="Имя" hint="Как в паспорте" error="Обязательно" defaultValue="" />);
    expect(screen.getByLabelText('Имя')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Имя')).toHaveAccessibleDescription('Обязательно');
  });

  it('passes input props', async () => {
    const change = vi.fn<(v: string) => void>();
    render(<Field label="Почта" type="email" onChange={(e) => change(e.target.value)} />);
    await userEvent.type(screen.getByLabelText('Почта'), 'a@b.c');
    expect(change).toHaveBeenLastCalledWith('a@b.c');
    expect(screen.getByLabelText('Почта')).toHaveAttribute('type', 'email');
  });
});

describe('TextAreaField', () => {
  it('reports text changes', async () => {
    render(
      <Controlled initial="">
        {(v, onChange) => (
          <TextAreaField label="Текст" hint="Подсказка" value={v} onChange={onChange} />
        )}
      </Controlled>,
    );
    const area = screen.getByLabelText('Текст');
    expect(area.tagName).toBe('TEXTAREA');
    await userEvent.type(area, 'привет');
    expect(value()).toBe('привет');
    expect(area).toHaveAccessibleDescription('Подсказка');
  });
});

describe('SelectField', () => {
  it('shows the current option and picks another', async () => {
    render(
      <Controlled initial="ru">
        {(v, onChange) => (
          <SelectField
            label="Язык"
            value={v}
            onChange={onChange}
            options={[
              { value: 'ru', label: 'Русский' },
              { value: 'en', label: 'English' },
            ]}
          />
        )}
      </Controlled>,
    );
    const box = screen.getByRole('combobox', { name: 'Язык' });
    expect(box).toHaveTextContent('Русский');
    await userEvent.click(box);
    await userEvent.click(screen.getByRole('option', { hidden: true, name: 'English' }));
    expect(value()).toBe('en');
    expect(screen.getByRole('combobox', { name: 'Язык' })).toHaveTextContent('English');
  });
});

describe('ComboField', () => {
  it('types free text', async () => {
    render(
      <Controlled initial="">
        {(v, onChange) => (
          <ComboField label="Город" value={v} onChange={onChange} options={['Москва', 'Казань']} />
        )}
      </Controlled>,
    );
    await userEvent.type(screen.getByRole('combobox', { name: 'Город' }), 'Каз');
    expect(value()).toBe('Каз');
    expect(screen.getByRole('option', { hidden: true, name: 'Казань' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { hidden: true, name: 'Москва' })).not.toBeInTheDocument();
  });

  it('appends picks in multi mode and hides taken options', async () => {
    render(
      <Controlled initial="SQL, ">
        {(v, onChange) => (
          <ComboField
            label="Навыки"
            multi
            value={v}
            onChange={onChange}
            options={['SQL', 'Python', 'Excel']}
          />
        )}
      </Controlled>,
    );
    expect(screen.queryByRole('option', { hidden: true, name: 'SQL' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Показать варианты' }));
    await userEvent.click(screen.getByRole('option', { hidden: true, name: 'Python' }));
    expect(value()).toBe('SQL, Python');
  });

  it('calls onPick instead of changing text', async () => {
    const onPick = vi.fn<(v: string) => void>();
    render(
      <ComboField
        label="Роль"
        value=""
        onChange={() => {}}
        onPick={onPick}
        options={['Аналитик']}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Показать варианты' }));
    await userEvent.click(screen.getByRole('option', { hidden: true, name: 'Аналитик' }));
    expect(onPick).toHaveBeenCalledWith('Аналитик');
  });
});

describe('SwitchRow', () => {
  it('toggles', async () => {
    render(
      <Controlled initial={false}>
        {(v, onChange) => (
          <SwitchRow label="Уведомления" description="В браузере" checked={v} onChange={onChange} />
        )}
      </Controlled>,
    );
    const sw = screen.getByRole('switch', { name: 'Уведомления' });
    expect(sw).toHaveAccessibleDescription('В браузере');
    await userEvent.click(sw);
    expect(value()).toBe(true);
    expect(sw).toBeChecked();
  });

  it('respects disabled', async () => {
    const onChange = vi.fn<(v: boolean) => void>();
    render(<SwitchRow label="Выкл" checked={false} onChange={onChange} disabled />);
    await userEvent.click(screen.getByRole('switch', { name: 'Выкл' }));
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('Segmented', () => {
  it('selects an item and shows counts', async () => {
    render(
      <Controlled initial="all">
        {(v, onChange) => (
          <Segmented
            label="Фильтр"
            value={v}
            onChange={onChange}
            items={[
              { value: 'all', label: 'Все', count: 3 },
              { value: 'own', label: 'Свои', count: 1 },
            ]}
          />
        )}
      </Controlled>,
    );
    const group = screen.getByRole('radiogroup', { name: 'Фильтр' });
    expect(group).toHaveTextContent('Все3');
    await userEvent.click(screen.getByRole('radio', { name: /Свои/ }));
    expect(value()).toBe('own');
    expect(screen.getByRole('radio', { name: /Свои/ })).toBeChecked();
  });
});

describe('Tabs', () => {
  it('switches panels', async () => {
    render(
      <Controlled initial="a">
        {(v, onChange) => (
          <Tabs value={v} onChange={onChange}>
            <TabList
              label="Режим"
              items={[
                { value: 'a', label: 'Первая' },
                { value: 'b', label: 'Вторая' },
              ]}
            />
            <TabPanel value="a">
              <p>панель А</p>
            </TabPanel>
            <TabPanel value="b">
              <p>панель Б</p>
            </TabPanel>
          </Tabs>
        )}
      </Controlled>,
    );
    expect(screen.getByRole('tablist', { name: 'Режим' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Первая' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('панель А')).toBeVisible();
    await userEvent.click(screen.getByRole('tab', { name: 'Вторая' }));
    expect(value()).toBe('b');
    expect(screen.getByRole('tab', { name: 'Вторая' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('панель Б')).toBeVisible();
  });
});

describe('RadioRows and CheckRows', () => {
  it('radioRows picks one value and skips disabled ones', async () => {
    render(
      <Controlled initial="a">
        {(v, onChange) => (
          <RadioRows
            label="Уровень"
            value={v}
            onChange={onChange}
            items={[
              { value: 'a', title: 'А', text: 'первый' },
              { value: 'b', title: 'Б' },
              { value: 'c', title: 'В', disabled: true },
            ]}
          />
        )}
      </Controlled>,
    );
    expect(screen.getByRole('radiogroup', { name: 'Уровень' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /А/ })).toBeChecked();
    expect(screen.getByRole('radio', { name: /А/ })).toHaveAccessibleDescription('первый');
    await userEvent.click(screen.getByRole('radio', { name: /Б/ }));
    expect(value()).toBe('b');
    await userEvent.click(screen.getByRole('radio', { name: /В/ }));
    expect(value()).toBe('b');
  });

  it('checkRows toggles values in and out', async () => {
    render(
      <Controlled initial={['a']}>
        {(v, onChange) => (
          <CheckRows
            label="Что импортировать"
            value={v}
            onChange={onChange}
            items={[
              { value: 'a', title: 'Резюме' },
              { value: 'b', title: 'Отклики', text: 'за 3 месяца' },
            ]}
          />
        )}
      </Controlled>,
    );
    expect(screen.getByRole('group', { name: 'Что импортировать' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('checkbox', { name: /Отклики/ }));
    expect(value()).toStrictEqual(['a', 'b']);
    await userEvent.click(screen.getByRole('checkbox', { name: /Резюме/ }));
    expect(value()).toStrictEqual(['b']);
  });
});

describe('Chips', () => {
  it('keeps the option order when toggling', async () => {
    render(
      <Controlled initial={['В']}>
        {(v, onChange) => (
          <Chips label="Форматы" options={['А', 'Б', 'В']} value={v} onChange={onChange} />
        )}
      </Controlled>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'А' }));
    expect(value()).toStrictEqual(['А', 'В']);
    await userEvent.click(screen.getByRole('button', { name: 'В' }));
    expect(value()).toStrictEqual(['А']);
  });
});

describe('TagEditor', () => {
  it('removes a tag by its button', async () => {
    const onRemove = vi.fn<(v: string) => void>();
    render(
      <TagEditor
        label="Навыки"
        values={['SQL', 'Python']}
        onRemove={onRemove}
        removeLabel={(v) => `Убрать ${v}`}
      />,
    );
    expect(screen.getByText('SQL')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Убрать Python' }));
    expect(onRemove).toHaveBeenCalledWith('Python');
  });
});

describe('FileDrop', () => {
  it('hands the picked file over', async () => {
    const onFile = vi.fn<(f: File) => void>();
    const { container } = render(
      <FileDrop accept=".json" title="Перетащите файл" pickLabel="Выбрать файл" onFile={onFile} />,
    );
    expect(screen.getByText('Перетащите файл')).toBeInTheDocument();
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    expect(input).toHaveAttribute('accept', '.json');
    const file = new File(['{}'], 'backup.json', { type: 'application/json' });
    await userEvent.upload(input, file);
    expect(onFile).toHaveBeenCalledWith(file);
  });

  it('is disabled while loading', () => {
    const { container } = render(
      <FileDrop accept=".json" title="Файл" pickLabel="Выбрать" loading onFile={() => {}} />,
    );
    expect(container.querySelector('input[type="file"]')).toBeDisabled();
  });
});

describe('PasswordInput', () => {
  it('types and toggles visibility', async () => {
    render(
      <Controlled initial="">
        {(v, onChange) => (
          <PasswordInput
            label="Пароль"
            autoComplete="new-password"
            value={v}
            onChange={onChange}
            error="Неверный"
          />
        )}
      </Controlled>,
    );
    const input = screen.getByLabelText('Пароль');
    expect(input).toHaveAttribute('type', 'password');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    await userEvent.type(input, 'secret');
    expect(value()).toBe('secret');
    await userEvent.click(screen.getByRole('button', { name: 'Показать пароль' }));
    expect(input).toHaveAttribute('type', 'text');
  });
});

describe('NumberInput', () => {
  it('parses typed numbers', async () => {
    render(
      <Controlled initial={Number.NaN}>
        {(v, onChange) => (
          <NumberInput label="Зарплата" value={v} onChange={onChange} hint="в месяц" />
        )}
      </Controlled>,
    );
    const input = screen.getByLabelText('Зарплата');
    expect(input).toHaveAccessibleDescription('в месяц');
    await userEvent.type(input, '150000');
    await userEvent.tab();
    expect(value()).toBe(150_000);
  });
});

describe('DateInput', () => {
  it('shows the value in the local format', () => {
    render(<DateInput label="Когда" value="2026-03-09" onChange={() => {}} hint="день" />);
    const input = screen.getByLabelText('Когда');
    expect(input).toHaveValue('09.03.2026');
    expect(input).toHaveAccessibleDescription('день');
    expect(screen.getByRole('button', { name: 'Выбрать дату' })).toBeInTheDocument();
  });

  it('reports a typed date as ISO', async () => {
    const onChange = vi.fn<(v: string) => void>();
    render(<DateInput label="Когда" value="" onChange={onChange} />);
    await userEvent.type(screen.getByLabelText('Когда'), '01042026');
    await userEvent.tab();
    expect(onChange).toHaveBeenLastCalledWith('2026-04-01');
  });
});
