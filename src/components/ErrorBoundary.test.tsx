import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ErrorBoundary } from './ErrorBoundary';

function ThrowingChild({ shouldThrow }: { shouldThrow: boolean }) {
  if (shouldThrow) {
    throw new Error('Test render failure');
  }
  return <div>Recovered Content</div>;
}

describe('ErrorBoundary', () => {
  it('renders accessible fallback UI when a child throws and allows recovery', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    let shouldThrow = true;

    const { rerender } = render(
      <ErrorBoundary>
        <ThrowingChild shouldThrow={shouldThrow} />
      </ErrorBoundary>,
    );

    expect(
      screen.getByText(/Something went wrong rendering VayuMitra/i),
    ).toBeInTheDocument();

    shouldThrow = false;
    rerender(
      <ErrorBoundary>
        <ThrowingChild shouldThrow={shouldThrow} />
      </ErrorBoundary>,
    );
    fireEvent.click(screen.getByRole('button', { name: /Restore Assistant/i }));

    expect(screen.getByText('Recovered Content')).toBeInTheDocument();
    errorSpy.mockRestore();
  });
});

