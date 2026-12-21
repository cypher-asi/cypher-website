import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DropCountdown } from './DropCountdown';
import { dropGoLiveAt } from './schedule';

afterEach(() => { vi.useRealTimers(); });

describe('DropCountdown', () => {
  it('names the next drop and shows the remaining time once mounted', () => {
    // 90 seconds before drop 006 goes live, so 006 (FANG GRIN) is next.
    vi.useFakeTimers({ now: dropGoLiveAt('2026-12-21').getTime() - 90_000 });
    render(<DropCountdown />);
    const timer = screen.getByRole('timer');
    expect(timer).toHaveTextContent('Next drop');
    expect(timer).toHaveTextContent('FANG GRIN');
    expect(timer).toHaveTextContent('00:01:30');
  });

  it('renders nothing once the queue is exhausted', () => {
    vi.useFakeTimers({ now: dropGoLiveAt('2027-01-07').getTime() + 60_000 }); // after the last drop
    const { container } = render(<DropCountdown />);
    expect(container.firstChild).toBeNull();
  });
});
