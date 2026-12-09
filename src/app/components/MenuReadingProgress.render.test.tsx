// @vitest-environment jsdom
// The PDF/link read takes about 50 s with no server progress; the chef sees
// time-based steps and an elapsed clock instead of a lone spinner.
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { render, screen, act, cleanup } from '@testing-library/react';
import { MenuReadingProgress, readingStepFor } from './MenuReadingProgress';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('readingStepFor', () => {
  it('moves through the steps by time', () => {
    expect(readingStepFor(0).title).toBe('Opening your menu');
    expect(readingStepFor(10_000).title).toBe('Reading the dishes and prices');
    expect(readingStepFor(40_000).detail).toMatch(/take about a minute/);
    expect(readingStepFor(90_000).detail).toMatch(/paste the menu text/);
  });
});

describe('MenuReadingProgress', () => {
  it('shows the step and an elapsed clock that ticks', () => {
    render(<MenuReadingProgress active />);
    expect(screen.getByText('Opening your menu')).toBeTruthy();
    expect(screen.getByTestId('reading-elapsed').textContent).toBe('0:00');
    act(() => { vi.advanceTimersByTime(32_000); });
    expect(screen.getByText('Still reading')).toBeTruthy();
    expect(screen.getByTestId('reading-elapsed').textContent).toBe('0:32');
  });

  it('never shows the old lone "Reading menu..." text', () => {
    render(<MenuReadingProgress active />);
    expect(screen.queryByText('Reading menu...')).toBeNull();
  });
});
