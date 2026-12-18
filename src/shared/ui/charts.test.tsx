import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DotGrid, Donut, Laurels, MetricTile, RangeBar, Ring, SparkBars } from './charts';

describe('MetricTile', () => {
  it('is a labelled region with value, unit and note', () => {
    render(
      <MetricTile
        label="Отклики"
        color="red"
        value={12}
        unit="шт"
        note="за неделю"
        chart={<span>график</span>}
      />,
    );
    const r = screen.getByRole('region', { name: 'Отклики' });
    expect(r).toHaveTextContent('12шт');
    expect(r).toHaveTextContent('за неделю');
  });
});

describe('SparkBars', () => {
  it('scales bars to the max with a minimum height', () => {
    const { container } = render(<SparkBars values={[0, 5, 10]} />);
    const bars = [...container.querySelectorAll('.cb-spark > span')] as HTMLElement[];
    expect(bars.map((b) => b.style.height)).toStrictEqual(['6%', '50%', '100%']);
    expect(bars[2]).toHaveAttribute('data-last', 'true');
  });

  it('handles all zeros', () => {
    const { container } = render(<SparkBars values={[0, 0]} />);
    expect(
      [...container.querySelectorAll('.cb-spark > span')].map(
        (b) => (b as HTMLElement).style.height,
      ),
    ).toStrictEqual(['6%', '6%']);
  });
});

describe('Ring and Donut', () => {
  it('clamps the ring value', () => {
    const { container } = render(
      <>
        <Ring value={2} />
        <Ring value={-1} />
      </>,
    );
    const rings = container.querySelectorAll('svg');
    expect(rings[0].querySelectorAll('circle')).toHaveLength(2);
    expect(rings[1].querySelectorAll('circle')).toHaveLength(1);
  });

  it('draws one arc per non-empty part and a center', () => {
    const { container } = render(
      <Donut
        items={[
          { key: 'a', value: 1, color: 'red' },
          { key: 'b', value: 0, color: 'blue' },
          { key: 'c', value: 3, color: 'green' },
        ]}
        center={<b>4</b>}
      />,
    );
    const arcs = container.querySelectorAll('circle[stroke]');
    expect([...arcs].map((c) => c.getAttribute('stroke'))).toStrictEqual(['red', 'green']);
    expect(screen.getByText('4')).toBeInTheDocument();
  });
});

describe('RangeBar', () => {
  it('positions span and dot on the scale, clamping overflow', () => {
    const { container } = render(<RangeBar min={50} max={150} value={250} scale={200} />);
    expect((container.querySelector('.cb-range-span') as HTMLElement).style.left).toBe('25%');
    expect((container.querySelector('.cb-range-dot') as HTMLElement).style.left).toBe('100%');
  });
});

describe('DotGrid', () => {
  it('caps dots and lights the share that is on', () => {
    const { container } = render(<DotGrid total={100} on={50} cap={10} />);
    const dots = container.querySelectorAll('.cb-dotgrid > span');
    expect(dots).toHaveLength(10);
    expect(container.querySelectorAll('[data-on]')).toHaveLength(5);
  });

  it('works with zero total', () => {
    const { container } = render(<DotGrid total={0} on={0} />);
    expect(container.querySelectorAll('.cb-dotgrid > span')).toHaveLength(0);
  });
});

describe('Laurels', () => {
  it('wraps content with two branches', () => {
    const { container } = render(<Laurels>Лучший</Laurels>);
    expect(container.querySelectorAll('svg')).toHaveLength(2);
    expect(screen.getByText('Лучший')).toBeInTheDocument();
  });
});
