import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import '@/app/i18n';
import { Score } from './Score';

describe('Score', () => {
  it('shows an exact and an approximate small score', () => {
    const { rerender } = render(<Score value={72} />);
    expect(screen.getByLabelText('72 из 100')).toBeInTheDocument();
    rerender(<Score value={64} approx />);
    expect(screen.getByLabelText('≈64 из 100')).toBeInTheDocument();
  });

  it('shows a large score with its kind', () => {
    const { rerender } = render(<Score value={86} size="lg" />);
    expect(screen.getByText('86')).toBeInTheDocument();
    expect(screen.getByText('из 100')).toBeInTheDocument();
    rerender(<Score value={40} approx size="lg" />);
    expect(screen.getByText('≈40')).toBeInTheDocument();
    expect(screen.getByText('быстрая оценка')).toBeInTheDocument();
  });

  it('says there is no score', () => {
    const { rerender } = render(<Score value={null} />);
    expect(screen.getByLabelText('без оценки')).toHaveTextContent('—');
    rerender(<Score value={null} size="lg" />);
    expect(screen.getByText('без оценки')).toBeInTheDocument();
    expect(screen.queryByText('—')).not.toBeInTheDocument();
  });
});
