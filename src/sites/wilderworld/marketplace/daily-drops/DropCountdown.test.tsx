import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DropCountdown } from './DropCountdown';
import { dropGoLiveAt } from './schedule';

afterEach(() => { vi.useRealTimers(); });

describe('DropCountdown', () => {
  it('shows the remaining time to the next drop once mounted', () => {
    // 90 seconds before drop 006 goes live, so there is a next drop to count to.
    vi.useFakeTimers({ now: dropGoLiveAt('2026-12-21').getTime() - 90_000 });
    render(<DropCountdown />);
    const timer = screen.getByRole('timer');
    expect(timer).toHaveTextContent('Next drop');
    expect(timer).toHaveTextContent('00:01:30');
  });

  it('renders nothing once the queue is exhausted', () => {
    vi.useFakeTimers({ now: dropGoLiveAt('2027-01-07').getTime() + 60_000 }); // after the last drop
    const { container } = render(<DropCountdown />);
    expect(container.firstChild).toBeNull();
  });
});
