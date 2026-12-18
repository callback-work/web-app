import { describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
  Outlet,
} from '@tanstack/react-router';
import '@/app/i18n';
import {
  AccordionList,
  BareFrame,
  Card,
  Empty,
  ErrorLine,
  InfoRow,
  ListRow,
  NavRow,
  PageHeader,
  ProgressSteps,
  SkeletonRows,
  StatusLine,
  Stepper,
} from './layout';

async function inRouter(ui: ReactNode, before?: string) {
  const root = createRootRoute({ component: () => <Outlet /> });
  const page = createRoute({
    getParentRoute: () => root,
    path: '/page',
    component: () => <>{ui}</>,
  });
  const home = createRoute({
    getParentRoute: () => root,
    path: '/',
    component: () => <p>home page</p>,
  });
  const other = createRoute({
    getParentRoute: () => root,
    path: '/other',
    component: () => <p>other page</p>,
  });
  const router = createRouter({
    routeTree: root.addChildren([home, page, other]),
    history: createMemoryHistory({ initialEntries: before ? [before, '/page'] : ['/page'] }),
  });
  render(<RouterProvider router={router} />);
  await router.load();
  return router;
}

describe('PageHeader', () => {
  it('shows title, subtitle and actions', async () => {
    await inRouter(
      <PageHeader
        title="Цели"
        sub="3 компании"
        actions={<button type="button">Добавить</button>}
      />,
    );
    const h = await screen.findByRole('heading', { level: 1, name: 'Цели' });
    expect(h).toHaveAttribute('data-page-title');
    expect(screen.getByText('3 компании')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Добавить' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Назад' })).not.toBeInTheDocument();
  });

  it('links back to a path', async () => {
    const router = await inRouter(<PageHeader title="X" back="/other" />);
    await userEvent.click(await screen.findByRole('link', { name: 'Назад' }));
    await expect(screen.findByText('other page')).resolves.toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/other');
  });

  it('goes back in history when back is true', async () => {
    const router = await inRouter(<PageHeader title="X" back />, '/');
    await userEvent.click(await screen.findByRole('button', { name: 'Назад' }));
    await expect(screen.findByText('home page')).resolves.toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
  });
});

describe('Card', () => {
  it('is a labelled section with an optional aside and footer', () => {
    render(
      <Card title="Данные" aside={<span>справа</span>} footer={<span>низ</span>}>
        тело
      </Card>,
    );
    const region = screen.getByRole('region', { name: 'Данные' });
    expect(within(region).getByRole('heading', { level: 2, name: 'Данные' })).toBeInTheDocument();
    expect(within(region).getByText('справа')).toBeInTheDocument();
    expect(within(region).getByText('низ')).toBeInTheDocument();
  });

  it('supports another tag and heading level', () => {
    const { container } = render(<Card as="article" headingLevel={3} title="Пункт" tint="white" />);
    expect(container.querySelector('article')).toHaveAttribute('data-tint', 'white');
    expect(screen.getByRole('heading', { level: 3, name: 'Пункт' })).toBeInTheDocument();
  });
});

describe('StatusLine', () => {
  it('uses role status by default and alert for errors', () => {
    render(
      <>
        <StatusLine>Инфо</StatusLine>
        <StatusLine tone="error">Беда</StatusLine>
      </>,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Инфо');
    expect(screen.getByRole('alert')).toHaveTextContent('Беда');
  });

  it('runs its action', async () => {
    const go = vi.fn<(v?: unknown) => void>();
    render(
      <StatusLine tone="warning" action={{ label: 'Исправить', onClick: go }}>
        Проблема
      </StatusLine>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Исправить' }));
    expect(go).toHaveBeenCalledWith(expect.anything());
  });

  it('shows a loading action as busy', () => {
    render(
      <StatusLine busy action={{ label: 'Ждём', loading: true }}>
        Идёт
      </StatusLine>,
    );
    expect(screen.getByRole('button', { name: 'Ждём' })).toBeDisabled();
  });

  it('links its action', async () => {
    await inRouter(<StatusLine action={{ label: 'Открыть', to: '/other' }}>Строка</StatusLine>);
    await userEvent.click(await screen.findByRole('link', { name: 'Открыть' }));
    await expect(screen.findByText('other page')).resolves.toBeInTheDocument();
  });
});

describe('ErrorLine', () => {
  it('shows the server error with retry', async () => {
    const onRetry = vi.fn<(v?: unknown) => void>();
    render(<ErrorLine onRetry={onRetry} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Не получилось загрузить');
    await userEvent.click(screen.getByRole('button', { name: 'Повторить' }));
    expect(onRetry).toHaveBeenCalledWith(expect.anything());
  });

  it('accepts custom text without retry', () => {
    render(<ErrorLine text="Своя ошибка" />);
    expect(screen.getByRole('alert')).toHaveTextContent('Своя ошибка');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});

describe('AccordionList', () => {
  it('expands items independently', async () => {
    render(
      <AccordionList
        items={[
          { value: 'a', title: 'Вопрос А', sub: 'кратко', body: <p>Ответ А</p> },
          { value: 'b', icon: 'help', title: 'Вопрос Б', body: <p>Ответ Б</p> },
        ]}
      />,
    );
    const a = screen.getByRole('button', { name: /Вопрос А/ });
    const b = screen.getByRole('button', { name: /Вопрос Б/ });
    expect(a).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(a);
    expect(a).toHaveAttribute('aria-expanded', 'true');
    await userEvent.click(b);
    expect(a).toHaveAttribute('aria-expanded', 'true');
    expect(b).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Ответ Б')).toBeVisible();
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(2);
  });
});

describe('rows', () => {
  it('infoRow shows title, text and right side', () => {
    render(
      <InfoRow
        icon="doc"
        title="Копия"
        text="Никогда"
        right={<button type="button">Сохранить</button>}
        last
      />,
    );
    expect(screen.getByText('Копия')).toBeInTheDocument();
    expect(screen.getByText('Никогда')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Сохранить' })).toBeInTheDocument();
  });

  it('listRow and NavRow call onClick', async () => {
    const onRow = vi.fn<(v?: unknown) => void>();
    const onNav = vi.fn<(v?: unknown) => void>();
    render(
      <>
        <ListRow title="Строка" sub="под" onClick={onRow} />
        <NavRow title="Навигация" icon="doc" onClick={onNav} />
      </>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Строка' }));
    await userEvent.click(screen.getByRole('button', { name: /Навигация/ }));
    expect(onRow).toHaveBeenCalledWith(expect.anything());
    expect(onNav).toHaveBeenCalledWith(expect.anything());
  });

  it('listRow and NavRow link with to and href', async () => {
    await inRouter(
      <>
        <ListRow title="К другой" to="/other" />
        <NavRow title="Снаружи" href="https://example.com" />
      </>,
    );
    await expect(screen.findByRole('link', { name: /Снаружи/ })).resolves.toHaveAttribute(
      'target',
      '_blank',
    );
    await userEvent.click(screen.getByRole('link', { name: 'К другой' }));
    await expect(screen.findByText('other page')).resolves.toBeInTheDocument();
  });
});

describe('progress', () => {
  it('progressSteps marks done, current and failed steps', () => {
    const { rerender, container } = render(
      <ProgressSteps steps={['Один', 'Два', 'Три']} current={1} />,
    );
    const states = () => [...container.querySelectorAll('li')].map((li) => li.dataset.state);
    expect(states()).toStrictEqual(['done', 'now', 'later']);
    expect(screen.getByText('Два').closest('li')).toHaveAttribute('aria-current', 'step');
    rerender(<ProgressSteps steps={['Один', 'Два', 'Три']} current={1} failed />);
    expect(states()).toStrictEqual(['done', 'failed', 'later']);
  });

  it('stepper is a labelled navigation', () => {
    render(<Stepper label="Шаги" steps={['А', 'Б']} current={0} />);
    expect(screen.getByRole('navigation', { name: 'Шаги' })).toBeInTheDocument();
    expect(screen.getByText('А').closest('li')).toHaveAttribute('aria-current', 'step');
  });

  it('skeletonRows announces loading', () => {
    render(<SkeletonRows n={2} />);
    expect(screen.getByRole('status', { name: 'Загружаем' })).toBeInTheDocument();
  });
});

describe('Empty and BareFrame', () => {
  it('empty shows title, text and actions', () => {
    render(
      <Empty
        icon="search"
        title="Пусто"
        text="Ничего нет"
        actions={<button type="button">Добавить</button>}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Пусто' })).toBeInTheDocument();
    expect(screen.getByText('Ничего нет')).toBeInTheDocument();
  });

  it('bareFrame links home', async () => {
    await inRouter(
      <BareFrame home="/other">
        <p>внутри</p>
      </BareFrame>,
    );
    await expect(screen.findByText('внутри')).resolves.toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: 'Callback' }));
    await expect(screen.findByText('other page')).resolves.toBeInTheDocument();
  });
});
