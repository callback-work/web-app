import { describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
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
import { Avatar, Badge, Button, CloseButton, StageBadge } from './primitives';
import { initials } from './initials';
import { STAGE_TONE } from './stage';

async function inRouter(ui: ReactNode) {
  const root = createRootRoute({ component: () => <Outlet /> });
  const index = createRoute({ getParentRoute: () => root, path: '/', component: () => <>{ui}</> });
  const other = createRoute({
    getParentRoute: () => root,
    path: '/other',
    component: () => <p>other page</p>,
  });
  const router = createRouter({
    routeTree: root.addChildren([index, other]),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  });
  render(<RouterProvider router={router} />);
  await router.load();
  return router;
}

describe('initials', () => {
  it('takes first letters of two words', () => {
    expect(initials('Финтех Плюс')).toBe('ФП');
    expect(initials('анна  иванова')).toBe('АИ');
    expect(initials('«Медиа Восход»')).toBe('МВ');
  });

  it('uses inner capitals or the first two letters of one word', () => {
    expect(initials('TechnoSklad')).toBe('TS');
    expect(initials('yandex')).toBe('YA');
    expect(initials('Q')).toBe('Q');
    expect(initials('')).toBe('');
  });
});

describe('Button', () => {
  it('is a plain button that calls onClick', async () => {
    const onClick = vi.fn<() => void>();
    render(<Button onClick={onClick}>Сохранить</Button>);
    const b = screen.getByRole('button', { name: 'Сохранить' });
    expect(b).toHaveAttribute('type', 'button');
    await userEvent.click(b);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('is disabled and busy while loading', async () => {
    const onClick = vi.fn<() => void>();
    render(
      <Button loading onClick={onClick}>
        Отправить
      </Button>,
    );
    const b = screen.getByRole('button', { name: 'Отправить' });
    expect(b).toBeDisabled();
    expect(b).toHaveAttribute('aria-busy', 'true');
    await userEvent.click(b);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('marks negative tone for negative kinds', () => {
    render(
      <>
        <Button kind="negative">Удалить</Button>
        <Button kind="ghost" tone="info">
          Инфо
        </Button>
        <Button fullWidth>Широкая</Button>
      </>,
    );
    expect(screen.getByRole('button', { name: 'Удалить' })).toHaveAttribute(
      'data-tone',
      'negative',
    );
    expect(screen.getByRole('button', { name: 'Инфо' })).toHaveAttribute('data-tone', 'info');
    expect(screen.getByRole('button', { name: 'Широкая' })).toHaveStyle({ width: '100%' });
  });

  it('opens external links in a new tab', () => {
    render(<Button href="https://example.com">Сайт</Button>);
    const a = screen.getByRole('link', { name: 'Сайт' });
    expect(a).toHaveAttribute('href', 'https://example.com');
    expect(a).toHaveAttribute('target', '_blank');
    expect(a).toHaveAttribute('rel', 'noreferrer');
  });

  it('renders a disabled link as a button', () => {
    render(
      <Button href="https://example.com" disabled>
        Сайт
      </Button>,
    );
    expect(screen.getByRole('button', { name: 'Сайт' })).toBeDisabled();
  });

  it('navigates with to', async () => {
    const router = await inRouter(<Button to="/other">Дальше</Button>);
    await userEvent.click(await screen.findByRole('link', { name: 'Дальше' }));
    await expect(screen.findByText('other page')).resolves.toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/other');
  });
});

describe('CloseButton', () => {
  it('has a translated default label', () => {
    render(
      <>
        <CloseButton />
        <CloseButton label="Скрыть" />
      </>,
    );
    expect(screen.getByRole('button', { name: 'Закрыть' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Скрыть' })).toBeInTheDocument();
  });
});

describe('badges', () => {
  it('stageBadge shows the stage name, or review', () => {
    render(
      <>
        <StageBadge status="offer" />
        <StageBadge status="sent" review />
      </>,
    );
    expect(screen.getByText('Оффер')).toBeInTheDocument();
    expect(screen.getByText('Похоже на отказ')).toBeInTheDocument();
    expect(STAGE_TONE.offer).toBe('success');
  });

  it('badge and Avatar render', () => {
    const { container } = render(
      <>
        <Badge variant="warning">Новое</Badge>
        <Avatar name="Финтех Плюс" />
      </>,
    );
    expect(screen.getByText('Новое')).toHaveClass('cb-badge');
    expect(container.textContent).toContain('ФП');
  });
});
